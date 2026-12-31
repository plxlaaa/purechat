import { spawn } from 'child_process'
import { promises as fs } from 'fs'
import path from 'path'
import type { AgentStep, AgentToolCall } from '../../shared/types'

export const MAX_AGENT_ROUNDS = 12
const MAX_TOOL_OUTPUT = 12000
const SKIP_DIRS = new Set(['.git', 'node_modules', 'dist', 'release', 'out', '.next', '.venv', '__pycache__'])

export const AGENT_SYSTEM_PROMPT = `你是 PureChat Agent，运行在用户本机的开放式 AI harness 中。
你的目标是通过工具完成实际任务，而不只是给出操作建议。

工作原则：
- 优先使用工具查看真实文件与结果，不要假装已经读取、修改或运行。
- 所有相对路径均相对于下方给出的工作目录。不要尝试读写工作目录之外的文件。
- list_dir、read_file、search_files 是只读工具，可直接使用。
- write_file 会覆盖目标文件，run_command 会在工作目录执行本机命令；两者都需要用户逐次批准。
- 如果用户拒绝工具操作，尊重拒绝，说明因此无法完成的部分，不要反复请求同一操作。
- 修改代码前先理解相关文件；修改后尽可能用合适的命令进行验证。
- 命令输出或工具结果被截断时，缩小范围继续调查。
- 除非任务本身要求，不要做大范围清理、删除、联网安装或修改系统配置。
- 最后用中文简洁总结完成的工作、关键文件和验证结果；如未完成，明确说明阻塞原因。`

export interface AgentToolDefinition {
  name: string
  description: string
  parameters: Record<string, unknown>
}

export const AGENT_TOOL_DEFINITIONS: AgentToolDefinition[] = [
  {
    name: 'list_dir',
    description: '列出工作目录内某个目录的文件和子目录，了解项目结构。',
    parameters: {
      type: 'object',
      properties: { path: { type: 'string', description: '相对工作目录的路径，默认 .' } },
      additionalProperties: false
    }
  },
  {
    name: 'read_file',
    description: '读取工作目录内的 UTF-8 文本文件，可按起始行和行数缩小范围。',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string' },
        start_line: { type: 'integer', minimum: 1, default: 1 },
        max_lines: { type: 'integer', minimum: 1, maximum: 500, default: 240 }
      },
      required: ['path'],
      additionalProperties: false
    }
  },
  {
    name: 'search_files',
    description: '在工作目录内搜索文件名或 UTF-8 文本内容，跳过依赖、构建和版本控制目录。',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: '区分大小写之外的普通文本，不是正则表达式' },
        path: { type: 'string', description: '搜索起点，默认工作目录' },
        max_results: { type: 'integer', minimum: 1, maximum: 100, default: 40 }
      },
      required: ['query'],
      additionalProperties: false
    }
  },
  {
    name: 'write_file',
    description: '在工作目录内创建或完整覆盖 UTF-8 文本文件。需要用户批准。',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string' },
        content: { type: 'string', description: '写入文件的完整内容' }
      },
      required: ['path', 'content'],
      additionalProperties: false
    }
  },
  {
    name: 'run_command',
    description: '在工作目录执行一条本机终端命令（Windows 使用 PowerShell）。需要用户批准。',
    parameters: {
      type: 'object',
      properties: {
        command: { type: 'string', description: '完整命令' },
        timeout_seconds: { type: 'integer', minimum: 1, maximum: 120, default: 60 }
      },
      required: ['command'],
      additionalProperties: false
    }
  }
]

export function requiresApproval(name: string): boolean {
  return name === 'write_file' || name === 'run_command'
}

export function harnessMode(conv: { mode?: string }): 'agent' | 'chat' {
  return conv.mode === 'agent' ? 'agent' : 'chat'
}

export function agentInstructions(userPrompt: string, workspace: string): string {
  const custom = userPrompt.trim()
  return `${AGENT_SYSTEM_PROMPT}\n\n当前工作目录：${workspace}\n所有工具都只能访问这个目录。${custom ? `\n\n用户为此会话追加的指令：\n${custom}` : ''}`
}

function clip(text: string, max = MAX_TOOL_OUTPUT): string {
  if (text.length <= max) return text
  return `${text.slice(0, max)}\n… 输出已截断（原始 ${text.length} 字符）`
}

