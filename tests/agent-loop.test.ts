import { afterEach, describe, expect, it, vi } from 'vitest'
import { promises as fs } from 'fs'
import os from 'os'
import path from 'path'
import type { AgentStep, Conversation, Provider } from '../src/shared/types'

const sendChatMock = vi.hoisted(() => vi.fn())
vi.mock('../src/main/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/main/api/client')>()),
  sendChat: sendChatMock
}))
import { runAgent } from '../src/main/agent/loop'

const dirs: string[] = []
afterEach(async () => {
  sendChatMock.mockReset()
  await Promise.all(dirs.splice(0).map((d) => fs.rm(d, { recursive: true, force: true })))
})

describe('Agent 多轮循环与审批', () => {
  it('拒绝写入后把拒绝结果交还模型，不触碰文件', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'purechat-loop-'))
    dirs.push(root)
    const conversation: Conversation = {
      id: 'c1', title: '审批', providerId: 'p1', model: 'gpt-test', mode: 'agent', systemPrompt: '',
      temperature: null, maxTokens: null, topP: null, messages: [], createdAt: 0, updatedAt: 0
    }
    const provider: Provider = { id: 'p1', name: 'mock', baseUrl: 'https://mock', apiKey: '', format: 'chat', models: [], createdAt: 0 }
    sendChatMock
      .mockImplementationOnce(async (_p, _m, _h, _c, _s, handlers) => {
        handlers.onToolCall({ id: 'call_write', name: 'write_file', arguments: JSON.stringify({ path: 'blocked.txt', content: 'should not exist' }) })
        handlers.onDone()
      })
      .mockImplementationOnce(async (_p, _m, history: import('../src/main/api/client').HistoryMessage[], _c, _s, handlers) => {
        const tool = history.find((m) => m.role === 'tool')
        expect(tool?.content).toContain('用户拒绝')
        handlers.onDelta('已尊重拒绝，没有写入文件。')
        handlers.onDone()
      })
    const steps: AgentStep[] = []
    const done = vi.fn()
    const deltas: string[] = []
    await runAgent({
      provider, model: 'gpt-test', conversation,
      history: [{ role: 'user', content: '写入 blocked.txt' }], workspace: root,
      signal: new AbortController().signal,
      handlers: {
        onRequest: vi.fn(), onDelta: (t) => deltas.push(t), onReasoning: vi.fn(),
        onDone: done, onError: (m) => { throw new Error(m) }, onAborted: vi.fn()
      },
      onStep: (step) => { steps.push(step) },
      requestApproval: vi.fn().mockResolvedValue(false)
    })
    expect(sendChatMock).toHaveBeenCalledTimes(2)
    expect(steps.at(-1)?.status).toBe('rejected')
    expect(deltas.join('')).toContain('没有写入')
    expect(done).toHaveBeenCalledOnce()
    await expect(fs.stat(path.join(root, 'blocked.txt'))).rejects.toThrow()
  })
})
