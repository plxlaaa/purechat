import { useEffect, useRef, useState } from 'react'
import { ArrowDown, Braces, Pencil, RefreshCw, Square, Volume2 } from 'lucide-react'
import { toast } from 'sonner'
import type { ChatMessage } from '@shared/types'
import { cn } from '@/lib/utils'
import { useApp } from '@/state/store'
import { Button } from '@/components/ui/button'
import { CopyButton } from '@/components/lucian/CopyButton'
import { ThinkingShimmer } from '@/components/lucian/ThinkingShimmer'
import { Logo } from '@/components/Logo'
import { Markdown } from './Markdown'
import { AgentActivity } from './AgentActivity'

function speakText(text: string, onDone: () => void): void {
  if (!('speechSynthesis' in window)) return
  window.speechSynthesis.cancel()
  const clean = text
    .replace(/```[\s\S]*?```/g, '，代码片段省略，')
    .replace(/[#*`_>~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!clean) {
    onDone()
    return
  }
  const u = new SpeechSynthesisUtterance(clean.slice(0, 4000))
  u.lang = 'zh-CN'
  u.onend = onDone
  u.onerror = onDone
  window.speechSynthesis.speak(u)
}

function UserItem({ m, index }: { m: ChatMessage; index: number }): React.ReactElement {
  const streaming = useApp((s) => s.streaming)
  const editMessage = useApp((s) => s.editMessage)
  const messages = useApp((s) => s.conv?.messages)
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(m.content)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (streaming) setEditing(false)
  }, [streaming])

  const laterCount = Math.max(0, (messages?.length ?? index + 1) - index - 1)

  const submit = async (): Promise<void> => {
    const t = text.trim()
    if (!t || saving) return
    setSaving(true)
    try {
      await editMessage(m.id, t)
      setEditing(false)
    } finally {
      setSaving(false)
    }
  }

  if (editing) {
    return (
      <div className="flex w-full flex-col items-end">
        <div className="w-full rounded-2xl border border-line-2 bg-surface p-3">
          <textarea
            autoFocus
            value={text}
            rows={3}
            aria-label="编辑消息内容"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') { setEditing(false); setText(m.content) }
              if (
                e.key === 'Enter' &&
                (e.ctrlKey || e.metaKey) &&
                !e.nativeEvent.isComposing &&
                e.keyCode !== 229
              ) {
                e.preventDefault()
                void submit()
              }
            }}
            className="max-h-64 min-h-[60px] w-full resize-y bg-transparent text-[15px] leading-6 text-ink outline-none"
          />
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11.5px] text-ink-3">
              {laterCount > 0
                ? `发送后将替换此消息及之后的 ${laterCount} 条消息`
                : '发送后将从这里重新生成回复'}
            </span>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => { setEditing(false); setText(m.content) }}
              >
                取消
              </Button>
              <Button
                size="sm"
                disabled={!!streaming || saving || !text.trim()}
                onClick={() => void submit()}
              >
                保存并发送
              </Button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-end">
      <div
        className="max-w-[85%] rounded-[24px] bg-bubble px-4 py-2.5 text-ink sm:max-w-[75%] max-[640px]:max-w-[92%]"
        style={{ fontSize: 'var(--ux-chat-font-size, 15.5px)', lineHeight: 1.65 }}
      >
        <div className="whitespace-pre-wrap break-words">{m.content}</div>
      </div>
      <div className="mt-1 flex items-center gap-0.5">
        <CopyButton text={m.content} />
        <button
          type="button"
          aria-label="编辑消息"
          title="编辑并重发"
          disabled={!!streaming}
          className="flex h-7 w-7 items-center justify-center rounded-md text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-40"
          onClick={() => { setText(m.content); setEditing(true) }}
        >
          <Pencil size={14} />
        </button>
      </div>
    </div>
  )
}

