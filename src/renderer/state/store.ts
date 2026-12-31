import { create } from 'zustand'
import { toast } from 'sonner'
import type {
  AgentApprovalRequest,
  ChatEvent,
  Conversation,
  ConversationMeta,
  Provider,
  RequestPayload,
  Settings,
  UpdateStatus
} from '@shared/types'
import { DEFAULT_SETTINGS } from '@shared/types'

interface AppInfo {
  version: string
  platform: string
  packaged: boolean
}

interface ActiveInfo {
  requestId: string
  messageId: string
}

interface AppState {
  ready: boolean
  settings: Settings
  providers: Provider[]
  metas: ConversationMeta[]
  conv: Conversation | null
  streaming: ActiveInfo | null
  activeByConv: Record<string, ActiveInfo>
  lastRequest: RequestPayload | null
  lastRequests: Record<string, RequestPayload>
  updateStatus: UpdateStatus
  appInfo: AppInfo
  settingsOpen: boolean
  settingsTab: string
  inspectorOpen: boolean
  draftNonce: number
  agentApproval: AgentApprovalRequest | null

  init: () => Promise<void>
  refreshMetas: () => Promise<void>
  refreshProviders: () => Promise<void>
  openConversation: (id: string) => Promise<void>
  newConversation: () => Promise<void>
  deleteConversation: (id: string) => Promise<void>
  updateConv: (patch: Partial<Conversation>) => Promise<void>
  updateConversationById: (id: string, patch: Partial<Conversation>) => Promise<void>
  togglePin: (id: string) => Promise<void>
  renameConversation: (id: string, title: string) => Promise<void>
  send: (text: string) => Promise<void>
  regenerate: (fromMessageId?: string) => Promise<void>
  editMessage: (messageId: string, text: string) => Promise<void>
  stop: () => void
  saveSettings: (patch: Partial<Settings>) => Promise<void>
  saveProvider: (p: Provider) => Promise<void>
  deleteProvider: (id: string) => Promise<void>
  applyChatEvent: (ev: ChatEvent) => void
  setSettingsOpen: (open: boolean, tab?: string) => void
  toggleInspector: () => void
  respondAgentApproval: (approved: boolean) => Promise<void>
}

const pending = new Map<string, { content: string; reasoning: string }>()
const stash = new Map<string, { convId: string; content: string; reasoning: string }>()
const requestConv = new Map<string, string>()
const msgConv = new Map<string, string>()
const lastCompleted = new Map<string, { requestId: string; conversation: Conversation }>()
let flushTimer: ReturnType<typeof setInterval> | null = null
let openingConvId: string | null = null
let openSeq = 0
let initialized = false

function mergeOverlap(base: string, extra: string): string {
  if (!extra) return base
  const max = Math.min(base.length, extra.length)
  for (let k = max; k > 0; k--) {
    if (base.endsWith(extra.slice(0, k))) return base + extra.slice(k)
  }
  return base + extra
}

export function defaultTarget(
  providers: Provider[],
  metas: ConversationMeta[]
): { providerId: string | null; model: string | null } {
  const recent = metas.find(
    (m) => m.providerId && m.model && providers.some((p) => p.id === m.providerId)
  )
  if (recent) return { providerId: recent.providerId, model: recent.model }
  const p = providers.find((x) => x.models.length > 0)
  if (p) return { providerId: p.id, model: p.models[0] }
  return { providerId: providers[0]?.id ?? null, model: null }
}

