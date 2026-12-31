import { useState } from 'react'
import {
  Check, ChevronDown, ChevronRight, FileSearch, FileText, Folder,
  Loader2, Play, SquarePen, X
} from 'lucide-react'
import type { AgentStep } from '@shared/types'
import { cn } from '@/lib/utils'

const NAMES: Record<string, string> = {
  list_dir: '浏览目录', read_file: '读取文件', search_files: '搜索内容',
  write_file: '写入文件', run_command: '运行命令'
}

function iconFor(name: string): React.ReactElement {
  if (name === 'list_dir') return <Folder />
  if (name === 'read_file') return <FileText />
  if (name === 'search_files') return <FileSearch />
  if (name === 'write_file') return <SquarePen />
  return <Play />
}

function argPreview(step: AgentStep): string {
  try {
    const args = JSON.parse(step.arguments || '{}') as Record<string, unknown>
    if (step.name === 'run_command') return String(args.command ?? step.arguments)
    if (step.name === 'write_file') return `${String(args.path ?? '')}\n\n${String(args.content ?? '')}`
    return Object.entries(args).map(([k, v]) => `${k}: ${String(v)}`).join(' · ') || step.arguments
  } catch {
    return step.arguments
  }
}

function ToolStep({ step }: { step: AgentStep }): React.ReactElement {
  const [open, setOpen] = useState(false)
  const busy = step.status === 'running' || step.status === 'awaiting_approval'
  const status = step.status === 'running' ? '执行中' : step.status === 'awaiting_approval' ? '等待批准'
    : step.status === 'done' ? '完成' : step.status === 'rejected' ? '已拒绝' : '失败'
  const preview = argPreview(step)
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface">
      <button
        type="button"
        className="flex min-h-9 w-full items-center gap-2 px-3 py-2 text-left transition-colors hover:bg-surface-2"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        <span className="flex h-5 w-5 shrink-0 items-center justify-center text-ink-3 [&_svg]:size-3.5">{iconFor(step.name)}</span>
        <span className="text-[12px] font-medium text-ink">{NAMES[step.name] ?? step.name}</span>
        <span className={cn('flex items-center gap-1 text-[11px]', step.status === 'error' ? 'text-danger' : 'text-ink-3')}>
          {busy ? <Loader2 size={12} className="animate-spin" /> : step.status === 'done' ? <Check size={12} /> : <X size={12} />}
          {status}
        </span>
        <span className="min-w-0 flex-1 truncate text-right font-mono text-[10.5px] text-ink-3">{preview.split('\n')[0]}</span>
        {open ? <ChevronDown size={13} className="shrink-0 text-ink-3" /> : <ChevronRight size={13} className="shrink-0 text-ink-3" />}
      </button>
      {open && (
        <div className="border-t border-line bg-surface-2/50 p-3">
          <div className="text-[10.5px] font-medium uppercase tracking-wide text-ink-3">调用参数</div>
          <pre className="mt-1.5 max-h-52 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px] leading-5 text-ink-2">{preview}</pre>
          {step.output && (
            <>
              <div className="mt-3 text-[10.5px] font-medium uppercase tracking-wide text-ink-3">执行结果</div>
              <pre className="mt-1.5 max-h-64 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px] leading-5 text-ink-2">{step.output}</pre>
            </>
          )}
        </div>
      )}
    </div>
  )
}

export function AgentActivity({ steps }: { steps: AgentStep[] }): React.ReactElement | null {
  if (!steps.length) return null
  return (
    <div className="mt-2 space-y-1.5" aria-label="Agent 工具执行记录">
      {steps.map((step) => <ToolStep key={step.id} step={step} />)}
    </div>
  )
}
