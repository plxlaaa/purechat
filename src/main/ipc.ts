import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { randomUUID } from 'crypto'
import { promises as fs } from 'fs'
import path from 'path'
import {
  ChatEvent,
  ChatMessage,
  Conversation,
  Provider,
  ProviderDraft,
  ResolvedFormat,
  RequestPreview,
  Settings
} from '../shared/types'
import * as store from './store'
import { buildPreview, fetchModels, historyMessages, sendChat } from './api/client'

type GetWin = () => BrowserWindow | null
const controllers = new Map<string, AbortController>()

function emit(getWin: GetWin, ev: ChatEvent): void {
  const win = getWin()
  if (win && !win.isDestroyed()) win.webContents.send('chat:event', ev)
}

async function runChat(
  getWin: GetWin,
  convId: string,
  userText: string | null
): Promise<{ requestId: string }> {
  const conv = await store.getConversation(convId)
  if (!conv) throw new Error('会话不存在')
  const provider = conv.providerId ? await store.getProvider(conv.providerId) : null
  if (!provider) throw new Error('请先在设置中添加中转站，并为会话选择模型')
  if (!conv.model) throw new Error('请先为会话选择模型')

  if (userText != null) {
    const text = userText.trim()
    if (!text) throw new Error('消息为空')
    conv.messages.push({ id: randomUUID(), role: 'user', content: text, createdAt: Date.now() })
    if (!conv.title || conv.title === '新会话') {
      conv.title = text.replace(/\s+/g, ' ').slice(0, 30)
    }
  } else {
    while (conv.messages.length && conv.messages[conv.messages.length - 1].role === 'assistant') {
      conv.messages.pop()
    }
    if (!conv.messages.length) throw new Error('没有可重新生成的消息')
  }

  // 纯净关键：先基于真实历史构造请求，再加入空的 assistant 占位消息
  const history = historyMessages(conv)
  const assistant: ChatMessage = {
    id: randomUUID(),
    role: 'assistant',
    content: '',
    createdAt: Date.now(),
    model: conv.model
  }
  conv.messages.push(assistant)
  conv.updatedAt = Date.now()
  await store.saveConversation(conv)

  const requestId = randomUUID()
  const controller = new AbortController()
  controllers.set(requestId, controller)
  emit(getWin, { requestId, type: 'start', conversation: conv })

  let acc = ''
  let reasoningAcc = ''
  const finalize = async (): Promise<void> => {
    assistant.content = acc
    if (reasoningAcc) assistant.reasoning = reasoningAcc
    conv.updatedAt = Date.now()
    await store.saveConversation(conv)
    controllers.delete(requestId)
  }

  void sendChat(provider, conv.model, history, conv, controller.signal, {
    onRequest: (payload) => emit(getWin, { requestId, type: 'request', payload }),
    onDelta: (text) => {
      acc += text
      emit(getWin, { requestId, type: 'delta', messageId: assistant.id, text })
    },
    onReasoning: (text) => {
      reasoningAcc += text
      emit(getWin, { requestId, type: 'reasoning', messageId: assistant.id, text })
    },
    onDone: () => {
      void finalize().then(() => emit(getWin, { requestId, type: 'done', conversation: conv }))
    },
    onError: (message) => {
      void finalize().then(() => {
        assistant.error = message
        void store.saveConversation(conv).then(() =>
          emit(getWin, { requestId, type: 'error', messageId: assistant.id, message, conversation: conv })
        )
      })
    },
    onAborted: () => {
      void finalize().then(() => emit(getWin, { requestId, type: 'aborted', conversation: conv }))
    }
  }).catch((e) => {
    void finalize().then(() => {
      const message = String((e as Error)?.message ?? e)
      assistant.error = message
      void store.saveConversation(conv).then(() =>
        emit(getWin, { requestId, type: 'error', messageId: assistant.id, message, conversation: conv })
      )
    })
  })

  return { requestId }
}

