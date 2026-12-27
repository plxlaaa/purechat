import { useEffect, useRef } from 'react'
import { AlertTriangle, ArrowUpRight, RefreshCw, ShieldCheck } from 'lucide-react'
import type { ChatMessage } from '@shared/types'
import { useApp } from '@/state/store'
import { relativeTime } from '@/lib/utils'
import { Markdown } from './Markdown'
import { ThinkingShimmer } from '@/components/lucian/ThinkingShimmer'
import { CopyButton } from '@/components/lucian/CopyButton'
import { EmptyState } from '@/components/lucian/EmptyState'
import { Button } from '@/components/ui/button'
import { Logo } from '@/components/Logo'

const SUGGESTIONS = [
  { tag: '编程', text: '用 Python 写一个快速排序，并解释时间复杂度' },
  { tag: '写作', text: '帮我润色一段产品介绍，让表达更简洁有力' },
  { tag: '效率', text: '把一份复杂的任务清单整理成按优先级排序的执行计划' },
  { tag: '学习', text: '用通俗的语言和例子解释量子纠缠' }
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
      <div className="group flex flex-col items-end">
        <div className="max-w-[80%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md border border-line bg-bubble px-4 py-2.5 text-[14.5px] leading-[1.7] text-ink max-[640px]:max-w-[92%]">
          {m.content}
        </div>
        <div className="mt-1 flex items-center gap-1 text-[11px] text-ink-3 opacity-80 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
          <span>{relativeTime(m.createdAt)}</span>
          <CopyButton text={m.content} />
        </div>
      </div>
    )
  }

  return (
    <div className="group">
      <div className="flex items-center gap-2.5">
        <Logo size={24} />
        <span className="max-w-[260px] truncate text-[12.5px] font-semibold text-ink">{m.model ?? '助手'}</span>
        <span className="text-[11px] text-ink-3">· {relativeTime(m.createdAt)}</span>
      </div>
      <div className="mt-2">
        <ThinkingShimmer live={isStreaming && !m.content} reasoning={m.reasoning} />
        {isStreaming ? (
          <div className="whitespace-pre-wrap break-words text-[14.5px] leading-[1.75] text-ink">
            {m.content}
            <span className="stream-caret" aria-hidden="true" />
          </div>
        ) : m.content ? (
          <Markdown content={m.content} />
        ) : null}
        {m.error && (
          <div className="mt-2 flex items-start gap-2.5 rounded-xl border border-danger/30 bg-surface px-3.5 py-3 text-[13px] text-danger">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            <div className="min-w-0">
              <div className="font-semibold">请求失败</div>
              <div className="mt-0.5 break-words leading-5">{m.error}</div>
              {isLastAssistant && (
                <Button size="sm" variant="outline" className="mt-2.5" onClick={onRegenerate}>
                  <RefreshCw /> 重试
                </Button>
              )}
            </div>
          </div>
        )}
        {!isStreaming && m.content && (
          <div className="mt-2 flex items-center gap-1 opacity-80 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
            <CopyButton text={m.content} />
            {isLastAssistant && (
              <Button variant="ghost" size="iconSm" className="h-7 w-7" onClick={onRegenerate} title="重新生成" aria-label="重新生成">
                <RefreshCw size={14} />
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export function MessageList({ onPickSuggestion }: { onPickSuggestion: (text: string) => void }): React.ReactElement {
  const conv = useApp((s) => s.conv)
  const streaming = useApp((s) => s.streaming)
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
      <div className="flex flex-1 items-center justify-center overflow-y-auto py-10">
        <div className="w-full max-w-[640px]">
          <EmptyState
            title="开始一段干净的对话"
            desc="不注入隐藏提示词，不跨会话串上下文。每一次请求的内容，都可以在右侧请求预览中逐字核验。"
          >
            <div className="grid w-full grid-cols-2 gap-2.5 px-6 max-[520px]:grid-cols-1">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s.tag}
                  type="button"
                  onClick={() => onPickSuggestion(s.text)}
                  className="group cursor-pointer rounded-xl border border-line bg-surface p-3.5 text-left transition-colors duration-150 hover:border-accent/40 hover:bg-surface-2"
                >
                  <span className="flex items-center justify-between text-[11px] font-medium text-ink-3">
                    <span>{s.tag}</span>
                    <ArrowUpRight size={14} className="text-ink-3 transition-colors group-hover:text-accent-2" />
                  </span>
                  <span className="mt-1.5 block text-[13px] leading-5 text-ink">{s.text}</span>
                </button>
              ))}
            </div>
          </EmptyState>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11.5px] text-ink-3">
            <span className="inline-flex items-center gap-1.5"><ShieldCheck size={13} className="text-mint" /> 0 条内置 System</span>
            <span>会话相互隔离</span>
            <span>参数默认不发送</span>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      ref={ref}
      className="flex-1 overflow-y-auto px-6 py-6 max-[640px]:px-4"
      onScroll={() => {
        const el = ref.current
        if (el) stick.current = el.scrollTop + el.clientHeight >= el.scrollHeight - 90
      }}
    >
      <div className="mx-auto max-w-[740px] space-y-7">
        {messages.map((m, i) => (
          <MessageItem
            key={m.id}
            m={m}
            isStreaming={streaming?.messageId === m.id}
            isLastAssistant={m.role === 'assistant' && i === messages.length - 1}
            onRegenerate={() => void regenerate()}
          />
        ))}
        <div className="h-1" />
      </div>
    </div>
  )
}
