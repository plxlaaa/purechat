import { contextBridge, ipcRenderer } from 'electron'
import type {
  ChatEvent,
  Conversation,
  ConversationMeta,
  ConversationSearchResult,
  ConversationState,
  Provider,
  ProviderDraft,
  RequestPreview,
  ResolvedFormat,
  Settings,
  UpdateStatus
} from '../shared/types'

const api = {
  getSettings: (): Promise<Settings> => ipcRenderer.invoke('settings:get'),
  saveSettings: (s: Settings): Promise<void> => ipcRenderer.invoke('settings:save', s),

  listProviders: (): Promise<Provider[]> => ipcRenderer.invoke('providers:list'),
  saveProvider: (p: Provider): Promise<void> => ipcRenderer.invoke('providers:save', p),
  deleteProvider: (id: string): Promise<void> => ipcRenderer.invoke('providers:delete', id),
  fetchModels: (draft: ProviderDraft): Promise<string[]> => ipcRenderer.invoke('models:fetch', draft),

  listConversations: (): Promise<ConversationMeta[]> => ipcRenderer.invoke('conversations:list'),
  getConversation: (id: string): Promise<Conversation | null> =>
    ipcRenderer.invoke('conversations:get', id),
  getConversationState: (id: string): Promise<ConversationState> =>
    ipcRenderer.invoke('conversations:getState', id),
  searchConversations: (query: string): Promise<ConversationSearchResult[]> =>
    ipcRenderer.invoke('conversations:search', query),
  createConversation: (partial?: { providerId?: string | null; model?: string | null; mode?: 'agent' | 'chat'; workspace?: string }): Promise<Conversation> =>
    ipcRenderer.invoke('conversations:create', partial),
  updateConversation: (conv: Conversation): Promise<Conversation> =>
    ipcRenderer.invoke('conversations:update', conv),
  deleteConversation: (id: string): Promise<void> => ipcRenderer.invoke('conversations:delete', id),

  send: (convId: string, text: string): Promise<{ requestId: string }> =>
    ipcRenderer.invoke('chat:send', convId, text),
  regenerate: (convId: string, fromMessageId?: string): Promise<{ requestId: string }> =>
    ipcRenderer.invoke('chat:regenerate', convId, fromMessageId),
  editMessage: (convId: string, messageId: string, text: string): Promise<{ requestId: string }> =>
    ipcRenderer.invoke('chat:edit', convId, messageId, text),
  abort: (requestId: string): Promise<void> => ipcRenderer.invoke('chat:abort', requestId),
  respondAgentApproval: (requestId: string, stepId: string, approved: boolean): Promise<void> =>
    ipcRenderer.invoke('agent:approval', requestId, stepId, approved),
  chooseAgentWorkspace: (): Promise<string | null> => ipcRenderer.invoke('agent:chooseWorkspace'),
  previewRequest: (
    conv: Conversation | null,
    draftText?: string,
    format?: ResolvedFormat
  ): Promise<RequestPreview | null> => ipcRenderer.invoke('chat:preview', conv, draftText, format),
  onChatEvent: (cb: (ev: ChatEvent) => void): (() => void) => {
    const listener = (_e: Electron.IpcRendererEvent, ev: ChatEvent): void => cb(ev)
    ipcRenderer.on('chat:event', listener)
    return () => ipcRenderer.removeListener('chat:event', listener)
  },

  exportConversation: (
    convId: string,
    format: 'md' | 'json'
  ): Promise<{ ok: boolean; canceled?: boolean; filePath?: string; message?: string }> =>
    ipcRenderer.invoke('export:conversation', convId, format),

  updater: {
    status: (): Promise<UpdateStatus> => ipcRenderer.invoke('updater:status'),
    check: (): Promise<void> => ipcRenderer.invoke('updater:check'),
    download: (): Promise<void> => ipcRenderer.invoke('updater:download'),
    install: (): Promise<void> => ipcRenderer.invoke('updater:install'),
    onStatus: (cb: (s: UpdateStatus) => void): (() => void) => {
      const listener = (_e: Electron.IpcRendererEvent, s: UpdateStatus): void => cb(s)
      ipcRenderer.on('updater:status', listener)
      return () => ipcRenderer.removeListener('updater:status', listener)
    }
  },

  window: {
    minimize: (): Promise<void> => ipcRenderer.invoke('window:minimize'),
    toggleMaximize: (): Promise<void> => ipcRenderer.invoke('window:toggle-maximize'),
    close: (): Promise<void> => ipcRenderer.invoke('window:close'),
    setOverlay: (c: { color: string; symbolColor: string }): void =>
      ipcRenderer.send('window:overlay', c)
  },

  appInfo: (): Promise<{ version: string; platform: string; packaged: boolean }> =>
    ipcRenderer.invoke('app:info'),
  openExternal: (url: string): Promise<void> => ipcRenderer.invoke('shell:open', url)
}

contextBridge.exposeInMainWorld('api', api)
export type PureChatApi = typeof api
