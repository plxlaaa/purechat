import { AlertTriangle, Play, SquarePen } from 'lucide-react'
import { useApp } from '@/state/store'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle
} from '@/components/ui/dialog'

function details(name: string, raw: string): { path?: string; command?: string; content?: string } {
  try {
    const a = JSON.parse(raw || '{}')
    return { path: a.path, command: a.command, content: a.content }
  } catch {
    return { content: raw }
  }
}

export function AgentApprovalDialog(): React.ReactElement {
  const approval = useApp((s) => s.agentApproval)
  const respond = useApp((s) => s.respondAgentApproval)
  if (!approval) return <></>
  const isCommand = approval.step.name === 'run_command'
  const d = details(approval.step.name, approval.step.arguments)
  return (
    <Dialog open onOpenChange={(open) => { if (!open) void respond(false) }}>
      <DialogContent className="max-w-[600px]" hideClose>
        <DialogTitle className="flex items-center gap-2">
          {isCommand ? <Play size={18} /> : <SquarePen size={18} />}
          允许 Agent {isCommand ? '运行命令' : '写入文件'}？
        </DialogTitle>
        <DialogDescription>
          仅批准这一次调用。Agent 由你配置的中转模型驱动，请在执行前核对路径或完整命令。
        </DialogDescription>
        <div className="rounded-xl border border-line bg-surface-2 p-3.5">
          {d.path && <div className="mb-2 break-all font-mono text-[12px] font-semibold text-ink">{d.path}</div>}
          <pre className="max-h-[300px] overflow-auto whitespace-pre-wrap break-words font-mono text-[12px] leading-5 text-ink-2">
            {d.command ?? d.content ?? approval.step.arguments}
          </pre>
        </div>
        <div className="flex items-start gap-2 text-[11.5px] leading-5 text-ink-3">
          <AlertTriangle size={14} className="mt-0.5 shrink-0 text-warn" />
          <span>{isCommand ? '命令在本机工作目录运行，可访问当前用户有权访问的资源。拒绝后模型会收到拒绝结果。' : '写入会完整覆盖同名文件；建议先确认已有内容或做好备份。'}</span>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => void respond(false)}>拒绝</Button>
          <Button onClick={() => void respond(true)}>允许本次</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