export const useApp = create<AppState>((set, get) => {
  const flushPending = (): void => {
    if (pending.size === 0) return
    const state = get()
    if (!state.conv) {
      pending.clear()
      return
    }
    let changed = false
    const messages = state.conv.messages.map((m) => {
      const buf = pending.get(m.id)
      if (!buf) return m
      pending.delete(m.id)
      changed = true
      return {
        ...m,
        content: m.content + buf.content,
        reasoning: buf.reasoning ? (m.reasoning ?? '') + buf.reasoning : m.reasoning
      }
    })
    if (changed) set({ conv: { ...state.conv, messages } })
  }

  const clearFlushTimer = (): void => {
    if (flushTimer) {
      clearInterval(flushTimer)
      flushTimer = null
    }
  }

  const startFlusher = (): void => {
    if (flushTimer) return
    flushTimer = setInterval(flushPending, 60)
  }

  const stopFlusher = (): void => {
    clearFlushTimer()
    flushPending()
  }

  const clearStashFor = (convId: string): void => {
    for (const [k, v] of stash) {
      if (v.convId === convId) stash.delete(k)
    }
  }

  return {
    ready: false,
    settings: DEFAULT_SETTINGS,
    providers: [],
    metas: [],
    conv: null,
    streaming: null,
    activeByConv: {},
    lastRequest: null,
    lastRequests: {},
    updateStatus: { state: 'idle' },
    appInfo: { version: '1.3.0', platform: 'win32', packaged: true },
    settingsOpen: false,
    settingsTab: 'providers',
    inspectorOpen: false,
    draftNonce: 0,
    agentApproval: null,

    init: async () => {
      if (initialized) return
      initialized = true
      const [settings, providers, metas, appInfo, updateStatus] = await Promise.all([
        window.api.getSettings(),
        window.api.listProviders(),
        window.api.listConversations(),
        window.api.appInfo(),
        window.api.updater.status()
      ])
      set({ settings, providers, metas, appInfo, updateStatus, ready: true })
      window.api.onChatEvent((ev) => get().applyChatEvent(ev))
      window.api.updater.onStatus((s) => {
        const prev = get().updateStatus
        set({ updateStatus: s })
        if (s.state === 'available' && prev.state !== 'available') {
          toast.info(`发现新版本 v${s.version}，可到 设置 → 应用更新 下载`)
        }
        if (s.state === 'downloaded') {
          toast.success('更新已下载完成，可随时重启安装', { duration: 8000 })
        }
      })
    },

    refreshMetas: async () => set({ metas: await window.api.listConversations() }),
    refreshProviders: async () => set({ providers: await window.api.listProviders() }),

    openConversation: async (id) => {
      if (get().conv?.id === id && get().conv) return
      stopFlusher()
      pending.clear()
      const seq = ++openSeq
      openingConvId = id
      clearStashFor(id)

      try {
        let res: {
          conversation: Conversation | null
          activeStream: ActiveInfo | null
          lastRequest: RequestPayload | null
        }
        try {
          res = window.api.getConversationState
            ? await window.api.getConversationState(id)
            : {
                conversation: await window.api.getConversation(id),
                activeStream: null,
                lastRequest: null
              }
        } catch {
          const fallback = await window.api.getConversation(id)
          res = { conversation: fallback, activeStream: null, lastRequest: null }
        }

        if (seq !== openSeq) return

        const comp = lastCompleted.get(id)
        if (comp && (!res.activeStream || comp.requestId === res.activeStream.requestId)) {
          lastCompleted.delete(id)
          res = { conversation: comp.conversation, activeStream: null, lastRequest: res.lastRequest }
        }

        if (!res.conversation) {
          pending.clear()
          clearStashFor(id)
          set({ conv: null, streaming: null, lastRequest: null })
          return
        }

        const conv: Conversation = {
          ...res.conversation,
          messages: res.conversation.messages.map((m) => ({ ...m }))
        }

        for (const [mid, buf] of stash) {
          if (buf.convId !== id) continue
          const msg = conv.messages.find((m) => m.id === mid)
          if (msg) {
            msg.content = mergeOverlap(msg.content, buf.content)
            if (buf.reasoning) {
              msg.reasoning = mergeOverlap(msg.reasoning ?? '', buf.reasoning) || undefined
            }
          }
        }

        const active = res.activeStream ?? get().activeByConv[id] ?? null
        if (active) msgConv.set(active.messageId, id)
        const lastRequest = res.lastRequest ?? get().lastRequests[id] ?? null
        pending.clear()
        clearStashFor(id)
        set({
          conv,
          streaming: active,
          lastRequest,
          activeByConv: active ? { ...get().activeByConv, [id]: active } : get().activeByConv
        })
        if (active) startFlusher()
      } finally {
        if (seq === openSeq) openingConvId = null
      }
    },

    newConversation: async () => {
      ++openSeq
      openingConvId = null
      clearFlushTimer()
      pending.clear()
      set({
        conv: null,
        streaming: null,
        lastRequest: null,
        draftNonce: get().draftNonce + 1
      })
    },

    deleteConversation: async (id) => {
      const active = get().activeByConv[id]
      if (active) void window.api.abort(active.requestId)
      await window.api.deleteConversation(id)
      const nextActive = { ...get().activeByConv }
      delete nextActive[id]
      const nextRequests = { ...get().lastRequests }
      delete nextRequests[id]
      set({ activeByConv: nextActive, lastRequests: nextRequests })
      await get().refreshMetas()
      if (get().conv?.id === id) {
        ++openSeq
        openingConvId = null
        clearFlushTimer()
        pending.clear()
        set({
          conv: null,
          streaming: null,
          lastRequest: null,
          draftNonce: get().draftNonce + 1
        })
      }
    },

    updateConversationById: async (id, patch) => {
      try {
        const cur = get().conv?.id === id ? get().conv! : await window.api.getConversation(id)
        if (!cur) return
        await window.api.updateConversation({ ...cur, ...patch })
        const local = get().conv
        if (local && local.id === id) set({ conv: { ...local, ...patch } })
        await get().refreshMetas()
      } catch (e) {
        toast.error(String((e as Error).message ?? e))
      }
    },

    updateConv: async (patch) => {
      const conv = get().conv
      if (!conv) return
      await get().updateConversationById(conv.id, patch)
    },

    togglePin: async (id) => {
      const local = get().conv?.id === id ? get().conv?.pinned : undefined
      const current = local ?? get().metas.find((m) => m.id === id)?.pinned ?? false
      await get().updateConversationById(id, { pinned: !current })
    },

    renameConversation: async (id, title) => {
      const t = title.trim()
      if (!t) return
      await get().updateConversationById(id, { title: t })
    },

    send: async (text) => {
      const state = get()
      if (state.conv && state.activeByConv[state.conv.id]) return
      let conv = state.conv
      if (!conv) {
        const target = defaultTarget(state.providers, state.metas)
        if (!target.providerId || !target.model) {
          toast.error('请先在顶部选择中转站模型')
          return
        }
        conv = await window.api.createConversation(target)
        set({ conv })
        await get().refreshMetas()
      }
      if (!conv.providerId || !conv.model) {
        toast.error('请先在顶部选择中转站模型')
        return
      }
      stopFlusher()
      pending.clear()
      try {
        await window.api.send(conv.id, text)
      } catch (e) {
        toast.error(String((e as Error).message ?? e))
      }
    },

    regenerate: async (fromMessageId) => {
      const { conv, streaming } = get()
      if (!conv || streaming) return
      stopFlusher()
      pending.clear()
      try {
        await window.api.regenerate(conv.id, fromMessageId)
      } catch (e) {
        toast.error(String((e as Error).message ?? e))
      }
    },

    editMessage: async (messageId, text) => {
      const { conv, streaming } = get()
      if (!conv || streaming || !text.trim()) return
      const idx = conv.messages.findIndex((m) => m.id === messageId && m.role === 'user')
      if (idx < 0) return
      stopFlusher()
      pending.clear()
      set({ conv: { ...conv, messages: conv.messages.slice(0, idx) } })
      try {
        await window.api.editMessage(conv.id, messageId, text)
      } catch (e) {
        const fresh = await window.api.getConversation(conv.id)
        if (fresh && get().conv?.id === conv.id) set({ conv: fresh })
        toast.error(String((e as Error).message ?? e))
      }
    },

    stop: () => {
      const { streaming } = get()
      if (streaming) void window.api.abort(streaming.requestId)
    },

    saveSettings: async (patch) => {
      const next = { ...get().settings, ...patch }
      await window.api.saveSettings(next)
      set({ settings: next })
    },

    saveProvider: async (p) => {
      await window.api.saveProvider(p)
      await get().refreshProviders()
    },

    deleteProvider: async (id) => {
      await window.api.deleteProvider(id)
      await get().refreshProviders()
    },

    applyChatEvent: (ev) => {
      const state = get()
      switch (ev.type) {
        case 'start': {
          const convId = ev.conversation.id
          lastCompleted.delete(convId)
          clearStashFor(convId)
          const last = ev.conversation.messages[ev.conversation.messages.length - 1]
          const messageId = last?.id ?? ''
          if (last) msgConv.set(last.id, convId)
          requestConv.set(ev.requestId, convId)
          const nextActive = {
            ...state.activeByConv,
            [convId]: { requestId: ev.requestId, messageId }
          }
          const nextRequests = { ...state.lastRequests }
          delete nextRequests[convId]

          if (state.conv?.id === convId) {
            clearFlushTimer()
            pending.clear()
            set({
              conv: ev.conversation,
              streaming: nextActive[convId],
              activeByConv: nextActive,
              lastRequest: null,
              lastRequests: nextRequests
            })
            startFlusher()
          } else {
            set({ activeByConv: nextActive, lastRequests: nextRequests })
          }
          void get().refreshMetas()
          break
        }
        case 'request': {
          const convId =
            requestConv.get(ev.requestId) ??
            Object.keys(state.activeByConv).find(
              (k) => state.activeByConv[k].requestId === ev.requestId
            )
          if (!convId) break
          const nextRequests = { ...state.lastRequests, [convId]: ev.payload }
          if (state.conv?.id === convId) {
            set({ lastRequest: ev.payload, lastRequests: nextRequests })
          } else {
            set({ lastRequests: nextRequests })
          }
          break
        }
        case 'delta':
        case 'reasoning': {
          const convId =
            msgConv.get(ev.messageId) ??
            (state.conv?.messages.some((m) => m.id === ev.messageId) ? state.conv.id : undefined)
          if (!convId) break
          msgConv.set(ev.messageId, convId)
          if (openingConvId === convId) {
            const buf = stash.get(ev.messageId) ?? { convId, content: '', reasoning: '' }
            if (ev.type === 'delta') buf.content += ev.text
            else buf.reasoning += ev.text
            stash.set(ev.messageId, buf)
            break
          }
          if (convId !== state.conv?.id) break
          const buf = pending.get(ev.messageId) ?? { content: '', reasoning: '' }
          if (ev.type === 'delta') buf.content += ev.text
          else buf.reasoning += ev.text
          pending.set(ev.messageId, buf)
          startFlusher()
          break
        }
        case 'tool': {
          const convId = msgConv.get(ev.messageId) ?? requestConv.get(ev.requestId)
          const nextApproval = state.agentApproval?.requestId === ev.requestId && state.agentApproval.step.id === ev.step.id && ev.step.status !== 'awaiting_approval'
            ? null
            : state.agentApproval
          if (convId && state.conv?.id === convId) {
            const messages = state.conv.messages.map((m) => {
              if (m.id !== ev.messageId) return m
              const steps = [...(m.agentSteps ?? [])]
              const index = steps.findIndex((x) => x.id === ev.step.id)
              if (index >= 0) steps[index] = ev.step
              else steps.push(ev.step)
              return { ...m, agentSteps: steps }
            })
            set({ conv: { ...state.conv, messages }, agentApproval: nextApproval })
          } else if (nextApproval !== state.agentApproval) set({ agentApproval: nextApproval })
          break
        }
        case 'approval': {
          set({ agentApproval: ev.approval })
          break
        }
        case 'done':
        case 'error':
        case 'aborted': {
          const convId = ev.conversation.id
          lastCompleted.set(convId, { requestId: ev.requestId, conversation: ev.conversation })
          if (lastCompleted.size > 50) {
            const first = lastCompleted.keys().next().value
            if (first) lastCompleted.delete(first)
          }
          const nextActive = { ...state.activeByConv }
          if (nextActive[convId]?.requestId === ev.requestId) delete nextActive[convId]
          if (openingConvId !== convId) clearStashFor(convId)
          requestConv.delete(ev.requestId)
          const agentApproval = state.agentApproval?.requestId === ev.requestId ? null : state.agentApproval
          const lastRequest = state.lastRequests[convId] ?? state.lastRequest

          if (state.conv?.id === convId) {
            clearFlushTimer()
            pending.clear()
            set({ conv: ev.conversation, streaming: null, activeByConv: nextActive, lastRequest, agentApproval })
          } else {
            set({ activeByConv: nextActive, agentApproval })
          }
          void get().refreshMetas()
          if (ev.type === 'error') {
            toast.error(`请求失败：${ev.message}`, { duration: 10000 })
          }
          break
        }
      }
    },

    setSettingsOpen: (open, tab) =>
      set({ settingsOpen: open, ...(tab ? { settingsTab: tab } : {}) }),
    toggleInspector: () => set({ inspectorOpen: !get().inspectorOpen }),
    respondAgentApproval: async (approved) => {
      const approval = get().agentApproval
      if (!approval) return
      set({ agentApproval: null })
      await window.api.respondAgentApproval(approval.requestId, approval.step.id, approved)
    }
  }
})
