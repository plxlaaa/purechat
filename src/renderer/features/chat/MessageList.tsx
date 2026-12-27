import { useEffect, useRef } from 'react'
import { AlertTriangle, RefreshCw, Sparkles } from 'lucide-react'
import type { ChatMessage } from '@shared/types'
import { useApp } from '@/state/store'
import { cn, relativeTime } from '@/lib/utils'
import { Markdown } from './Markdown'
import { ThinkingShimmer } from '@/components/lucian/ThinkingShimmer'
import { CopyButton } from '@/components/lucian/CopyButton'
import { EmptyState } from '@/components/lucian/EmptyState'
import { Button } from '@/components/ui/button'

const SUGGESTIONS = [
  '用通俗的语言解释量子纠缠',
  '写一首关于秋天的短诗',
  '帮我制定一周的健身计划',
  '用 Python 写一个快速排序'
]

function MessageItem({
  m,
  isStreaming,
  isLastAssistant,
  onRegenerate
}: {
  m: ChatMessage
  isStreaming: boolean
  isLastAssistant: boolean
  onRegenerate: () => void
}): React.ReactElement {
  if (m.role === 'user') {
    return (
      <div className="group flex flex-col items-end gap-1">
        <div className="max-w-[82%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-accent-soft px-4 py-2.5 text-[14.5px] leading-relaxed text-ink">
          {m.content}
        </div>
        <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
          <span className="text-[11px] text-ink-3">{relativeTime(m.createdAt)}</span>
          <CopyButton text={m.content} />
        </div>
      </div>
    )
  }
  return (
    <div className="group">
      <div className="mb-1.5 flex items-center gap-2">
        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[image:var(--ux-grad)]">
          <Sparkles size={13} className="text-white" />
        </span>
        <span className="max-w-[260px] truncate text-[12.5px] font-medium text-ink-2">{m.model ?? '助手'}</span>
        <span className="text-[11px] text-ink-3">{relativeTime(m.createdAt)}</span>
      </div>
      <div className="pl-8">
        <ThinkingShimmer live={isStreaming && !m.content} reasoning={m.reasoning} />
        {isStreaming ? (
          <div className="whitespace-pre-wrap text-[14.5px] leading-relaxed text-ink">
            {m.content}
            <span className="stream-caret" aria-hidden="true" />
          </div>
        ) : m.content ? (
          <Markdown content={m.content} />
        ) : null}
        {m.error && (
          <div className="mt-2 flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-[13px] text-danger">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            <div className="min-w-0">
              <div className="font-medium">请求失败</div>
              <div className="mt-0.5 break-all opacity-90">{m.error}</div>
              {isLastAssistant && (
                <Button size="sm" variant="outline" className="mt-2" onClick={onRegenerate}>
                  <RefreshCw /> 重试
                </Button>
              )}
            </div>
          </div>
        )}
        {!isStreaming && m.content && (
          <div className="mt-1.5 flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
            <CopyButton text={m.content} />
            {isLastAssistant && (
              <Button variant="ghost" size="iconSm" onClick={onRegenerate} title="重新生成" aria-label="重新生成">
                <RefreshCw size={14} />
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export function MessageList(): React.ReactElement {
  const conv = useApp((s) => s.conv)
  const streaming = useApp((s) => s.streaming)
  const send = useApp((s) => s.send)
  const regenerate = useApp((s) => s.regenerate)
  const ref = useRef<HTMLDivElement>(null)
  const stick = useRef(true)

  const messages = conv?.messages ?? []
  const lastContent = messages.length > 0 ? messages[messages.length - 1].content : ''

  useEffect(() => {
    stick.current = true
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight
  }, [conv?.id])

  useEffect(() => {
    if (stick.current && ref.current) ref.current.scrollTop = ref.current.scrollHeight
  }, [messages.length, lastContent])

  if (!conv || messages.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center overflow-y-auto">
        <EmptyState
          title="今天想聊点什么？"
          desc="纯净模式：不携带任何隐藏提示词，会话之间完全隔离"
        >
          <div className="grid max-w-md grid-cols-2 gap-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void send(s)}
                className="cursor-pointer rounded-xl border border-line-2 bg-surface px-3.5 py-2.5 text-left text-[13px] text-ink-2 shadow-sm transition-all hover:border-accent/50 hover:text-ink active:scale-[.97]"
              >
                {s}
              </button>
            ))}
          </div>
        </EmptyState>
      </div>
    )
  }

  return (
    <div
      ref={ref}
      className="flex-1 overflow-y-auto px-6 py-5"
      onScroll={() => {
        const el = ref.current
        if (el) stick.current = el.scrollTop + el.clientHeight >= el.scrollHeight - 90
      }}
    >
      <div className="mx-auto max-w-3xl space-y-6">
        {messages.map((m, i) => (
          <MessageItem
            key={m.id}
            m={m}
            isStreaming={streaming?.messageId === m.id}
            isLastAssistant={m.role === 'assistant' && i === messages.length - 1}
            onRegenerate={() => void regenerate()}
          />
        ))}
        <div className="h-2" />
      </div>
    </div>
  )
}
