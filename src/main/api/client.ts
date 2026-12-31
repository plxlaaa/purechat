import {
  AgentToolCall,
  ChatMessage,
  Conversation,
  Provider,
  RequestPayload,
  RequestPreview,
  ResolvedFormat
} from '../../shared/types'
import { AGENT_TOOL_DEFINITIONS, agentInstructions, harnessMode } from '../agent/tools'
import { createSseParser } from './sse'

export class ApiError extends Error {
  status?: number
  constructor(message: string, status?: number) {
    super(message)
    this.status = status
  }
}

export function normalizeBase(baseUrl: string): string {
  let b = baseUrl.trim().replace(/\/+$/, '')
  if (!/\/v1$/.test(b) && !/\/(chat\/completions|responses|models)$/.test(b)) b += '/v1'
  return b
}

export function endpointFor(baseUrl: string, format: ResolvedFormat): string {
  const b = baseUrl.trim().replace(/\/+$/, '')
  if (format === 'chat') {
    if (b.endsWith('/chat/completions')) return b
    return `${normalizeBase(b)}/chat/completions`
  }
  if (b.endsWith('/responses')) return b
  return `${normalizeBase(b)}/responses`
}

export interface HistoryMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  toolCallId?: string
  toolCalls?: AgentToolCall[]
}

/** Pure chat history: only the user's System prompt plus this conversation. */
export function historyMessages(conv: Conversation): HistoryMessage[] {
  const msgs: HistoryMessage[] = []
  const sys = conv.systemPrompt.trim()
  if (sys) msgs.push({ role: 'system', content: sys })
  for (const m of conv.messages) {
    if (m.error) continue
    if (!m.content) continue
    msgs.push({ role: m.role, content: m.content })
  }
  return msgs
}

/** Harness-aware history. Agent instructions are visible in the request inspector. */
export function requestHistory(conv: Conversation, workspace = ''): HistoryMessage[] {
  if (harnessMode(conv) !== 'agent') return historyMessages(conv)
  const msgs: HistoryMessage[] = [{ role: 'system', content: agentInstructions(conv.systemPrompt, workspace) }]
  for (const m of conv.messages) {
    if (m.error || !m.content) continue
    msgs.push({ role: m.role, content: m.content })
  }
  return msgs
}

export function buildChatBody(
  model: string,
  history: HistoryMessage[],
  conv: Pick<Conversation, 'temperature' | 'maxTokens' | 'topP'>
): Record<string, unknown> {
  const messages = history.map((m) => {
    if (m.role === 'tool') return { role: 'tool', tool_call_id: m.toolCallId, content: m.content }
    if (m.toolCalls?.length) {
      return {
        role: 'assistant',
        content: m.content || null,
        tool_calls: m.toolCalls.map((c) => ({
          id: c.id,
          type: 'function',
          function: { name: c.name, arguments: c.arguments }
        }))
      }
    }
    return { role: m.role, content: m.content }
  })
  const body: Record<string, unknown> = { model, messages, stream: true }
  if (conv.temperature != null) body.temperature = conv.temperature
  if (conv.maxTokens != null) body.max_tokens = conv.maxTokens
  if (conv.topP != null) body.top_p = conv.topP
  return body
}

export function buildResponsesBody(
  model: string,
  history: HistoryMessage[],
  conv: Pick<Conversation, 'temperature' | 'maxTokens' | 'topP'>
): Record<string, unknown> {
  const body: Record<string, unknown> = { model, stream: true, input: [] as unknown[] }
  const input = body.input as Record<string, unknown>[]
  const instructions: string[] = []
  for (const m of history) {
    if (m.role === 'system') instructions.push(m.content)
    else if (m.role === 'tool') {
      input.push({ type: 'function_call_output', call_id: m.toolCallId, output: m.content })
    } else if (m.toolCalls?.length) {
      if (m.content) input.push({ role: 'assistant', content: m.content })
      for (const c of m.toolCalls) {
        input.push({ type: 'function_call', call_id: c.id, name: c.name, arguments: c.arguments })
      }
    } else input.push({ role: m.role, content: m.content })
  }
  if (instructions.length) body.instructions = instructions.join('\n\n')
  if (conv.temperature != null) body.temperature = conv.temperature
  if (conv.maxTokens != null) body.max_output_tokens = conv.maxTokens
  if (conv.topP != null) body.top_p = conv.topP
  return body
}

export function attachHarnessTools(
  body: Record<string, unknown>,
  format: ResolvedFormat,
  conv: Conversation
): Record<string, unknown> {
  if (harnessMode(conv) !== 'agent') return body
  body.tools = AGENT_TOOL_DEFINITIONS.map((t) => format === 'chat'
    ? { type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } }
    : { type: 'function', name: t.name, description: t.description, parameters: t.parameters, strict: false })
  body.tool_choice = 'auto'
  return body
}

