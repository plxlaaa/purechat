import { afterEach, describe, expect, it } from 'vitest'
import { promises as fs } from 'fs'
import os from 'os'
import path from 'path'
import {
  buildChatBody, buildPreview, buildResponsesBody, historyMessages, requestHistory,
  type HistoryMessage
} from '../src/main/api/client'
import { executeAgentTool, resolveWorkspacePath } from '../src/main/agent/tools'
import { DEFAULT_SETTINGS, type Conversation, type Provider } from '../src/shared/types'

const tempDirs: string[] = []
afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((d) => fs.rm(d, { recursive: true, force: true })))
})

function conv(mode: 'agent' | 'chat' = 'agent'): Conversation {
  return {
    id: 'c1', title: 'Agent 测试', providerId: 'p1', model: 'gpt-test', mode,
    workspace: '', systemPrompt: '项目使用 TypeScript', temperature: null, maxTokens: null, topP: null,
    messages: [{ id: 'u1', role: 'user', content: '查看项目', createdAt: 1 }], createdAt: 0, updatedAt: 0
  }
}
const provider: Provider = {
  id: 'p1', name: '测试', baseUrl: 'https://example.com/v1', apiKey: 'secret', format: 'chat', models: ['gpt-test'], createdAt: 0
}

describe('开放 harness 请求构造', () => {
  it('新设置默认 Agent，旧会话缺省 mode 时仍保持纯净', () => {
    expect(DEFAULT_SETTINGS.defaultMode).toBe('agent')
    const old = conv('agent')
    delete old.mode
    expect(requestHistory(old, '/tmp/work')).toEqual(historyMessages(old))
    expect(buildPreview(old, provider, 'chat').body.tools).toBeUndefined()
  })

  it('Agent System 包含公开 harness、工作目录与用户追加指令', () => {
    const h = requestHistory(conv(), 'C:\\work')
    expect(h[0].role).toBe('system')
    expect(h[0].content).toContain('PureChat Agent')
    expect(h[0].content).toContain('C:\\work')
    expect(h[0].content).toContain('项目使用 TypeScript')
    expect(h[1]).toEqual({ role: 'user', content: '查看项目' })
  })

  it('Chat 与 Responses 预览都带 5 个工具，纯净模式不带', () => {
    for (const format of ['chat', 'responses'] as const) {
      const preview = buildPreview(conv(), provider, format, '/tmp/work')
      expect(preview.mode).toBe('agent')
      expect(preview.toolCount).toBe(5)
      expect(preview.body.tools).toHaveLength(5)
      expect(preview.body.tool_choice).toBe('auto')
      expect(JSON.stringify(preview)).not.toContain('secret')
      const pure = buildPreview(conv('chat'), provider, format)
      expect(pure.body.tools).toBeUndefined()
    }
  })

  it('内部工具 transcript 分别转换成两种 API 的原生格式', () => {
    const history: HistoryMessage[] = [
      { role: 'user', content: '读文件' },
      { role: 'assistant', content: '', toolCalls: [{ id: 'call_1', name: 'read_file', arguments: '{"path":"a.txt"}' }] },
      { role: 'tool', toolCallId: 'call_1', content: '文件内容' }
    ]
    const c = conv()
    const chat = buildChatBody('gpt-test', history, c)
    expect(chat.messages).toEqual([
      { role: 'user', content: '读文件' },
      { role: 'assistant', content: null, tool_calls: [{ id: 'call_1', type: 'function', function: { name: 'read_file', arguments: '{"path":"a.txt"}' } }] },
      { role: 'tool', tool_call_id: 'call_1', content: '文件内容' }
    ])
    const responses = buildResponsesBody('gpt-test', history, c)
    expect(responses.input).toEqual([
      { role: 'user', content: '读文件' },
      { type: 'function_call', call_id: 'call_1', name: 'read_file', arguments: '{"path":"a.txt"}' },
      { type: 'function_call_output', call_id: 'call_1', output: '文件内容' }
    ])
  })
})

describe('本机 Agent 工具边界', () => {
  it('阻止相对路径逃逸，读写限制在工作目录', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'purechat-agent-'))
    tempDirs.push(root)
    await expect(resolveWorkspacePath(root, '../outside.txt')).rejects.toThrow('工作目录')
    await executeAgentTool({ id: 'w1', name: 'write_file', arguments: JSON.stringify({ path: 'notes/a.txt', content: 'hello agent' }) }, root, new AbortController().signal)
    expect(await fs.readFile(path.join(root, 'notes', 'a.txt'), 'utf8')).toBe('hello agent')
    const result = await executeAgentTool({ id: 'r1', name: 'read_file', arguments: JSON.stringify({ path: 'notes/a.txt' }) }, root, new AbortController().signal)
    expect(result.output).toContain('hello agent')
  })

  it('run_command 在工作目录启动真实进程并返回输出', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'purechat-agent-'))
    tempDirs.push(root)
    const command = process.platform === 'win32' ? "Write-Output 'command-ok'" : "printf 'command-ok'"
    const result = await executeAgentTool({ id: 'cmd1', name: 'run_command', arguments: JSON.stringify({ command, timeout_seconds: 10 }) }, root, new AbortController().signal)
    expect(result.output).toContain('退出码：0')
    expect(result.output).toContain('command-ok')
  })

  it('拒绝非法工具参数，不会隐式执行', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'purechat-agent-'))
    tempDirs.push(root)
    await expect(executeAgentTool({ id: 'x', name: 'write_file', arguments: 'not-json' }, root, new AbortController().signal)).rejects.toThrow('JSON')
  })
})
