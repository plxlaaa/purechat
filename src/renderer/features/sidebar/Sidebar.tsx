import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ChevronRight, FileJson, FileText, MoreHorizontal, Pencil, Plus,
  Search, Server, Settings, ShieldCheck, Trash2, X
} from 'lucide-react'
import { toast } from 'sonner'
import { useApp } from '@/state/store'
import { cn, relativeTime } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
  const providers = useApp((s) => s.providers)
  const appInfo = useApp((s) => s.appInfo)
  const newConversation = useApp((s) => s.newConversation)
  const openConversation = useApp((s) => s.openConversation)
  const deleteConversation = useApp((s) => s.deleteConversation)
  const setSettingsOpen = useApp((s) => s.setSettingsOpen)
  const saveSettings = useApp((s) => s.saveSettings)

  const [query, setQuery] = useState('')
  const [renameId, setRenameId] = useState<string | null>(null)
  const [renameText, setRenameText] = useState('')
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const handler = (): void => {
      searchRef.current?.focus()
      searchRef.current?.select()
    }
    window.addEventListener('purechat:focus-search', handler)
    return () => window.removeEventListener('purechat:focus-search', handler)
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return metas
    return metas.filter((m) =>
      m.title.toLowerCase().includes(q) ||
      m.preview.toLowerCase().includes(q) ||
      (m.model ?? '').toLowerCase().includes(q)
    )
  }, [metas, query])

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
    <aside aria-label="会话导航" className="flex w-[256px] shrink-0 flex-col border-r border-line bg-sidebar">
      <div className="drag flex h-11 shrink-0 items-center gap-2 border-b border-line px-4">
        <Logo size={24} />
        <span className="text-[14px] font-semibold tracking-tight text-ink">PureChat</span>
        <span className="ml-auto inline-flex items-center gap-1 rounded-md bg-accent-soft px-1.5 py-0.5 text-[10.5px] font-medium text-accent-2">
          <ShieldCheck size={10} /> 纯净
        </span>
      </div>

      <div className="space-y-2.5 p-3 pb-2">
        <Button variant="default" className="w-full justify-between px-3" onClick={() => void newConversation()}>
          <span className="flex items-center gap-2">
            <Plus size={15} /> 新会话
          </span>
          <kbd className="rounded border border-accent-ink/20 bg-accent-ink/10 px-1.5 py-0.5 text-[10px] font-normal text-accent-ink">Ctrl N</kbd>
        </Button>
        <div className="relative">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-3" />
          <Input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索会话…"
            aria-label="搜索会话"
            className="h-8 bg-surface pl-8 pr-12 text-xs"
          />
          {query ? (
            <button
              type="button"
              aria-label="清空搜索"
              onClick={() => { setQuery(''); searchRef.current?.focus() }}
              className="absolute right-1 top-1/2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-ink-3 hover:bg-surface-2 hover:text-ink"
            >
              <X size={12} />
            </button>
          ) : (
            <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-ink-3">Ctrl K</kbd>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between px-4 pb-1.5 pt-2 text-[11px] font-medium text-ink-3">
        <span>最近会话</span>
        <span className="font-mono tabular-nums">{filtered.length}</span>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-3">
        {metas.length === 0 && (
          <p className="px-3 py-8 text-center text-xs leading-5 text-ink-3">
            还没有会话<br />点击上方「新会话」开始
          </p>
        )}
        {metas.length > 0 && filtered.length === 0 && (
          <div className="px-3 py-6 text-center text-xs text-ink-3">
            <p>没有匹配「{query.trim()}」的会话</p>
            <Button variant="ghost" size="sm" className="mt-2" onClick={() => setQuery('')}>清除搜索</Button>
          </div>
        )}
        {filtered.map((m) => {
          const active = conv?.id === m.id
          return (
            <div
              key={m.id}
              role="button"
              tabIndex={0}
              aria-current={active ? 'page' : undefined}
              onClick={() => void openConversation(m.id)}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  void openConversation(m.id)
                }
              }}
              className={cn(
                'group relative mb-1 flex cursor-pointer items-start gap-1 rounded-lg px-2.5 py-2 transition-colors duration-150',
                active
                  ? 'bg-surface shadow-sm ring-1 ring-line before:absolute before:bottom-2.5 before:left-0 before:top-2.5 before:w-[2.5px] before:rounded-r before:bg-accent'
                  : 'hover:bg-surface-2'
              )}
            >
              <div className="min-w-0 flex-1">
                <div className={cn('truncate text-[13px] font-medium', active ? 'text-ink' : 'text-ink-2')}>
                  {m.title}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[11px] text-ink-3">
                  <span>{relativeTime(m.updatedAt)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{m.messageCount > 0 ? `${m.messageCount} 条` : '未开始'}</span>
                  {m.systemPrompt.trim() && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-accent-2">System</span>
                    </>
                  )}
                </div>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className={cn(
                      'mt-0.5 flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-ink-3 transition-opacity hover:bg-surface-3 hover:text-ink focus-visible:opacity-100 group-focus-within:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100',
                      active ? 'opacity-100' : 'opacity-0'
                    )}
                    onClick={(e) => e.stopPropagation()}
                    aria-label={`会话操作：${m.title}`}
                    title="重命名 / 导出 / 删除"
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
          )
        })}
      </div>

      <div className="shrink-0 px-2.5 pb-2.5">
        <button
          type="button"
          onClick={() => setSettingsOpen(true, 'providers')}
          className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg border border-line bg-surface px-2.5 py-2 text-left transition-colors hover:bg-surface-2"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-accent-soft text-accent-2">
            <Server size={14} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[12.5px] font-medium text-ink">中转站</span>
            <span className="block text-[11px] text-ink-3">
              {providers.length > 0 ? `${providers.length} 个已配置` : '尚未配置'}
            </span>
          </span>
          <ChevronRight size={14} className="shrink-0 text-ink-3" />
        </button>
      </div>

      <div className="flex h-12 shrink-0 items-center gap-2 border-t border-line px-3">
        <ThemeToggle dark={dark} onChange={(d) => void saveSettings({ theme: d ? 'dark' : 'light' })} />
        <span className="text-xs text-ink-2">{dark ? '深色' : '浅色'}</span>
        <div className="flex-1" />
        <span className="font-mono text-[11px] text-ink-3">v{appInfo.version}</span>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          title="设置 (Ctrl+,)"
          aria-label="打开设置"
          onClick={() => setSettingsOpen(true)}
        >
          <Settings size={16} />
        </Button>
      </div>

      <Dialog open={renameId !== null} onOpenChange={(o) => { if (!o) setRenameId(null) }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>重命名会话</DialogTitle>
            <Label htmlFor="rename-conv-input" className="sr-only">会话名称</Label>
          </DialogHeader>
          <Input
            id="rename-conv-input"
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
