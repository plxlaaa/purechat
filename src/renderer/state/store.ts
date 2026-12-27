import { create } from 'zustand'
import { toast } from 'sonner'
import type {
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

interface AppState {
  ready: boolean
  settings: Settings
  providers: Provider[]
  metas: ConversationMeta[]
  conv: Conversation | null
  streaming: { requestId: string; messageId: string } | null
  lastRequest: RequestPayload | null
  lastRequests: Record<string, RequestPayload>
  updateStatus: UpdateStatus
  appInfo: AppInfo
  settingsOpen: boolean
  settingsTab: string
  inspectorOpen: boolean

  init: () => Promise<void>
  refreshMetas: () => Promise<void>
  refreshProviders: () => Promise<void>
  openConversation: (id: string) => Promise<void>
  newConversation: () => Promise<void>
  deleteConversation: (id: string) => Promise<void>
  updateConv: (patch: Partial<Conversation>) => Promise<void>
  send: (text: string) => Promise<void>
  regenerate: () => Promise<void>
  stop: () => void
  saveSettings: (patch: Partial<Settings>) => Promise<void>
  saveProvider: (p: Provider) => Promise<void>
  deleteProvider: (id: string) => Promise<void>
  applyChatEvent: (ev: ChatEvent) => void
  setSettingsOpen: (open: boolean, tab?: string) => void
  toggleInspector: () => void
}

const pending = new Map<string, { content: string; reasoning: string }>()
let flushTimer: ReturnType<typeof setInterval> | null = null

function defaultTarget(providers: Provider[], metas: ConversationMeta[]): { providerId: string | null; model: string | null } {
  const recent = metas.find((m) => m.providerId && m.model)
  if (recent && providers.some((p) => p.id === recent.providerId)) {
    return { providerId: recent.providerId, model: recent.model }
  }
  const p = providers.find((x) => x.models.length > 0)
  if (p) return { providerId: p.id, model: p.models[0] }
  return { providerId: providers[0]?.id ?? null, model: null }
}

let initialized = false

export const useApp = create<AppState>((set, get) => {
  const flushPending = (): void => {
    if (pending.size === 0) return
    const state = get()
    if (!state.conv) {
      pending.clear()
      return
    }
    const messages = state.conv.messages.map((m) => {
      const buf = pending.get(m.id)
      if (!buf) return m
      return {
        ...m,
        content: m.content + buf.content,
        reasoning: (m.reasoning ?? '') + buf.reasoning || undefined
      }
    })
    pending.clear()
    set({ conv: { ...state.conv, messages } })
  }
  const startFlusher = (): void => {
    if (flushTimer) return
    flushTimer = setInterval(flushPending, 60)
  }
  const stopFlusher = (): void => {
    if (flushTimer) {
      clearInterval(flushTimer)
      flushTimer = null
    }
    flushPending()
  }

  return {
    ready: false,
    settings: DEFAULT_SETTINGS,
    providers: [],
    metas: [],
    conv: null,
    streaming: null,
    lastRequest: null,
    lastRequests: {},
    updateStatus: { state: 'idle' },
    appInfo: { version: '1.1.0', platform: 'win32', packaged: true },
    settingsOpen: false,
    settingsTab: 'providers',
    inspectorOpen: false,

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
          toast.info(`发现新版本 v${s.version}，可到 设置 → 更新 下载`)
        }
        if (s.state === 'downloaded') {
          toast.success('更新已下载完成，可随时重启安装', { duration: 8000 })
        }
      })
      if (metas.length > 0) await get().openConversation(metas[0].id)
    },

    refreshMetas: async () => set({ metas: await window.api.listConversations() }),
    refreshProviders: async () => set({ providers: await window.api.listProviders() }),

    openConversation: async (id) => {
      stopFlusher()
      pending.clear()
      const conv = await window.api.getConversation(id)
      const cached = conv ? (get().lastRequests[conv.id] ?? null) : null
      set({ conv, streaming: null, lastRequest: cached })
    },

    newConversation: async () => {
      const { providers, metas, conv: cur } = get()
      if (cur && cur.messages.length === 0) {
        set({ conv: cur, streaming: null, lastRequest: null })
        return
      }
      const conv = await window.api.createConversation(defaultTarget(providers, metas))
      await get().refreshMetas()
      set({ conv, streaming: null, lastRequest: null })
    },

    deleteConversation: async (id) => {
      await window.api.deleteConversation(id)
      const { conv, metas } = get()
      await get().refreshMetas()
      if (conv?.id === id) {
        const rest = get().metas
        if (rest.length > 0) await get().openConversation(rest[0].id)
        else set({ conv: null, streaming: null, lastRequest: null })
      }
      void metas
    },

    updateConv: async (patch) => {
      const conv = get().conv
      if (!conv) return
      const next = { ...conv, ...patch }
      const saved = await window.api.updateConversation(next)
      set({ conv: saved })
      if (patch.title !== undefined || patch.providerId !== undefined || patch.model !== undefined) {
        await get().refreshMetas()
      }
    },

    send: async (text) => {
      const state = get()
      if (state.streaming) return
      let conv = state.conv
      if (!conv) {
        conv = await window.api.createConversation(defaultTarget(state.providers, state.metas))
        set({ conv })
        await get().refreshMetas()
      }
      if (!conv.providerId || !conv.model) {
        toast.error('请先在顶部选择中转站模型')
        return
      }
      try {
        await window.api.send(conv.id, text)
      } catch (e) {
        toast.error(String((e as Error).message ?? e))
      }
    },

    regenerate: async () => {
      const { conv, streaming } = get()
      if (!conv || streaming) return
      try {
        await window.api.regenerate(conv.id)
      } catch (e) {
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
          const last = ev.conversation.messages[ev.conversation.messages.length - 1]
          const nextRequests = { ...state.lastRequests }
          delete nextRequests[ev.conversation.id]
          set({
            conv: ev.conversation,
            streaming: { requestId: ev.requestId, messageId: last?.id ?? '' },
            lastRequest: null,
            lastRequests: nextRequests
          })
          startFlusher()
          break
        }
        case 'request':
          if (state.streaming?.requestId === ev.requestId && state.conv) {
            set({
              lastRequest: ev.payload,
              lastRequests: { ...state.lastRequests, [state.conv.id]: ev.payload }
            })
          }
          break
        case 'delta':
        case 'reasoning': {
          if (state.streaming?.requestId !== ev.requestId) break
          const buf = pending.get(ev.messageId) ?? { content: '', reasoning: '' }
          if (ev.type === 'delta') buf.content += ev.text
          else buf.reasoning += ev.text
          pending.set(ev.messageId, buf)
          break
        }
        case 'done':
          stopFlusher()
          set({ conv: ev.conversation, streaming: null })
          void get().refreshMetas()
          break
        case 'error':
          stopFlusher()
          set({ conv: ev.conversation, streaming: null })
          void get().refreshMetas()
          toast.error(`请求失败：${ev.message}`, { duration: 10000 })
          break
        case 'aborted':
          stopFlusher()
          set({ conv: ev.conversation, streaming: null })
          void get().refreshMetas()
          break
      }
    },

    setSettingsOpen: (open, tab) =>
      set({ settingsOpen: open, ...(tab ? { settingsTab: tab } : {}) }),
    toggleInspector: () => set({ inspectorOpen: !get().inspectorOpen })
  }
})
