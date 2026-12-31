export type ApiFormat = 'auto' | 'chat' | 'responses'
export type ResolvedFormat = 'chat' | 'responses'
export type HarnessMode = 'agent' | 'chat'

export interface Provider {
  id: string
  name: string
  baseUrl: string
  apiKey: string
  format: ApiFormat
  models: string[]
  createdAt: number
}

export type AgentToolName = 'list_dir' | 'read_file' | 'search_files' | 'write_file' | 'run_command'
export type AgentStepStatus = 'awaiting_approval' | 'running' | 'done' | 'error' | 'rejected'

export interface AgentToolCall {
  id: string
  name: string
  arguments: string
}

export interface AgentStep {
  id: string
  name: AgentToolName | string
  arguments: string
  status: AgentStepStatus
  summary?: string
  output?: string
  startedAt: number
  finishedAt?: number
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  reasoning?: string
  createdAt: number
  model?: string
  error?: string
  agentSteps?: AgentStep[]
}

export interface Conversation {
  id: string
  title: string
  providerId: string | null
  model: string | null
  /** Missing on pre-harness conversations: those intentionally remain pure chat. */
  mode?: HarnessMode
  /** Absolute local working directory used by Agent tools. */
  workspace?: string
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
  defaultMode: HarnessMode
  agentWorkspace: string
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  updateFeedUrl: 'https://github.com/plxlaaa/purechat',
  autoCheckUpdate: true,
  sendOnEnter: true,
  chatFontSize: 15.5,
  defaultMode: 'agent',
  agentWorkspace: ''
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
  mode?: HarnessMode
  workspace?: string
  toolCount?: number
}

export interface AgentApprovalRequest {
  requestId: string
  messageId: string
  conversationId: string
  step: AgentStep
}

export type ChatEvent =
  | { requestId: string; type: 'start'; conversation: Conversation }
  | { requestId: string; type: 'request'; payload: RequestPayload }
  | { requestId: string; type: 'delta'; messageId: string; text: string }
  | { requestId: string; type: 'reasoning'; messageId: string; text: string }
  | { requestId: string; type: 'tool'; messageId: string; step: AgentStep }
  | { requestId: string; type: 'approval'; approval: AgentApprovalRequest }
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
