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
  RequestPayload,
  RequestPreview,
  ResolvedFormat,
  Settings
} from '../shared/types'
import * as store from './store'
import { buildPreview, fetchModels, historyMessages, sendChat } from './api/client'

type GetWin = () => BrowserWindow | null

interface ActiveRun {
  requestId: string
  messageId: string
  conv: Conversation
  controller: AbortController
}

type ChatAction =
  | { type: 'send'; text: string }
  | { type: 'regenerate'; fromMessageId?: string }
  | { type: 'edit'; messageId: string; text: string }

const controllers = new Map<string, AbortController>()
const activeRuns = new Map<string, ActiveRun>()
const startingConvs = new Set<string>()
const lastRequestsByConv = new Map<string, RequestPayload>()

function emit(getWin: GetWin, ev: ChatEvent): void {
  const win = getWin()
  if (win && !win.isDestroyed()) win.webContents.send('chat:event', ev)
}

function cloneConv(c: Conversation): Conversation {
  return { ...c, messages: c.messages.map((m) => ({ ...m })) }
}

function applyMeta(target: Conversation, src: Conversation): void {
  target.title = src.title
  target.providerId = src.providerId
  target.model = src.model
  target.systemPrompt = src.systemPrompt
  target.temperature = src.temperature
  target.maxTokens = src.maxTokens
  target.topP = src.topP
  target.pinned = src.pinned
}