export function buildRequestBody(
  model: string,
  history: HistoryMessage[],
  conv: Conversation,
  format: ResolvedFormat
): Record<string, unknown> {
  const body = format === 'chat'
    ? buildChatBody(model, history, conv)
    : buildResponsesBody(model, history, conv)
  return attachHarnessTools(body, format, conv)
}

/** Preview uses exactly the same request constructors as the real sender. */
export function buildPreview(
  conv: Conversation,
  provider: Provider,
  format?: ResolvedFormat,
  workspace = ''
): RequestPreview {
  const resolved: ResolvedFormat = format ?? (provider.format === 'auto' ? 'chat' : provider.format)
  const model = conv.model ?? ''
  const mode = harnessMode(conv)
  const history = requestHistory(conv, workspace)
  const body = buildRequestBody(model, history, conv, resolved)
  return {
    url: endpointFor(provider.baseUrl, resolved),
    format: resolved,
    body,
    providerName: provider.name,
    autoFallback: provider.format === 'auto',
    mode,
    workspace: mode === 'agent' ? workspace : undefined,
    toolCount: mode === 'agent' ? AGENT_TOOL_DEFINITIONS.length : 0
  }
}

export interface SendHandlers {
  onRequest: (payload: RequestPayload) => void
  onDelta: (text: string) => void
  onReasoning: (text: string) => void
  onToolCall?: (call: AgentToolCall) => void
  onDone: (usage?: Record<string, unknown>) => void
  onError: (message: string) => void
  onAborted: () => void
}

function extractErrMsg(text: string): string {
  try {
    const j = JSON.parse(text)
    const e = j.error
    if (typeof e === 'string') return e
    if (e?.message) return String(e.message)
    if (j.message) return String(j.message)
  } catch {
    /* not json */
  }
  return text.replace(/\s+/g, ' ').slice(0, 500)
}

