import { describe, expect, it } from 'vitest'
import {
  buildChatBody,
  buildResponsesBody,
  endpointFor,
  buildPreview,
  historyMessages,
  normalizeBase
} from '../src/main/api/client'
import type { Conversation, Provider } from '../src/shared/types'

function makeConv(overrides: Partial<Conversation> = {}): Conversation {
  return {
    id: 'c1',
    title: '测试',
    providerId: 'p1',
    model: 'gpt-test',
    systemPrompt: '',
    temperature: null,
    maxTokens: null,
    topP: null,
    messages: [
      { id: 'm1', role: 'user', content: '你好', createdAt: 1 },
      { id: 'm2', role: 'assistant', content: '你好！', createdAt: 2 }
    ],
    createdAt: 0,
    updatedAt: 0,
    ...overrides
  }
}

describe('纯净承诺：请求构造', () => {
  it('未设置 system prompt 时不发送任何 system 消息', () => {
    const h = historyMessages(makeConv())
    expect(h.map((m) => m.role)).toEqual(['user', 'assistant'])
    expect(h.every((m) => m.role !== 'system')).toBe(true)
  })

  it('system prompt 原样发送，无任何附加内容', () => {
    const h = historyMessages(makeConv({ systemPrompt: '你是海盗' }))
    expect(h[0]).toEqual({ role: 'system', content: '你是海盗' })
    expect(h.length).toBe(3)
  })

  it('空白 system prompt 视为未设置', () => {
    const h = historyMessages(makeConv({ systemPrompt: '   \n ' }))
    expect(h.some((m) => m.role === 'system')).toBe(false)
  })

  it('跳过空占位消息与失败消息', () => {
    const c = makeConv()
    c.messages.push({ id: 'm3', role: 'assistant', content: '', createdAt: 3 })
    c.messages.push({ id: 'm4', role: 'assistant', content: '部分', createdAt: 4, error: 'boom' })
    const h = historyMessages(c)
    expect(h.length).toBe(2)
  })

  it('chat 请求体只含 model/messages/stream 与用户显式参数', () => {
    const c = makeConv()
    const body = buildChatBody('gpt-test', historyMessages(c), c)
    expect(Object.keys(body).sort()).toEqual(['messages', 'model', 'stream'])
    expect(body.stream).toBe(true)
    expect(body.messages).toEqual(historyMessages(c))
  })

  it('用户参数仅在显式设置时发送', () => {
    const c = makeConv({ temperature: 0.7, maxTokens: 1024, topP: 0.9 })
    const body = buildChatBody('gpt-test', historyMessages(c), c)
    expect(body.temperature).toBe(0.7)
    expect(body.max_tokens).toBe(1024)
    expect(body.top_p).toBe(0.9)
  })

  it('responses 请求体：system 进 instructions，其余进 input', () => {
    const c = makeConv({ systemPrompt: '你是海盗' })
    const body = buildResponsesBody('gpt-test', historyMessages(c), c)
    expect(body.instructions).toBe('你是海盗')
    expect(body.input).toEqual([
      { role: 'user', content: '你好' },
      { role: 'assistant', content: '你好！' }
    ])
    const noSys = buildResponsesBody('gpt-test', historyMessages(makeConv()), makeConv())
    expect('instructions' in noSys).toBe(false)
  })

  it('会话隔离：历史只来自当前会话对象', () => {
    const a = makeConv({ messages: [{ id: 'a1', role: 'user', content: '会话A', createdAt: 1 }] })
    const b = makeConv({ id: 'c2', messages: [{ id: 'b1', role: 'user', content: '会话B', createdAt: 1 }] })
    expect(historyMessages(a)[0].content).toBe('会话A')
    expect(historyMessages(b)[0].content).toBe('会话B')
  })
})

describe('URL 规整', () => {
  it('自动补 /v1', () => {
    expect(normalizeBase('https://x.com')).toBe('https://x.com/v1')
    expect(normalizeBase('https://x.com/')).toBe('https://x.com/v1')
    expect(normalizeBase('https://x.com/v1')).toBe('https://x.com/v1')
    expect(normalizeBase('https://x.com/v1/')).toBe('https://x.com/v1')
  })
  it('端点拼接', () => {
    expect(endpointFor('https://x.com', 'chat')).toBe('https://x.com/v1/chat/completions')
    expect(endpointFor('https://x.com/v1', 'responses')).toBe('https://x.com/v1/responses')
    expect(endpointFor('https://x.com/v1/chat/completions', 'chat')).toBe('https://x.com/v1/chat/completions')
    expect(endpointFor('https://x.com/custom/responses', 'responses')).toBe('https://x.com/custom/responses')
  })
})

function makeProvider(overrides: Partial<Provider> = {}): Provider {
  return {
    id: 'p1',
    name: '测试中转站',
    baseUrl: 'https://relay.example.com/v1',
    apiKey: 'sk-secret-key-should-never-leak',
    format: 'auto',
    models: ['gpt-test'],
    createdAt: 0,
    ...overrides
  }
}

describe('请求预览 (buildPreview) 与实际发送构造一致', () => {
  it('预览不包含 apiKey，URL 与 body 和实发构造函数完全一致 (chat)', () => {
    const conv = makeConv({ temperature: 0.4 })
    const prov = makeProvider({ format: 'chat' })
    const prev = buildPreview(conv, prov, 'chat')
    expect(prev.url).toBe(endpointFor(prov.baseUrl, 'chat'))
    expect(prev.format).toBe('chat')
    expect(prev.autoFallback).toBe(false)
    expect(prev.providerName).toBe(prov.name)
    expect(prev.body).toEqual(buildChatBody(conv.model!, historyMessages(conv), conv))
    expect(JSON.stringify(prev)).not.toContain('sk-secret-key')
    expect(JSON.stringify(prev)).not.toContain('apiKey')
  })

  it('auto 格式默认预览 chat 且标记可回退；显式 responses 时 System 只进 instructions', () => {
    const conv = makeConv({ systemPrompt: '只说一句你好' })
    const prov = makeProvider({ format: 'auto' })
    const autoPrev = buildPreview(conv, prov)
    expect(autoPrev.format).toBe('chat')
    expect(autoPrev.autoFallback).toBe(true)
    expect(autoPrev.url).toBe('https://relay.example.com/v1/chat/completions')

    const respPrev = buildPreview(conv, prov, 'responses')
    expect(respPrev.format).toBe('responses')
    expect(respPrev.url).toBe('https://relay.example.com/v1/responses')
    expect(respPrev.body).toEqual(buildResponsesBody(conv.model!, historyMessages(conv), conv))
    expect(respPrev.body.instructions).toBe('只说一句你好')
    expect((respPrev.body.input as Array<{ role: string }>).every((m) => m.role !== 'system')).toBe(true)

    const noSys = buildPreview(makeConv({ systemPrompt: '  ' }), makeProvider({ format: 'responses' }))
    expect('instructions' in noSys.body).toBe(false)
  })
})