function AssistantItem({
  m,
  isLast
}: {
  m: ChatMessage
  isLast: boolean
}): React.ReactElement {
  const streaming = useApp((s) => s.streaming)
  const regenerate = useApp((s) => s.regenerate)
  const toggleInspector = useApp((s) => s.toggleInspector)
  const isStreaming = !!streaming && isLast && streaming.messageId === m.id
  const [speakingId, setSpeakingId] = useState<string | null>(null)

  useEffect(() => {
    return () => {
      if (speakingId === m.id && 'speechSynthesis' in window) window.speechSynthesis.cancel()
    }
  }, [speakingId, m.id])

  const hasTts = typeof window !== 'undefined' && 'speechSynthesis' in window

  return (
    <div className="group/msg w-full">
      <div className="flex items-center gap-2">
        <Logo size={22} />
        <span className="max-w-[280px] truncate text-[13px] font-medium text-ink-2">
          {m.model ?? '助手'}
        </span>
      </div>

      {(isStreaming && !m.content) || m.reasoning ? (
        <div className="mt-2">
          <ThinkingShimmer live={isStreaming && !m.content} reasoning={m.reasoning} />
        </div>
      ) : null}

      {m.agentSteps?.length ? <AgentActivity steps={m.agentSteps} /> : null}

      {m.content ? (
        <div className="mt-1.5">
          <Markdown content={m.content} />
          {isStreaming && (
            <div className="mt-2 h-1.5 w-1.5 rounded-full bg-ink-3" aria-hidden="true" />
          )}
        </div>
      ) : null}

      {m.error && (
        <div className="mt-3 rounded-xl border border-danger/25 bg-danger/5 p-3.5 text-[13px]">
          <div className="font-semibold text-danger">请求失败</div>
          <div className="mt-1 break-words leading-5 text-ink-2">{m.error}</div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={!!streaming}
              onClick={() => void regenerate(m.id)}
            >
              <RefreshCw /> 重试
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                if (!useApp.getState().inspectorOpen) toggleInspector()
                window.dispatchEvent(new Event('purechat:inspector-sent'))
              }}
            >
              <Braces /> 查看实发请求
            </Button>
          </div>
        </div>
      )}

      {!isStreaming && (m.content || m.error || m.agentSteps?.length) && (
        <div className="mt-2 flex items-center gap-0.5">
          {m.content ? <CopyButton text={m.content} /> : null}
          <button
            type="button"
            aria-label="重新生成"
            title="从此条重新生成"
            disabled={!!streaming}
            className="flex h-7 w-7 items-center justify-center rounded-md text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-40"
            onClick={() => void regenerate(m.id)}
          >
            <RefreshCw size={14} />
          </button>
          {hasTts && m.content ? (
            <button
              type="button"
              aria-label={speakingId === m.id ? '停止朗读' : '朗读'}
              title={speakingId === m.id ? '停止朗读' : '朗读回复'}
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-md transition-colors',
                speakingId === m.id
                  ? 'bg-surface-2 text-ink'
                  : 'text-ink-3 hover:bg-surface-2 hover:text-ink'
              )}
              onClick={() => {
                if (speakingId === m.id) {
                  window.speechSynthesis.cancel()
                  setSpeakingId(null)
                } else {
                  setSpeakingId(m.id)
                  speakText(m.content, () => setSpeakingId(null))
                  toast.info('开始朗读回复', { duration: 1500 })
                }
              }}
            >
              {speakingId === m.id ? <Square size={13} /> : <Volume2 size={15} />}
            </button>
          ) : null}
        </div>
      )}
    </div>
  )
}

export function MessageList(): React.ReactElement {
  const conv = useApp((s) => s.conv)
  const messages = conv?.messages ?? []
  const last = messages[messages.length - 1]
  const lastContent = last?.content ?? ''
  const lastReasoning = last?.reasoning ?? ''
  const lastStepCount = last?.agentSteps?.length ?? 0
  const lastStepStatus = last?.agentSteps?.at(-1)?.status ?? ''

  const scrollRef = useRef<HTMLDivElement>(null)
  const stick = useRef(true)
  const [showJump, setShowJump] = useState(false)

  const scrollToBottom = (smooth = false): void => {
    const el = scrollRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' })
  }

  useEffect(() => {
    stick.current = true
    setShowJump(false)
    scrollToBottom(false)
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }, [conv?.id])

  useEffect(() => {
    if (stick.current) scrollToBottom(false)
  }, [messages.length, lastContent, lastReasoning, lastStepCount, lastStepStatus])

  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    }
  }, [])

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={scrollRef}
        onScroll={() => {
          const el = scrollRef.current
          if (!el) return
          const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 90
          stick.current = nearBottom
          setShowJump(el.scrollHeight - el.scrollTop - el.clientHeight > 140)
        }}
        className="flex-1 overflow-y-auto px-4 sm:px-6"
      >
        <div className="mx-auto flex max-w-[768px] flex-col pb-8 pt-5">
          {messages.map((m, i) => (
            <div key={m.id} className={cn(m.role === 'user' ? 'mt-7' : 'mt-3', i === 0 && 'mt-0')}>
              {m.role === 'user' ? (
                <UserItem m={m} index={i} />
              ) : (
                <AssistantItem m={m} isLast={i === messages.length - 1} />
              )}
            </div>
          ))}
          <div className="h-1" />
        </div>
      </div>

      {showJump && (
        <button
          type="button"
          aria-label="回到底部"
          title="回到底部"
          className="absolute bottom-3 left-1/2 z-10 flex h-9 w-9 -translate-x-1/2 items-center justify-center rounded-full border border-line bg-surface text-ink shadow-md transition-colors hover:bg-surface-2"
          onClick={() => { stick.current = true; scrollToBottom(true) }}
        >
          <ArrowDown size={16} />
        </button>
      )}
    </div>
  )
}
