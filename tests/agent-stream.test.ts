import { describe, expect, it, vi } from 'vitest'
import { sendChat } from '../src/main/api/client'
import type { AgentToolCall, Conversation, Provider } from '../src/shared/types'

const conversation: Conversation = {
  id: 'c1', title: '工具流', providerId: 'p1', model: 'gpt-test', mode: 'agent', systemPrompt: '',
  temperature: null, maxTokens: null, topP: null, messages: [], createdAt: 0, updatedAt: 0
}
function provider(format: 'chat' | 'responses'): Provider {
  return { id: 'p1', name: 'mock', baseUrl: 'https://mock.local/v1', apiKey: 'key', format, models: ['gpt-test'], createdAt: 0 }
}
function sse(events: unknown[]): Response {
  return new Response(events.map((e) => `data: ${typeof e === 'string' ? e : JSON.stringify(e)}\n\n`).join(''), {
    status: 200, headers: { 'Content-Type': 'text/event-stream' }
  })
}

describe('原生工具调用流解析', () => {
  it('拼接 Chat Completions 分片 function arguments', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(sse([
      { choices: [{ delta: { tool_calls: [{ index: 0, id: 'call_1', type: 'function', function: { name: 'read_file', arguments: '{"path":"a' } }] } }] },
      { choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: '.txt"}' } }] }, finish_reason: 'tool_calls' }] }
    ])))
    const calls: AgentToolCall[] = []
    const done = vi.fn()
    await sendChat(provider('chat'), 'gpt-test', [{ role: 'user', content: 'read' }], conversation, new AbortController().signal, {
      onRequest: vi.fn(), onDelta: vi.fn(), onReasoning: vi.fn(), onToolCall: (c) => calls.push(c),
      onDone: done, onError: (m) => { throw new Error(m) }, onAborted: vi.fn()
    })
    expect(calls).toEqual([{ id: 'call_1', name: 'read_file', arguments: '{"path":"a.txt"}' }])
    expect(done).toHaveBeenCalledOnce()
    vi.unstubAllGlobals()
  })

  it('解析 Responses function_call 事件并收集最终回答', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(sse([
      { type: 'response.output_item.added', item: { type: 'function_call', id: 'fc_1', call_id: 'call_2', name: 'list_dir', arguments: '' } },
      { type: 'response.function_call_arguments.delta', item_id: 'fc_1', delta: '{"path":' },
      { type: 'response.function_call_arguments.done', item_id: 'fc_1', arguments: '{"path":"."}' },
      { type: 'response.completed', response: { output: [{ type: 'function_call', id: 'fc_1', call_id: 'call_2', name: 'list_dir', arguments: '{"path":"."}' }] } }
    ])))
    const calls: AgentToolCall[] = []
    await sendChat(provider('responses'), 'gpt-test', [{ role: 'user', content: 'list' }], conversation, new AbortController().signal, {
      onRequest: vi.fn(), onDelta: vi.fn(), onReasoning: vi.fn(), onToolCall: (c) => calls.push(c),
      onDone: vi.fn(), onError: (m) => { throw new Error(m) }, onAborted: vi.fn()
    })
    expect(calls).toEqual([{ id: 'call_2', name: 'list_dir', arguments: '{"path":"."}' }])
    vi.unstubAllGlobals()
  })
})