async function streamRequest(
  url: string,
  apiKey: string,
  format: ResolvedFormat,
  body: Record<string, unknown>,
  signal: AbortSignal,
  h: SendHandlers
): Promise<void> {
  h.onRequest({ url, format, body })
  let res: Response
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        Accept: 'text/event-stream'
      },
      body: JSON.stringify(body),
      signal
    })
  } catch (e) {
    if (signal.aborted) throw e
    throw new ApiError(`网络错误：${(e as Error).message}`)
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new ApiError(`HTTP ${res.status}：${extractErrMsg(text) || res.statusText}`, res.status)
  }
  if (!res.body) throw new ApiError('响应无内容流')

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let finished = false
  let errVar: string | null = null
  let usage: Record<string, unknown> | undefined
  const chatCalls = new Map<number, AgentToolCall>()
  const responseCalls = new Map<string, AgentToolCall>()

  const upsertResponseCall = (key: string, item: Record<string, any>): void => {
    const prev = responseCalls.get(key) ?? { id: '', name: '', arguments: '' }
    const id = String(item.call_id ?? item.id ?? prev.id ?? key)
    const existing = responseCalls.get(key)
    responseCalls.set(key, {
      id: id || prev.id || key,
      name: typeof item.name === 'string' && item.name ? item.name : prev.name,
      arguments: typeof item.arguments === 'string' && item.arguments ? item.arguments : prev.arguments
    })
    if (!existing) responseCalls.get(key)!.id = id || key
  }

  const parser = createSseParser((data) => {
    if (data === '[DONE]') {
      finished = true
      return
    }
    let j: Record<string, any>
    try { j = JSON.parse(data) } catch { return }
    if (format === 'chat') {
      if (j.error) {
        errVar = typeof j.error === 'string' ? j.error : (j.error.message ?? JSON.stringify(j.error))
        return
      }
      const choice = j.choices?.[0]
      const d = choice?.delta ?? {}
      if (typeof d.content === 'string' && d.content) h.onDelta(d.content)
      const r = d.reasoning_content ?? d.reasoning
      if (typeof r === 'string' && r) h.onReasoning(r)
      if (Array.isArray(d.tool_calls)) {
        for (const raw of d.tool_calls) {
          const index = Number(raw.index ?? chatCalls.size)
          const prev = chatCalls.get(index) ?? { id: '', name: '', arguments: '' }
          chatCalls.set(index, {
            id: typeof raw.id === 'string' && raw.id ? raw.id : prev.id,
            name: typeof raw.function?.name === 'string' && raw.function.name ? raw.function.name : prev.name,
            arguments: prev.arguments + (typeof raw.function?.arguments === 'string' ? raw.function.arguments : '')
          })
        }
      }
      if (j.usage) usage = j.usage
      if (choice?.finish_reason) finished = true
    } else {
      switch (j.type) {
        case 'response.output_text.delta':
          if (typeof j.delta === 'string' && j.delta) h.onDelta(j.delta)
          break
        case 'response.reasoning_summary_text.delta':
          if (typeof j.delta === 'string' && j.delta) h.onReasoning(j.delta)
          break
        case 'response.output_item.added':
        case 'response.output_item.done':
          if (j.item?.type === 'function_call') upsertResponseCall(String(j.item.id ?? j.item.call_id ?? j.item_id), j.item)
          break
        case 'response.function_call_arguments.delta': {
          const key = String(j.item_id ?? j.call_id ?? 'default')
          const prev = responseCalls.get(key) ?? { id: String(j.call_id ?? key), name: '', arguments: '' }
          prev.arguments += typeof j.delta === 'string' ? j.delta : ''
          responseCalls.set(key, prev)
          break
        }
        case 'response.function_call_arguments.done': {
          const key = String(j.item_id ?? j.call_id ?? 'default')
          const prev = responseCalls.get(key) ?? { id: String(j.call_id ?? key), name: '', arguments: '' }
          if (typeof j.arguments === 'string') prev.arguments = j.arguments
          responseCalls.set(key, prev)
          break
        }
        case 'response.completed':
          finished = true
          usage = j.response?.usage
          if (Array.isArray(j.response?.output)) {
            for (const item of j.response.output) {
              if (item?.type === 'function_call') upsertResponseCall(String(item.id ?? item.call_id), item)
            }
          }
          break
        case 'response.failed':
        case 'error':
          errVar = j.response?.error?.message ?? j.message ?? '响应失败'
          break
      }
    }
  })

  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      parser.push(decoder.decode(value, { stream: true }))
      if (errVar) throw new ApiError(errVar)
      if (finished) break
    }
    parser.flush()
    if (errVar) throw new ApiError(errVar)
  } catch (e) {
    if (signal.aborted) {
      h.onAborted()
      return
    }
    throw e
  } finally {
    try { await reader.cancel() } catch { /* ignore */ }
  }
  if (signal.aborted) {
    h.onAborted()
    return
  }

  const calls = format === 'chat' ? [...chatCalls.values()] : [...responseCalls.values()]
  const seen = new Set<string>()
  for (const call of calls) {
    if (!call.name || !call.id) continue
    const key = `${call.id}:${call.name}:${call.arguments}`
    if (seen.has(key)) continue
    seen.add(key)
    h.onToolCall?.(call)
  }
  h.onDone(usage)
}

export async function sendChat(
  provider: Provider,
  model: string,
  history: HistoryMessage[],
  conv: Conversation,
  signal: AbortSignal,
  h: SendHandlers
): Promise<void> {
  const formats: ResolvedFormat[] = provider.format === 'auto' ? ['chat', 'responses'] : [provider.format]
  let lastErr: ApiError | null = null
  for (let i = 0; i < formats.length; i++) {
    const format = formats[i]
    const url = endpointFor(provider.baseUrl, format)
    const body = buildRequestBody(model, history, conv, format)
    try {
      await streamRequest(url, provider.apiKey, format, body, signal, h)
      return
    } catch (e) {
      if (signal.aborted) {
        h.onAborted()
        return
      }
      const err = e instanceof ApiError ? e : new ApiError(String((e as Error).message ?? e))
      lastErr = err
      const canFallback = provider.format === 'auto' && i === 0 && (err.status === 404 || err.status === 405)
      if (!canFallback) {
        h.onError(err.message)
        return
      }
    }
  }
  h.onError(lastErr?.message ?? '请求失败')
}

export async function fetchModels(baseUrl: string, apiKey: string): Promise<string[]> {
  const url = `${normalizeBase(baseUrl)}/models`
  let res: Response
  try {
    res = await fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(15000)
    })
  } catch (e) {
    throw new ApiError(`网络错误：${(e as Error).message}`)
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new ApiError(`HTTP ${res.status}：${extractErrMsg(text) || res.statusText}`, res.status)
  }
  const j = (await res.json()) as any
  const list = Array.isArray(j) ? j : j.data
  if (!Array.isArray(list)) throw new ApiError('无法解析模型列表（接口未返回 data 数组）')
  return list
    .map((m: any) => (typeof m === 'string' ? m : m?.id))
    .filter((x: unknown): x is string => typeof x === 'string' && x.length > 0)
    .sort()
}