function inside(root: string, target: string): boolean {
  const rel = path.relative(root, target)
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))
}

/** Lexical and realpath containment checks, including existing symlink targets. */
export async function resolveWorkspacePath(
  workspace: string,
  input = '.',
  createParent = false
): Promise<string> {
  if (typeof input !== 'string' || input.includes('\0')) throw new Error('非法路径')
  await fs.mkdir(workspace, { recursive: true })
  const root = await fs.realpath(workspace)
  const candidate = path.resolve(root, input.trim() || '.')
  if (!inside(root, candidate)) throw new Error('路径超出当前工作目录')

  let existing = candidate
  for (;;) {
    try {
      const real = await fs.realpath(existing)
      if (!inside(root, real)) throw new Error('路径通过符号链接指向工作目录之外')
      break
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
      const parent = path.dirname(existing)
      if (parent === existing) throw e
      existing = parent
    }
  }

  if (createParent) {
    await fs.mkdir(path.dirname(candidate), { recursive: true })
    const parentReal = await fs.realpath(path.dirname(candidate))
    if (!inside(root, parentReal)) throw new Error('目标目录超出当前工作目录')
  }
  return candidate
}

function parseArgs(call: AgentToolCall): Record<string, unknown> {
  try {
    const value = JSON.parse(call.arguments || '{}')
    if (!value || Array.isArray(value) || typeof value !== 'object') throw new Error('参数必须是 JSON 对象')
    return value as Record<string, unknown>
  } catch (e) {
    throw new Error(`工具参数不是有效 JSON：${(e as Error).message}`)
  }
}

async function listDir(workspace: string, args: Record<string, unknown>): Promise<string> {
  const target = await resolveWorkspacePath(workspace, typeof args.path === 'string' ? args.path : '.')
  const entries = await fs.readdir(target, { withFileTypes: true })
  entries.sort((a, b) => Number(b.isDirectory()) - Number(a.isDirectory()) || a.name.localeCompare(b.name))
  const rows = entries.slice(0, 200).map((e) => `${e.isDirectory() ? 'dir ' : 'file'} ${e.name}`)
  return clip(`目录：${target}\n${rows.join('\n') || '（空目录）'}${entries.length > 200 ? `\n… 另有 ${entries.length - 200} 项` : ''}`)
}

async function readFile(workspace: string, args: Record<string, unknown>): Promise<string> {
  const target = await resolveWorkspacePath(workspace, String(args.path ?? ''))
  const stat = await fs.stat(target)
  if (!stat.isFile()) throw new Error('目标不是文件')
  if (stat.size > 2 * 1024 * 1024) throw new Error('文件超过 2 MB，请用命令或其他方式分段读取')
  const text = await fs.readFile(target, 'utf8')
  if (text.includes('\0')) throw new Error('疑似二进制文件，未按文本读取')
  const start = Math.max(1, Math.floor(Number(args.start_line ?? 1)) || 1)
  const maxLines = Math.min(500, Math.max(1, Math.floor(Number(args.max_lines ?? 240)) || 240))
  const lines = text.split(/\r?\n/)
  const selected = lines.slice(start - 1, start - 1 + maxLines)
  const numbered = selected.map((line, i) => `${String(start + i).padStart(5)} | ${line}`).join('\n')
  return clip(`文件：${target}\n行数：${lines.length}\n${numbered}${start - 1 + maxLines < lines.length ? '\n… 尚有更多行' : ''}`)
}

async function searchFiles(workspace: string, args: Record<string, unknown>, signal: AbortSignal): Promise<string> {
  const query = String(args.query ?? '').trim()
  if (!query) throw new Error('query 不能为空')
  const root = await resolveWorkspacePath(workspace, typeof args.path === 'string' ? args.path : '.')
  const max = Math.min(100, Math.max(1, Math.floor(Number(args.max_results ?? 40)) || 40))
  const q = query.toLowerCase()
  const results: string[] = []
  let visited = 0

  async function walk(dir: string, depth: number): Promise<void> {
    if (signal.aborted || results.length >= max || depth > 12 || visited > 3000) return
    const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => [])
    for (const entry of entries) {
      if (signal.aborted || results.length >= max || visited++ > 3000) return
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) await walk(full, depth + 1)
        continue
      }
      if (!entry.isFile()) continue
      const rel = path.relative(root, full)
      if (entry.name.toLowerCase().includes(q)) results.push(`文件 ${rel}`)
      try {
        const stat = await fs.stat(full)
        if (stat.size > 1024 * 1024) continue
        const text = await fs.readFile(full, 'utf8')
        if (text.includes('\0')) continue
        const lines = text.split(/\r?\n/)
        for (let i = 0; i < lines.length; i++) {
          if (lines[i].toLowerCase().includes(q)) {
            results.push(`${rel}:${i + 1}: ${lines[i].trim().slice(0, 240)}`)
            if (results.length >= max) break
          }
        }
      } catch {
        // Ignore unreadable files and files disappearing during traversal.
      }
    }
  }
  await walk(root, 0)
  return clip(results.length ? results.join('\n') : `未找到：${query}`)
}

