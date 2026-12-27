import {
  ChatMessage,
  Conversation,
  Provider,
  RequestPayload,
  RequestPreview,
  ResolvedFormat
} from '../../shared/types'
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
  role: 'system' | 'user' | 'assistant'
  content: string
}

/**
 * 纯净承诺：这里构造的消息列表 = 用户自己写的 system prompt（非空时）+ 本会话历史。
 * 绝不注入任何内置/隐藏提示词，绝不混入其它会话内容。
 */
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

export function buildChatBody(
  model: string,
  history: HistoryMessage[],
  conv: Pick<Conversation, 'temperature' | 'maxTokens' | 'topP'>
): Record<string, unknown> {
  const body: Record<string, unknown> = { model, messages: history, stream: true }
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
  const input = body.input as { role: string; content: string }[]
  for (const m of history) {
    if (m.role === 'system') body.instructions = m.content
    else input.push({ role: m.role, content: m.content })
  }
  if (conv.temperature != null) body.temperature = conv.temperature
  if (conv.maxTokens != null) body.max_output_tokens = conv.maxTokens
  if (conv.topP != null) body.top_p = conv.topP
  return body
}

/**
 * 构造与 sendChat 完全一致的预览请求（不含 Authorization / apiKey）。
 * auto 格式默认预览首先尝试的 chat；调用方可显式指定 'responses' 查看回退后的请求。
 */
export function buildPreview(
  conv: Conversation,
  provider: Provider,
  format?: ResolvedFormat
): RequestPreview {
  const resolved: ResolvedFormat = format ?? (provider.format === 'auto' ? 'chat' : provider.format)
  const model = conv.model ?? ''
  const history = historyMessages(conv)
  const body =
    resolved === 'chat'
      ? buildChatBody(model, history, conv)
      : buildResponsesBody(model, history, conv)
  return {
    url: endpointFor(provider.baseUrl, resolved),
    format: resolved,
    body,
    providerName: provider.name,
    autoFallback: provider.format === 'auto'
  }
}

export interface SendHandlers {
  onRequest: (payload: RequestPayload) => void
  onDelta: (text: string) => void
  onReasoning: (text: string) => void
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

  const parser = createSseParser((data) => {
    if (data === '[DONE]') {
      finished = true
      return
    }
    let j: Record<string, any>
    try {
      j = JSON.parse(data)
    } catch {
      return
    }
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
        case 'response.completed':
          finished = true
          usage = j.response?.usage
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
    try {
      await reader.cancel()
    } catch {
      /* ignore */
    }
  }
  if (signal.aborted) {
    h.onAborted()
    return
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
  const formats: ResolvedFormat[] =
    provider.format === 'auto' ? ['chat', 'responses'] : [provider.format]
  let lastErr: ApiError | null = null
  for (let i = 0; i < formats.length; i++) {
    const format = formats[i]
    const url = endpointFor(provider.baseUrl, format)
    const body =
      format === 'chat'
        ? buildChatBody(model, history, conv)
        : buildResponsesBody(model, history, conv)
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
      const canFallback =
        provider.format === 'auto' && i === 0 && (err.status === 404 || err.status === 405)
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
