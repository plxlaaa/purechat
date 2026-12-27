import { useState } from 'react'
import { FileJson, FileText, MoreHorizontal, Pencil, Plus, Settings, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { useApp } from '@/state/store'
import { cn, relativeTime } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Logo } from '@/components/Logo'
import { ThemeToggle } from '@/components/lucian/ThemeToggle'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle
} from '@/components/ui/alert-dialog'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle
} from '@/components/ui/dialog'

export function Sidebar({ dark }: { dark: boolean }): React.ReactElement {
  const metas = useApp((s) => s.metas)
  const conv = useApp((s) => s.conv)
  const appInfo = useApp((s) => s.appInfo)
  const newConversation = useApp((s) => s.newConversation)
  const openConversation = useApp((s) => s.openConversation)
  const deleteConversation = useApp((s) => s.deleteConversation)
  const setSettingsOpen = useApp((s) => s.setSettingsOpen)
  const saveSettings = useApp((s) => s.saveSettings)

  const [renameId, setRenameId] = useState<string | null>(null)
  const [renameText, setRenameText] = useState('')
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const exportConv = async (id: string, format: 'md' | 'json') => {
    const r = await window.api.exportConversation(id, format)
    if (r.ok) toast.success(`已导出到 ${r.filePath}`)
    else if (!r.canceled) toast.error(r.message ?? '导出失败')
  }

  const doRename = async () => {
    const t = renameText.trim()
    if (!t || !renameId) return
    const c = await window.api.getConversation(renameId)
    if (c) {
      c.title = t
      const saved = await window.api.updateConversation(c)
      if (useApp.getState().conv?.id === renameId) useApp.setState({ conv: saved })
    }
    await useApp.getState().refreshMetas()
    setRenameId(null)
  }

  return (
    <aside className="flex w-[280px] shrink-0 flex-col border-r border-line bg-surface">
      <div className="drag flex h-11 shrink-0 items-center gap-2 px-4">
        <Logo size={22} />
        <span className="text-[14px] font-bold tracking-tight text-ink">PureChat</span>
        <span className="rounded-md bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold text-accent">纯净版</span>
      </div>

      <div className="px-3 pt-2">
        <Button variant="gradient" className="w-full" onClick={() => void newConversation()}>
          <Plus /> 新会话
        </Button>
      </div>

      <div className="mt-3 flex-1 overflow-y-auto px-2 pb-2">
        {metas.length === 0 && (
          <p className="px-3 py-8 text-center text-xs text-ink-3">还没有会话<br />点击上方按钮开始</p>
        )}
        {metas.map((m) => (
          <div
            key={m.id}
            role="button"
            tabIndex={0}
            onClick={() => void openConversation(m.id)}
            onKeyDown={(e) => { if (e.key === 'Enter') void openConversation(m.id) }}
            className={cn(
              'group mb-0.5 flex cursor-pointer items-start gap-1.5 rounded-xl px-3 py-2.5 transition-colors',
              conv?.id === m.id ? 'bg-accent-soft' : 'hover:bg-surface-2'
            )}
          >
            <div className="min-w-0 flex-1">
              <div className={cn('truncate text-[13px] font-medium', conv?.id === m.id ? 'text-ink' : 'text-ink-2')}>
                {m.title}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ink-3">
                <span>{relativeTime(m.updatedAt)}</span>
                <span>·</span>
                <span>{m.messageCount} 条</span>
                {m.systemPrompt.trim() && <span className="text-mint">· System</span>}
              </div>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="mt-0.5 shrink-0 cursor-pointer rounded-md p-1 text-ink-3 opacity-0 transition-opacity hover:bg-surface-3 group-hover:opacity-100 data-[state=open]:opacity-100"
                  onClick={(e) => e.stopPropagation()}
                  aria-label="会话操作"
                >
                  <MoreHorizontal size={15} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => { setRenameId(m.id); setRenameText(m.title) }}>
                  <Pencil /> 重命名
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => void exportConv(m.id, 'md')}>
                  <FileText /> 导出 Markdown
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => void exportConv(m.id, 'json')}>
                  <FileJson /> 导出 JSON
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem danger onClick={() => setDeleteId(m.id)}>
                  <Trash2 /> 删除
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ))}
      </div>

      <div className="flex shrink-0 items-center gap-2 border-t border-line px-3 py-3">
        <ThemeToggle dark={dark} onChange={(d) => void saveSettings({ theme: d ? 'dark' : 'light' })} />
        <div className="flex-1" />
        <span className="text-[10.5px] text-ink-3">v{appInfo.version}</span>
        <Button variant="ghost" size="icon" title="设置" aria-label="设置" onClick={() => setSettingsOpen(true)}>
          <Settings size={17} />
        </Button>
      </div>

      <Dialog open={renameId !== null} onOpenChange={(o) => { if (!o) setRenameId(null) }}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>重命名会话</DialogTitle></DialogHeader>
          <Input
            value={renameText}
            onChange={(e) => setRenameText(e.target.value)}
            autoFocus
            onKeyDown={(e) => { if (e.key === 'Enter') void doRename() }}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameId(null)}>取消</Button>
            <Button onClick={() => void doRename()} disabled={!renameText.trim()}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteId !== null} onOpenChange={(o) => { if (!o) setDeleteId(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除会话？</AlertDialogTitle>
            <AlertDialogDescription>
              该会话的全部消息将被永久删除，无法恢复。建议先导出备份。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (deleteId) void deleteConversation(deleteId); setDeleteId(null) }}>
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </aside>
  )
}