async function writeFile(workspace: string, args: Record<string, unknown>): Promise<string> {
  const content = String(args.content ?? '')
  if (content.length > 200000) throw new Error('单次写入内容不能超过 200,000 字符')
  const target = await resolveWorkspacePath(workspace, String(args.path ?? ''), true)
  await fs.writeFile(target, content, 'utf8')
  return `已写入 ${target}（${Buffer.byteLength(content, 'utf8')} 字节）`
}

async function runCommand(
  workspace: string,
  args: Record<string, unknown>,
  signal: AbortSignal
): Promise<string> {
  const command = String(args.command ?? '').trim()
  if (!command) throw new Error('command 不能为空')
  const root = await resolveWorkspacePath(workspace, '.')
  const timeout = Math.min(120, Math.max(1, Math.floor(Number(args.timeout_seconds ?? 60)) || 60)) * 1000
  const executable = process.platform === 'win32' ? 'powershell.exe' : '/bin/bash'
  const commandArgs = process.platform === 'win32'
    ? ['-NoProfile', '-NonInteractive', '-Command', command]
    : ['-lc', command]

  return await new Promise<string>((resolve, reject) => {
    const child = spawn(executable, commandArgs, {
      cwd: root,
      windowsHide: true,
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
      stdio: ['ignore', 'pipe', 'pipe']
    })
    let output = ''
    let settled = false
    const append = (chunk: Buffer): void => {
      if (output.length < 500000) output += chunk.toString('utf8')
    }
    const cleanup = (): void => {
      clearTimeout(timer)
      signal.removeEventListener('abort', onAbort)
    }
    const finish = (fn: () => void): void => {
      if (settled) return
      settled = true
      cleanup()
      fn()
    }
    const kill = (): void => {
      try { child.kill() } catch { /* already exited */ }
    }
    const onAbort = (): void => {
      kill()
      finish(() => reject(new Error('命令已随会话停止')))
    }
    const timer = setTimeout(() => {
      kill()
      finish(() => reject(new Error(`命令超过 ${timeout / 1000} 秒，已终止`)))
    }, timeout)
    signal.addEventListener('abort', onAbort, { once: true })
    child.stdout.on('data', append)
    child.stderr.on('data', append)
    child.on('error', (e) => finish(() => reject(e)))
    child.on('close', (code, closeSignal) => {
      finish(() => resolve(clip(`退出码：${code ?? 'null'}${closeSignal ? ` · 信号 ${closeSignal}` : ''}\n${output || '（无输出）'}`)))
    })
  })
}

export async function executeAgentTool(
  call: AgentToolCall,
  workspace: string,
  signal: AbortSignal
): Promise<{ summary: string; output: string }> {
  const args = parseArgs(call)
  let output: string
  switch (call.name) {
    case 'list_dir': output = await listDir(workspace, args); break
    case 'read_file': output = await readFile(workspace, args); break
    case 'search_files': output = await searchFiles(workspace, args, signal); break
    case 'write_file': output = await writeFile(workspace, args); break
    case 'run_command': output = await runCommand(workspace, args, signal); break
    default: throw new Error(`未知工具：${call.name}`)
  }
  return { summary: call.name === 'write_file' ? `已写入 ${String(args.path ?? '')}` : call.name === 'run_command' ? '命令执行完成' : '工具执行完成', output }
}

export function publicStep(step: AgentStep): AgentStep {
  return {
    ...step,
    arguments: clip(step.arguments, 12000),
    output: step.output ? clip(step.output, 8000) : undefined
  }
}
