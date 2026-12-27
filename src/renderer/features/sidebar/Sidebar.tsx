import { useState } from 'react'
import {
  ChevronsUpDown, Download, FileJson, FileText, Info, MoreHorizontal,
  Moon, PanelLeftClose, Pencil, Pin, PinOff, Search, Server,
  SlidersHorizontal, SquarePen, Sun, Trash2, User
} from 'lucide-react'
import { toast } from 'sonner'
import type { ConversationMeta } from '@shared/types'
import { useApp } from '@/state/store'
import { cn, groupConversations } from '@/lib/utils'
import { Logo } from '@/components/Logo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle
} from '@/components/ui/dialog'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle
} from '@/components/ui/alert-dialog'

interface Props {
  dark: boolean
  onToggleSidebar: () => void
  onOpenSearch: () => void
}

export function Sidebar({ dark, onToggleSidebar, onOpenSearch }: Props): React.ReactElement {
  const metas = useApp((s) => s.metas)
  const conv = useApp((s) => s.conv)
  const activeByConv = useApp((s) => s.activeByConv)
  const updateStatus = useApp((s) => s.updateStatus)
  const openConversation = useApp((s) => s.openConversation)
  const newConversation = useApp((s) => s.newConversation)
  const togglePin = useApp((s) => s.togglePin)
  const renameConversation = useApp((s) => s.renameConversation)
  const deleteConversation = useApp((s) => s.deleteConversation)
  const setSettingsOpen = useApp((s) => s.setSettingsOpen)
  const saveSettings = useApp((s) => s.saveSettings)

  const [renameTarget, setRenameTarget] = useState<ConversationMeta | null>(null)
  const [renameText, setRenameText] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<ConversationMeta | null>(null)

  const groups = groupConversations(metas)

  const submitRename = async (): Promise<void> => {
    if (!renameTarget) return
    const next = renameText.trim()
    if (next && next !== renameTarget.title) {
      await renameConversation(renameTarget.id, next)
    }
    setRenameTarget(null)
  }

  const handleExport = async (m: ConversationMeta, format: 'md' | 'json'): Promise<void> => {
    try {
      const res = await window.api.exportConversation(m.id, format)
      if (res?.ok) toast.success('对话已导出')
      else if (res && !res.canceled) toast.error(res.message || '导出失败')
    } catch (e) {
      toast.error(String((e as Error).message ?? e))
    }
  }

  return (
    <aside aria-label="会话导航" className="flex w-[264px] shrink-0 flex-col border-r border-line bg-sidebar">
      <div className="drag flex h-12 shrink-0 items-center gap-2.5 px-3.5">
        <Logo size={24} />
        <span className="text-[15px] font-semibold text-ink">PureChat</span>
        <button
          type="button"
          aria-label="收起侧边栏"
          title="收起侧边栏 (Ctrl+B)"
          onClick={onToggleSidebar}
          className="no-drag ml-auto flex h-8 w-8 items-center justify-center rounded-lg text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink"
        >
          <PanelLeftClose size={17} strokeWidth={1.8} />
        </button>
      </div>

      <nav className="space-y-0.5 px-2 pb-2 pt-0.5" aria-label="快捷导航">
        <button
          type="button"
          onClick={() => void newConversation()}
          className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[14px] text-ink transition-colors hover:bg-surface-2"
        >
          <SquarePen size={16} strokeWidth={1.8} className="text-ink-2" />
          <span>新聊天</span>
          <kbd className="ml-auto font-mono text-[11px] font-normal text-ink-3">Ctrl+N</kbd>
        </button>
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[14px] text-ink transition-colors hover:bg-surface-2"
        >
          <Search size={16} strokeWidth={1.8} className="text-ink-2" />
          <span>搜索聊天</span>
          <kbd className="ml-auto font-mono text-[11px] font-normal text-ink-3">Ctrl+K</kbd>
        </button>
      </nav>

      <div className="flex-1 overflow-y-auto px-2 pb-4">
        {groups.length === 0 ? (
          <div className="px-3 pb-2 pt-10 text-center">
            <div className="text-[13px] text-ink-3">暂无历史聊天</div>
            <div className="mt-1 text-[12px] text-ink-3/80">开始对话后会自动保存在本机</div>
          </div>
        ) : (
          groups.map((g) => (
            <div key={g.label}>
              <div className="px-2.5 pb-1.5 pt-4 text-[12px] font-medium text-ink-3 first:pt-2">
                {g.label}
              </div>
              <div className="space-y-0.5">
                {g.items.map((m) => {
                  const active = conv?.id === m.id
                  const isGenerating = Boolean(activeByConv[m.id])
                  return (
                    <div
                      key={m.id}
                      className={cn(
                        'group relative flex h-9 items-center rounded-lg pl-1 pr-1 text-[14px] transition-colors',
                        active ? 'bg-surface-3 text-ink' : 'text-ink hover:bg-surface-2'
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => void openConversation(m.id)}
                        title={m.title}
                        className="flex h-full min-w-0 flex-1 items-center gap-1.5 rounded-lg pl-1.5 text-left"
                      >
                        {m.pinned && <Pin size={12} className="shrink-0 text-ink-3" />}
                        <span className="truncate">{m.title}</span>
                        {isGenerating && (
                          <span
                            className="mx-1 h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-mint"
                            title="正在生成回复"
                          />
                        )}
                      </button>

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            aria-label={`会话操作：${m.title}`}
                            className={cn(
                              'ml-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-ink-3 transition-opacity hover:bg-surface-3 hover:text-ink focus:opacity-100 data-[state=open]:opacity-100',
                              active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
                            )}
                          >
                            <MoreHorizontal size={15} />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" sideOffset={4} className="w-48">
                          <DropdownMenuItem onSelect={() => void togglePin(m.id)}>
                            {m.pinned ? <PinOff /> : <Pin />}
                            {m.pinned ? '取消置顶' : '置顶聊天'}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() => {
                              setRenameTarget(m)
                              setRenameText(m.title)
                            }}
                          >
                            <Pencil /> 重命名
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onSelect={() => void handleExport(m, 'md')}>
                            <FileText /> 导出 Markdown
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => void handleExport(m, 'json')}>
                            <FileJson /> 导出 JSON
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem danger onSelect={() => setDeleteTarget(m)}>
                            <Trash2 /> 删除聊天
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  )
                })}
              </div>
            </div>
          ))
        )}
      </div>

      <footer className="flex items-center gap-1 border-t border-line p-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex h-10 min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2 text-left transition-colors hover:bg-surface-2 data-[state=open]:bg-surface-2"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-3 text-ink-2">
                <User size={14} />
              </span>
              <span className="truncate text-[13.5px] font-medium text-ink">本地用户</span>
              <ChevronsUpDown size={14} className="ml-auto shrink-0 text-ink-3" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" sideOffset={8} className="w-[244px]">
            <DropdownMenuLabel className="font-normal">聊天记录与密钥仅保存在本机</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setSettingsOpen(true, 'providers')}>
              <Server /> 中转站设置
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setSettingsOpen(true, 'preferences')}>
              <SlidersHorizontal /> 偏好设置
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setSettingsOpen(true, 'update')}>
              <Download /> 检查更新
              {updateStatus.state === 'available' && (
                <span className="ml-auto rounded-md bg-surface-3 px-1.5 py-0.5 text-[11px] font-medium text-ink">
                  新版本
                </span>
              )}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setSettingsOpen(true, 'about')}>
              <Info /> 关于
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void saveSettings({ theme: dark ? 'light' : 'dark' })}>
              {dark ? <Sun /> : <Moon />}
              {dark ? '切换到浅色模式' : '切换到深色模式'}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <button
          type="button"
          aria-label="打开设置"
          title="设置 (Ctrl+,)"
          onClick={() => setSettingsOpen(true)}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink"
        >
          <SlidersHorizontal size={17} strokeWidth={1.8} />
        </button>
      </footer>

      <Dialog open={renameTarget !== null} onOpenChange={(o) => { if (!o) setRenameTarget(null) }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>重命名聊天</DialogTitle>
            <DialogDescription>修改会话标题，仅保存在本机。</DialogDescription>
          </DialogHeader>
          <Input
            value={renameText}
            autoFocus
            maxLength={120}
            aria-label="聊天标题"
            onChange={(e) => setRenameText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault()
                void submitRename()
              }
            }}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameTarget(null)}>取消</Button>
            <Button onClick={() => void submitRename()} disabled={!renameText.trim()}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteTarget !== null} onOpenChange={(o) => { if (!o) setDeleteTarget(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除「{deleteTarget?.title}」？</AlertDialogTitle>
            <AlertDialogDescription>
              删除后将移除本机保存的这段聊天记录，无法撤销。如需保留，建议先通过右键菜单导出备份。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteTarget) void deleteConversation(deleteTarget.id)
                setDeleteTarget(null)
              }}
            >
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </aside>
  )
}