async function runChat(
  getWin: GetWin,
  convId: string,
  action: ChatAction
): Promise<{ requestId: string }> {
  if (activeRuns.has(convId) || startingConvs.has(convId)) {
    throw new Error('当前会话正在生成中，请稍候或先停止生成')
  }
  startingConvs.add(convId)
  try {
    const stored = await store.getConversation(convId)
    if (!stored) throw new Error('会话不存在')
    const conv = cloneConv(stored)
    const provider: Provider | null = conv.providerId ? await store.getProvider(conv.providerId) : null
    if (!provider) throw new Error('请先在设置中添加中转站，并为会话选择模型')
    if (!conv.model) throw new Error('请先为会话选择模型')

    if (action.type === 'send' || action.type === 'edit') {
      const raw = action.text
      if (!raw.trim()) throw new Error('消息为空')
      if (action.type === 'edit') {
        const idx = conv.messages.findIndex((m) => m.id === action.messageId && m.role === 'user')
        if (idx < 0) throw new Error('要编辑的消息不存在')
        conv.messages = conv.messages.slice(0, idx)
      }
      conv.messages.push({ id: randomUUID(), role: 'user', content: raw, createdAt: Date.now() })
      if (!conv.title || conv.title === '新会话') {
        conv.title = raw.replace(/\s+/g, ' ').trim().slice(0, 30) || '新会话'
      }
    } else {
      if (action.fromMessageId) {
        const idx = conv.messages.findIndex((m) => m.id === action.fromMessageId)
        if (idx >= 0) {
          conv.messages =
            conv.messages[idx].role === 'assistant'
              ? conv.messages.slice(0, idx)
              : conv.messages.slice(0, idx + 1)
        }
      }
      while (conv.messages.length && conv.messages[conv.messages.length - 1].role === 'assistant') {
        conv.messages.pop()
      }
      if (!conv.messages.length || conv.messages[conv.messages.length - 1].role !== 'user') {
        throw new Error('没有可重新生成的用户消息')
      }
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
    activeRuns.set(conv.id, { requestId, messageId: assistant.id, conv, controller })
    controllers.set(requestId, controller)

    let acc = ''
    let reasoningAcc = ''
    let finished = false

    const finish = async (
      kind: 'done' | 'error' | 'aborted',
      message?: string
    ): Promise<void> => {
      if (finished) return
      finished = true
      assistant.content = acc
      if (reasoningAcc) assistant.reasoning = reasoningAcc
      if (kind === 'error' && message) assistant.error = message

      const ownsRun = activeRuns.get(conv.id)?.requestId === requestId
      try {
        const latest = await store.getConversation(conv.id)
        if (latest && ownsRun) {
          applyMeta(conv, latest)
          conv.updatedAt = Date.now()
          await store.saveConversation(conv)
        }
      } finally {
        if (activeRuns.get(conv.id)?.requestId === requestId) activeRuns.delete(conv.id)
        controllers.delete(requestId)
        const snapshot = cloneConv(conv)
        if (kind === 'done') emit(getWin, { requestId, type: 'done', conversation: snapshot })
        else if (kind === 'aborted') emit(getWin, { requestId, type: 'aborted', conversation: snapshot })
        else
          emit(getWin, {
            requestId,
            type: 'error',
            messageId: assistant.id,
            message: message ?? '请求失败',
            conversation: snapshot
          })
      }
    }

    emit(getWin, { requestId, type: 'start', conversation: cloneConv(conv) })

    void sendChat(provider, conv.model, history, conv, controller.signal, {
      onRequest: (payload) => {
        lastRequestsByConv.set(conv.id, payload)
        emit(getWin, { requestId, type: 'request', payload })
      },
      onDelta: (text) => {
        if (finished) return
        acc += text
        assistant.content = acc
        emit(getWin, { requestId, type: 'delta', messageId: assistant.id, text })
      },
      onReasoning: (text) => {
        if (finished) return
        reasoningAcc += text
        assistant.reasoning = reasoningAcc
        emit(getWin, { requestId, type: 'reasoning', messageId: assistant.id, text })
      },
      onDone: () => {
        void finish('done')
      },
      onError: (message) => {
        void finish('error', message)
      },
      onAborted: () => {
        void finish('aborted')
      }
    }).catch((e) => {
      void finish('error', String((e as Error)?.message ?? e))
    })

    return { requestId }
  } finally {
    startingConvs.delete(convId)
  }
}

function toMarkdown(c: Conversation): string {
  const lines: string[] = [`# ${c.title}`, '']
  if (c.systemPrompt.trim()) {
    lines.push('## System Prompt', '', c.systemPrompt, '')
  }
  lines.push(`> 模型：${c.model ?? '未选择'} · 导出时间：${new Date().toLocaleString('zh-CN')}`, '')
  for (const m of c.messages) {
    lines.push(m.role === 'user' ? '## 用户' : '## 助手', '', m.content || (m.error ? `（错误：${m.error}）` : ''), '')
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
  ipcMain.handle('conversations:getState', async (_e, id: string) => {
    const active = activeRuns.get(id)
    if (active) {
      return {
        conversation: cloneConv(active.conv),
        activeStream: { requestId: active.requestId, messageId: active.messageId },
        lastRequest: lastRequestsByConv.get(id) ?? null
      }
    }
    return {
      conversation: await store.getConversation(id),
      activeStream: null,
      lastRequest: lastRequestsByConv.get(id) ?? null
    }
  })
  ipcMain.handle('conversations:search', (_e, query: string) => store.searchConversations(query))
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
        pinned: false,
        messages: [],
        createdAt: now,
        updatedAt: now
      }
      await store.saveConversation(conv)
      return conv
    }
  )
  ipcMain.handle('conversations:update', async (_e, incoming: Conversation) => {
    if (!incoming || !/^[a-zA-Z0-9-]+$/.test(incoming.id)) throw new Error('非法的会话 ID')
    const prev = await store.getConversation(incoming.id)
    const active = activeRuns.get(incoming.id)
    if (active) {
      applyMeta(active.conv, incoming)
      active.conv.updatedAt = Date.now()
      await store.saveConversation(active.conv)
      return cloneConv(active.conv)
    }
    const next = cloneConv(incoming)
    if (prev) next.createdAt = prev.createdAt
    next.updatedAt = prev && prev.messages.length === next.messages.length ? prev.updatedAt : Date.now()
    await store.saveConversation(next)
    return next
  })
  ipcMain.handle('conversations:delete', async (_e, id: string) => {
    const active = activeRuns.get(id)
    if (active) {
      activeRuns.delete(id)
      active.controller.abort()
      controllers.delete(active.requestId)
    }
    lastRequestsByConv.delete(id)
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

  ipcMain.handle('chat:send', (_e, convId: string, text: string) =>
    runChat(getWin, convId, { type: 'send', text })
  )
  ipcMain.handle('chat:regenerate', (_e, convId: string, fromMessageId?: string) =>
    runChat(getWin, convId, { type: 'regenerate', fromMessageId })
  )
  ipcMain.handle('chat:edit', (_e, convId: string, messageId: string, text: string) =>
    runChat(getWin, convId, { type: 'edit', messageId, text })
  )
  ipcMain.handle('chat:abort', (_e, requestId: string) => {
    controllers.get(requestId)?.abort()
  })

  ipcMain.handle('export:conversation', async (_e, convId: string, format: 'md' | 'json') => {
    const active = activeRuns.get(convId)
    const conv = active ? cloneConv(active.conv) : await store.getConversation(convId)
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
