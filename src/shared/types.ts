export type ApiFormat = 'auto' | 'chat' | 'responses'
export type ResolvedFormat = 'chat' | 'responses'

export interface Provider {
  id: string
  name: string
  baseUrl: string
  apiKey: string
  format: ApiFormat
  models: string[]
  createdAt: number
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  reasoning?: string
  createdAt: number
  model?: string
  error?: string
}

export interface Conversation {
  id: string
  title: string
  providerId: string | null
  model: string | null
  systemPrompt: string
  temperature: number | null
  maxTokens: number | null
  topP: number | null
  pinned?: boolean
  messages: ChatMessage[]
  createdAt: number
  updatedAt: number
}

export type ConversationMeta = Omit<Conversation, 'messages'> & { messageCount: number; preview: string }

export interface ConversationSearchResult {
  meta: ConversationMeta
  snippet: string
}

export interface ActiveStreamInfo {
  requestId: string
  messageId: string
}

export interface ConversationState {
  conversation: Conversation | null
  activeStream: ActiveStreamInfo | null
  lastRequest: RequestPayload | null
}

export interface Settings {
  theme: 'light' | 'dark' | 'system'
  updateFeedUrl: string
  autoCheckUpdate: boolean
  sendOnEnter: boolean
  chatFontSize: number
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  updateFeedUrl: 'https://github.com/plxlaaa/purechat',
  autoCheckUpdate: true,
  sendOnEnter: true,
  chatFontSize: 15.5
}

export interface RequestPayload {
  url: string
  format: ResolvedFormat
  body: Record<string, unknown>
}

export interface RequestPreview {
  url: string
  format: ResolvedFormat
  body: Record<string, unknown>
  providerName: string
  autoFallback: boolean
}

export type ChatEvent =
  | { requestId: string; type: 'start'; conversation: Conversation }
  | { requestId: string; type: 'request'; payload: RequestPayload }
  | { requestId: string; type: 'delta'; messageId: string; text: string }
  | { requestId: string; type: 'reasoning'; messageId: string; text: string }
  | { requestId: string; type: 'done'; conversation: Conversation }
  | { requestId: string; type: 'error'; messageId: string; message: string; conversation: Conversation }
  | { requestId: string; type: 'aborted'; conversation: Conversation }

export interface UpdateStatus {
  state: 'idle' | 'checking' | 'available' | 'not-available' | 'downloading' | 'downloaded' | 'error'
  version?: string
  percent?: number
  error?: string
  releaseNotes?: string
}

export interface ProviderDraft {
  name: string
  baseUrl: string
  apiKey: string
  format: ApiFormat
}