function toMarkdown(c: Conversation): string {
  const lines: string[] = [`# ${c.title}`, '']
  if (c.systemPrompt.trim()) {
    lines.push('## System Prompt', '', c.systemPrompt, '')
  }
  lines.push(`> 模型：${c.model ?? '未选择'} · 导出时间：${new Date().toLocaleString('zh-CN')}`, '')
  for (const m of c.messages) {
    lines.push(m.role === 'user' ? '## 🧑 用户' : '## 🤖 助手', '', m.content || (m.error ? `（错误：${m.error}）` : ''), '')
  }
  return lines.join('\n')
}

export function registerIpc(getWin: GetWin): void {
  ipcMain.handle('settings:get', () => store.getSettings())
  ipcMain.handle('settings:save', (_e, s: Settings) => store.saveSettings(s))

  ipcMain.handle('providers:list', () => store.listProviders())
  ipcMain.handle('providers:save', (_e, p: Provider) => store.saveProvider(p))
  ipcMain.handle('providers:delete', (_e, id: string) => store.deleteProvider(id))
  ipcMain.handle('models:fetch', (_e, draft: ProviderDraft) => fetchModels(draft.baseUrl, draft.apiKey))

  ipcMain.handle('conversations:list', () => store.listConversationMeta())
  ipcMain.handle('conversations:get', (_e, id: string) => store.getConversation(id))
  ipcMain.handle(
    'conversations:create',
    async (_e, partial?: Partial<Pick<Conversation, 'providerId' | 'model'>>) => {
      const now = Date.now()
      const conv: Conversation = {
        id: randomUUID(),
        title: '新会话',
        providerId: partial?.providerId ?? null,
        model: partial?.model ?? null,
        systemPrompt: '',
        temperature: null,
        maxTokens: null,
        topP: null,
        messages: [],
        createdAt: now,
        updatedAt: now
      }
      await store.saveConversation(conv)
      return conv
    }
  )
  ipcMain.handle('conversations:update', async (_e, conv: Conversation) => {
    conv.updatedAt = Date.now()
    await store.saveConversation(conv)
    return conv
  })
  ipcMain.handle('conversations:delete', async (_e, id: string) => {
    await store.deleteConversation(id)
  })

  ipcMain.handle(
    'chat:preview',
    async (
      _e,
      input: Conversation | null,
      draftText?: string,
      format?: ResolvedFormat
    ): Promise<RequestPreview | null> => {
      if (!input?.providerId || !input.model) return null
      const provider = await store.getProvider(input.providerId)
      if (!provider) return null
      const conv: Conversation = { ...input, messages: [...input.messages] }
      const draft = draftText?.trim()
      if (draft) {
        conv.messages.push({
          id: '__preview_draft__',
          role: 'user',
          content: draft,
          createdAt: Date.now()
        })
      }
      return buildPreview(conv, provider, format)
    }
  )

  ipcMain.handle('chat:send', (_e, convId: string, text: string) => runChat(getWin, convId, text))
  ipcMain.handle('chat:regenerate', (_e, convId: string) => runChat(getWin, convId, null))
  ipcMain.handle('chat:abort', (_e, requestId: string) => {
    controllers.get(requestId)?.abort()
  })

  ipcMain.handle('export:conversation', async (_e, convId: string, format: 'md' | 'json') => {
    const conv = await store.getConversation(convId)
    if (!conv) return { ok: false, message: '会话不存在' }
    const win = getWin()
    const safeTitle = conv.title.replace(/[\\/:*?"<>|]/g, '_').slice(0, 40) || 'conversation'
    const result = await dialog.showSaveDialog(win!, {
      title: '导出会话',
      defaultPath: path.join(app.getPath('documents'), `${safeTitle}.${format === 'md' ? 'md' : 'json'}`),
      filters:
        format === 'md'
          ? [{ name: 'Markdown', extensions: ['md'] }]
          : [{ name: 'JSON', extensions: ['json'] }]
    })
    if (result.canceled || !result.filePath) return { ok: false, canceled: true }
    const content = format === 'md' ? toMarkdown(conv) : JSON.stringify(conv, null, 2)
    await fs.writeFile(result.filePath, content, 'utf8')
    return { ok: true, filePath: result.filePath }
  })

  ipcMain.handle('app:info', () => ({
    version: app.getVersion(),
    platform: process.platform,
    packaged: app.isPackaged
  }))
  ipcMain.handle('shell:open', (_e, url: string) => {
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url)
  })
}
