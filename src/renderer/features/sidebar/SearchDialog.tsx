import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CornerDownLeft, MessageSquare, Moon, PanelRight, Search,
  SlidersHorizontal, SquarePen, Sun, type LucideIcon
} from 'lucide-react'
import type { ConversationSearchResult } from '@shared/types'
import { useApp } from '@/state/store'
import { cn, relativeTime } from '@/lib/utils'
import {
  Dialog, DialogContent, DialogDescription, DialogTitle
} from '@/components/ui/dialog'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface SearchItem {
  id: string
  kind: 'action' | 'conv'
  title: string
  subtitle: string
  timeLabel?: string
  icon: LucideIcon
  keywords: string
  run: () => void
}

function highlight(text: string, query: string): React.ReactNode {
  const q = query.trim()
  if (!q) return text
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'))
  const ql = q.toLowerCase()
  return parts.map((part, i) =>
    part.toLowerCase() === ql ? (
      <mark key={i} className="rounded-[3px] bg-ink/10 px-0.5 text-inherit">{part}</mark>
    ) : (
      <span key={i}>{part}</span>
    )
  )
}

export function SearchDialog({ open, onOpenChange }: Props): React.ReactElement {
  const metas = useApp((s) => s.metas)
  const settings = useApp((s) => s.settings)
  const saveSettings = useApp((s) => s.saveSettings)
  const newConversation = useApp((s) => s.newConversation)
  const setSettingsOpen = useApp((s) => s.setSettingsOpen)
  const toggleInspector = useApp((s) => s.toggleInspector)

  const [q, setQ] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [results, setResults] = useState<ConversationSearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const seqRef = useRef(0)
  const listRef = useRef<HTMLDivElement>(null)

  const isDark = settings.theme === 'dark'
    || (settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)

  useEffect(() => {
    if (open) {
      setQ('')
      setActiveIndex(0)
      setResults([])
      setSearching(false)
      seqRef.current++
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const query = q.trim()
    const seq = ++seqRef.current
    if (!query) {
      setResults([])
      setSearching(false)
      return
    }

    const apiFn = window.api.searchConversations
    if (!apiFn) {
      const ql = query.toLowerCase()
      setResults(
        metas
          .filter(
            (m) =>
              m.messageCount > 0 &&
              (m.title.toLowerCase().includes(ql) ||
                m.preview.toLowerCase().includes(ql) ||
                (m.model ?? '').toLowerCase().includes(ql))
          )
          .map((meta) => ({ meta, snippet: meta.preview || meta.title }))
      )
      setSearching(false)
      return
    }

    setSearching(true)
    const timer = setTimeout(() => {
      Promise.resolve(apiFn(query))
        .then((r) => {
          if (seq !== seqRef.current) return
          setResults(Array.isArray(r) ? r : [])
          setSearching(false)
        })
        .catch(() => {
          if (seq !== seqRef.current) return
          const ql = query.toLowerCase()
          setResults(
            metas
              .filter(
                (m) =>
                  m.messageCount > 0 &&
                  (m.title.toLowerCase().includes(ql) || m.preview.toLowerCase().includes(ql))
              )
              .map((meta) => ({ meta, snippet: meta.preview || meta.title }))
          )
          setSearching(false)
        })
    }, 150)

    return () => clearTimeout(timer)
  }, [q, open, metas])

  const close = useCallback(() => onOpenChange(false), [onOpenChange])

  const items = useMemo<SearchItem[]>(() => {
    const query = q.trim().toLowerCase()
    const actions: SearchItem[] = [
      {
        id: 'act-new',
        kind: 'action',
        title: '新聊天',
        subtitle: '开始一段全新对话（不创建空文件）',
        icon: SquarePen,
        keywords: 'new chat 新聊天 新会话 新建',
        run: () => { void newConversation(); close() }
      },
      {
        id: 'act-theme',
        kind: 'action',
        title: isDark ? '切换到浅色模式' : '切换到深色模式',
        subtitle: '切换界面深浅色主题',
        icon: isDark ? Sun : Moon,
        keywords: 'theme dark light 主题 深色 浅色 夜间 白天',
        run: () => { void saveSettings({ theme: isDark ? 'light' : 'dark' }); close() }
      },
      {
        id: 'act-inspector',
        kind: 'action',
        title: '开关请求检查器',
        subtitle: '查看实时预览与上次实际发送的请求体',
        icon: PanelRight,
        keywords: 'inspector request 检查器 请求 json system',
        run: () => { toggleInspector(); close() }
      },
      {
        id: 'act-prefs',
        kind: 'action',
        title: '偏好设置',
        subtitle: '主题、字号、发送快捷键与自动更新',
        icon: SlidersHorizontal,
        keywords: 'settings preferences 设置 偏好 字号 快捷键',
        run: () => { setSettingsOpen(true, 'preferences'); close() }
      }
    ]

    const filteredActions = query
      ? actions.filter((a) => a.title.toLowerCase().includes(query) || a.keywords.includes(query))
      : []

    const convSource: Array<{ meta: (typeof metas)[number]; snippet: string }> = q.trim()
      ? results
      : metas
          .filter((m) => m.messageCount > 0)
          .slice(0, 8)
          .map((m) => ({ meta: m, snippet: m.preview }))

    const convItems: SearchItem[] = convSource.map(({ meta, snippet }) => ({
      id: `conv-${meta.id}`,
      kind: 'conv',
      title: meta.title || '未命名聊天',
      subtitle: snippet && snippet !== meta.title ? snippet : (meta.model ?? ''),
      timeLabel: relativeTime(meta.updatedAt),
      icon: MessageSquare,
      keywords: '',
      run: () => { void useApp.getState().openConversation(meta.id); close() }
    }))

    return [...filteredActions, ...convItems]
  }, [q, isDark, results, metas, newConversation, saveSettings, toggleInspector, setSettingsOpen, close])

  useEffect(() => {
    setActiveIndex(0)
  }, [q])

  useEffect(() => {
    if (!open) return
    const el = listRef.current?.querySelector(`[data-search-idx="${activeIndex}"]`)
    el?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex, open])

  const runItem = (item: SearchItem | undefined): void => {
    if (item) item.run()
  }

  const actionCount = items.filter((i) => i.kind === 'action').length
  const convCount = items.length - actionCount
  const hasQuery = q.trim().length > 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        hideClose
        className="top-[15%] max-w-[600px] translate-y-0 gap-0 overflow-hidden rounded-2xl border-line bg-surface p-0 shadow-2xl"
      >
        <DialogTitle className="sr-only">搜索聊天</DialogTitle>
        <DialogDescription className="sr-only">
          搜索本机聊天标题与消息内容，或执行新聊天、切换主题等快捷操作
        </DialogDescription>

        <div className="flex h-14 items-center gap-3 border-b border-line px-4">
          <Search size={18} strokeWidth={1.8} className="shrink-0 text-ink-3" />
          <input
            autoFocus
            aria-label="搜索聊天"
            placeholder="搜索标题或消息内容…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setActiveIndex((i) => (items.length ? (i + 1) % items.length : 0))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActiveIndex((i) => (items.length ? (i - 1 + items.length) % items.length : 0))
              } else if (e.key === 'Enter') {
                e.preventDefault()
                runItem(items[activeIndex])
              }
            }}
            className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-ink focus-visible:outline-none placeholder:text-ink-3"
          />
          <kbd className="rounded border border-line bg-surface-2 px-1.5 py-1 text-[10.5px] text-ink-3">Esc</kbd>
        </div>

        <div ref={listRef} className="max-h-[380px] min-h-[140px] overflow-y-auto p-2">
          {!hasQuery && actionCount === 0 && convCount === 0 && (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <MessageSquare size={22} className="text-ink-3" />
              <div className="mt-2.5 text-[13.5px] text-ink-2">暂无历史聊天</div>
              <div className="mt-1 text-xs text-ink-3">输入关键词可搜索标题和消息正文</div>
            </div>
          )}

          {actionCount > 0 && (
            <div className="pb-1">
              <div className="px-2.5 pb-1.5 pt-1.5 text-[11.5px] font-medium text-ink-3">快捷操作</div>
              {items.slice(0, actionCount).map((item, idx) => {
                const Icon = item.icon
                const selected = idx === activeIndex
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-search-idx={idx}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => runItem(item)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors',
                      selected ? 'bg-surface-3' : 'hover:bg-surface-2'
                    )}
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-ink-2">
                      <Icon size={15} strokeWidth={1.8} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-medium text-ink">
                        {highlight(item.title, q)}
                      </span>
                      <span className="block truncate text-[11.5px] text-ink-3">{item.subtitle}</span>
                    </span>
                    {selected && <CornerDownLeft size={14} className="shrink-0 text-ink-3" />}
                  </button>
                )
              })}
            </div>
          )}

          {convCount > 0 && (
            <div className="pt-1">
              <div className="px-2.5 pb-1.5 pt-1.5 text-[11.5px] font-medium text-ink-3">
                {hasQuery ? '聊天结果' : '最近聊天'}
              </div>
              {items.slice(actionCount).map((item, i) => {
                const idx = actionCount + i
                const selected = idx === activeIndex
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-search-idx={idx}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => runItem(item)}
                    className={cn(
                      'flex w-full items-start gap-3 rounded-xl px-2.5 py-2 text-left transition-colors',
                      selected ? 'bg-surface-3' : 'hover:bg-surface-2'
                    )}
                  >
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-ink-2">
                      <MessageSquare size={15} strokeWidth={1.8} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-medium text-ink">
                        {highlight(item.title, q)}
                      </span>
                      {item.subtitle && (
                        <span className="mt-0.5 block truncate text-[12px] text-ink-3">
                          {highlight(item.subtitle, q)}
                        </span>
                      )}
                    </span>
                    {item.timeLabel && (
                      <span className="mt-1 shrink-0 text-[11px] text-ink-3">{item.timeLabel}</span>
                    )}
                  </button>
                )
              })}
            </div>
          )}

          {hasQuery && !searching && items.length === 0 && (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <Search size={20} className="text-ink-3" />
              <div className="mt-2.5 text-[13.5px] text-ink-2">未找到与「{q.trim()}」相关的聊天</div>
              <div className="mt-1 text-xs text-ink-3">可尝试更短的关键词或模型名称</div>
            </div>
          )}
          {hasQuery && searching && items.length === 0 && (
            <div className="py-10 text-center text-[13px] text-ink-3">正在搜索本机聊天记录…</div>
          )}
        </div>

        <div className="flex h-10 items-center justify-between border-t border-line bg-sidebar px-4 text-[11.5px] text-ink-3">
          <div className="flex items-center gap-3">
            <span><kbd>↑</kbd> <kbd>↓</kbd> 选择</span>
            <span><kbd>Enter</kbd> 打开</span>
            <span><kbd>Esc</kbd> 关闭</span>
          </div>
          <span>搜索范围：本机聊天标题与正文</span>
        </div>
      </DialogContent>
    </Dialog>
  )
}
