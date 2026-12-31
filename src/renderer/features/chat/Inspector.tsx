import { useEffect, useMemo, useState } from 'react'
import { Braces, Lock, ShieldCheck, X } from 'lucide-react'
import type { Conversation, RequestPreview, ResolvedFormat } from '@shared/types'
import { useApp } from '@/state/store'
import { cn, estimateTokens, formatTokens } from '@/lib/utils'
import { CopyButton } from '@/components/lucian/CopyButton'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select'

interface Props {
  draftText: string
  effectiveConv: Conversation | null
  onOpenConvSettings: () => void
}

interface RoleItem {
  role?: unknown
  content?: unknown
}

function contentText(content: unknown): string {
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part
        if (part && typeof part === 'object' && 'text' in part) {
          const t = (part as { text?: unknown }).text
          if (typeof t === 'string') return t
        }
        return JSON.stringify(part)
      })
      .join('\n')
  }
  if (content == null) return ''
  return typeof content === 'object' ? JSON.stringify(content) : String(content)
}

function valueTokens(text: string, keyPrefix: string): React.ReactNode[] {
  const re = /("(?:\\.|[^"\\])*")|\b(true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g
  const out: React.ReactNode[] = []
  let last = 0
  let m: RegExpExecArray | null
  let i = 0
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) {
      out.push(<span key={`${keyPrefix}p${i}`} className="text-ink-3">{text.slice(last, m.index)}</span>)
    }
    const token = m[0]
    const cls = m[1] ? 'text-mint' : m[2] ? 'text-ink font-medium' : 'text-warn'
    out.push(<span key={`${keyPrefix}t${i}`} className={cls}>{token}</span>)
    last = m.index + token.length
    i++
  }
  if (last < text.length) {
    out.push(<span key={`${keyPrefix}end`} className="text-ink-3">{text.slice(last)}</span>)
  }
  return out
}

function highlightJson(json: string): React.ReactNode[] {
  return json.split('\n').map((line, idx) => {
    const m = /^(\s*)("(?:\\.|[^"\\])*")(\s*:\s*)(.*)$/.exec(line)
    if (!m) {
      return <span key={idx}>{valueTokens(line, `l${idx}-`)}{'\n'}</span>
    }
    return (
      <span key={idx}>
        <span className="text-ink-3">{m[1]}</span>
        <span className="font-medium text-ink">{m[2]}</span>
        <span className="text-ink-3">{m[3]}</span>
        {valueTokens(m[4], `l${idx}v-`)}
        {'\n'}
      </span>
    )
  })
}

export function Inspector({ draftText, effectiveConv, onOpenConvSettings }: Props): React.ReactElement | null {
  const open = useApp((s) => s.inspectorOpen)
  const toggleInspector = useApp((s) => s.toggleInspector)
  const lastRequest = useApp((s) => s.lastRequest)

  const [tab, setTab] = useState<'preview' | 'sent'>('preview')
  const [formatOverride, setFormatOverride] = useState<ResolvedFormat | undefined>(undefined)
  const [preview, setPreview] = useState<RequestPreview | null>(null)
  const [view, setView] = useState<'messages' | 'json'>('messages')

  useEffect(() => {
    setFormatOverride(undefined)
    setTab('preview')
    setView('messages')
  }, [effectiveConv?.id])

  useEffect(() => {
    if (lastRequest) setTab('sent')
  }, [lastRequest])

  useEffect(() => {
    const onShowSent = (): void => setTab('sent')
    window.addEventListener('purechat:inspector-sent', onShowSent)
    return () => window.removeEventListener('purechat:inspector-sent', onShowSent)
  }, [])

  useEffect(() => {
    if (!open) return
    let active = true
    const timer = setTimeout(() => {
      if (!effectiveConv?.providerId || !effectiveConv.model) {
        if (active) setPreview(null)
        return
      }
      window.api
        .previewRequest(effectiveConv, draftText, formatOverride)
        .then((res) => { if (active) setPreview(res) })
        .catch(() => { if (active) setPreview(null) })
    }, 120)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [open, effectiveConv, draftText, formatOverride])

  const showingSent = tab === 'sent' && !!lastRequest
  const emptySent = tab === 'sent' && !lastRequest

  const body: Record<string, unknown> = showingSent
    ? lastRequest?.body ?? {}
    : preview?.body ?? {}
  const url = showingSent ? lastRequest?.url ?? '' : preview?.url ?? ''
  const selectedFormat: ResolvedFormat = showingSent
    ? lastRequest?.format ?? 'chat'
    : formatOverride ?? preview?.format ?? 'chat'
  const providerName = showingSent ? '' : preview?.providerName ?? ''
  const autoFallback = showingSent ? false : !!preview?.autoFallback
  const agentRequest = Array.isArray(body.tools)

  const jsonText = useMemo(() => JSON.stringify(body, null, 2), [body])
  const highlighted = useMemo(() => highlightJson(jsonText), [jsonText])

  const stats = useMemo(() => {
    const msgs: RoleItem[] = Array.isArray(body.messages)
      ? (body.messages as RoleItem[])
      : Array.isArray(body.input)
        ? (body.input as RoleItem[])
        : []

    const systemTexts: string[] = []
    if (typeof body.instructions === 'string' && body.instructions.trim()) {
      systemTexts.push(body.instructions)
    } else if (Array.isArray(body.instructions)) {
      const t = contentText(body.instructions).trim()
      if (t) systemTexts.push(t)
    }

    const roles: string[] = []
    for (const m of msgs) {
      const r = String(m?.role ?? 'user')
      if (r === 'system' || r === 'developer') {
        systemTexts.push(contentText(m.content))
        roles.push('S')
      } else if (r === 'assistant') {
        roles.push('A')
      } else {
        roles.push('U')
      }
    }

    const tokenSource =
      systemTexts.join('\n') + '\n' + msgs.map((m) => contentText(m.content)).join('\n')
    const tokens = estimateTokens(tokenSource)

    const cards: Array<{ role: string; text: string; tag?: string }> = []
    if (typeof body.instructions === 'string' && body.instructions.trim()) {
      cards.push({ role: 'INSTRUCTIONS', text: body.instructions, tag: '系统指令' })
    }
    for (const m of msgs) {
      cards.push({
        role: String(m?.role ?? 'user').toUpperCase(),
        text: contentText(m.content)
      })
    }
    return { n: systemTexts.length, systemTexts, roles, tokens, cards }
  }, [body])

  const sampleSummary = useMemo(() => {
    const parts: string[] = []
    if (typeof body.temperature === 'number') parts.push(`T ${body.temperature}`)
    if (typeof body.top_p === 'number') parts.push(`P ${body.top_p}`)
    const mt = body.max_tokens ?? body.max_output_tokens
    if (typeof mt === 'number') parts.push(`max ${mt}`)
    return parts.length ? parts.join(' · ') : '默认采样参数'
  }, [body])

  if (!open) return null

  return (
    <aside
      aria-label="请求检查器"
      className="flex w-[360px] shrink-0 flex-col border-l border-line bg-sidebar xl:w-[380px] max-[1100px]:absolute max-[1100px]:inset-y-0 max-[1100px]:right-0 max-[1100px]:z-20 max-[1100px]:max-w-[92%] max-[1100px]:shadow-2xl"
    >
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-line bg-sidebar px-4">
        <Braces size={15} className="shrink-0 text-ink-2" />
        <span className="text-[13px] font-semibold text-ink">请求检查器</span>
        <span className="rounded-md bg-surface-2 px-1.5 py-0.5 text-[10.5px] font-medium text-ink-2">
          {showingSent ? '实际已发送' : '预览 · 尚未发送'}
        </span>
        <div className="flex-1" />
        <button
          type="button"
          aria-label="关闭请求检查器"
          title="关闭请求检查器"
          onClick={toggleInspector}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink"
        >
          <X size={15} />
        </button>
      </div>

      <div className="shrink-0 space-y-3 p-3.5">
        <div role="group" aria-label="请求内容来源" className="grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1">
          <button
            type="button"
            aria-pressed={tab === 'preview'}
            onClick={() => setTab('preview')}
            className={cn(
              'h-7 rounded-lg text-[12.5px] font-medium transition-colors',
              tab === 'preview' ? 'bg-surface text-ink shadow-sm' : 'text-ink-2 hover:text-ink'
            )}
          >
            实时预览
          </button>
          <button
            type="button"
            aria-pressed={tab === 'sent'}
            onClick={() => setTab('sent')}
            className={cn(
              'h-7 rounded-lg text-[12.5px] font-medium transition-colors',
              tab === 'sent' ? 'bg-surface text-ink shadow-sm' : 'text-ink-2 hover:text-ink'
            )}
          >
            上次实发
          </button>
        </div>

        {emptySent ? (
          <div className="rounded-xl border border-dashed border-line-2 bg-surface px-4 py-6 text-center">
            <Braces size={20} className="mx-auto text-ink-3" />
            <div className="mt-2 text-[13px] font-medium text-ink">还没有已发送的请求</div>
            <p className="mt-1 text-[11.5px] leading-5 text-ink-3">
              发送一条消息后，这里会展示真正发给接口的 JSON，绝不拿预览冒充实发。
            </p>
          </div>
        ) : (
          <>
            <div className="rounded-xl border border-line bg-surface p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <ShieldCheck size={15} className={cn('shrink-0', stats.n === 0 ? 'text-mint' : 'text-warn')} />
                  <span className="text-[12.5px] font-semibold text-ink">
                    {stats.n === 0 ? '0 条 System 提示词' : `${stats.n} 条 System 提示词`}
                  </span>
                </div>
                {!showingSent && (
                  <button
                    type="button"
                    onClick={onOpenConvSettings}
                    className="shrink-0 rounded-md px-1.5 py-0.5 text-[11px] text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink"
                  >
                    {stats.n === 0 ? '设置' : '编辑'}
                  </button>
                )}
              </div>
              <div className="mt-1 pl-[23px] text-[11.5px] text-ink-3">
                {agentRequest ? `Agent harness${stats.systemTexts.length ? ' + 会话追加指令' : ''} · ${Array.isArray(body.tools) ? body.tools.length : 0} 个工具` : stats.n === 0 ? '无任何隐藏注入' : '仅来自当前会话设置'}
              </div>
              {stats.systemTexts.length > 0 && (
                <div className="mt-2 line-clamp-2 rounded-lg bg-surface-2 p-2 font-mono text-[10.5px] leading-4 text-ink-2">
                  {stats.systemTexts.join('\n')}
                </div>
              )}

              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-line pt-2.5">
                <div className="flex min-w-0 items-center gap-1 overflow-hidden">
                  {stats.roles.length === 0 ? (
                    <span className="text-[11px] text-ink-3">空消息列表</span>
                  ) : (
                    <>
                      {stats.roles.length > 8 && <span className="text-[11px] text-ink-3">…</span>}
                      {stats.roles.slice(-8).map((r, i) => (
                        <span key={i} className="flex items-center gap-1">
                          <span
                            title={r === 'S' ? 'System' : r === 'U' ? 'User' : 'Assistant'}
                            className={cn(
                              'flex h-5 w-5 items-center justify-center rounded font-mono text-[10px] font-semibold',
                              r === 'S' ? 'bg-warn/15 text-warn' : 'bg-surface-2 text-ink-2'
                            )}
                          >
                            {r}
                          </span>
                          {i < Math.min(8, stats.roles.length) - 1 && (
                            <span className="text-[9px] text-ink-3">→</span>
                          )}
                        </span>
                      ))}
                    </>
                  )}
                </div>
                <span className="shrink-0 font-mono text-[10.5px] text-ink-3" title="按字符估算的上下文 Token 量（仅供参考）">
                  ~{formatTokens(stats.tokens)} tok
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-line bg-surface p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11.5px] font-medium text-ink-2">接口格式</div>
                  <div className="mt-0.5 truncate text-[10.5px] text-ink-3">{sampleSummary}{agentRequest ? ` · ${(body.tools as unknown[]).length} tools` : ''}</div>
                </div>
                <Select
                  value={selectedFormat}
                  disabled={showingSent}
                  onValueChange={(v) => setFormatOverride(v as ResolvedFormat)}
                >
                  <SelectTrigger className="h-8 w-[148px] text-[11.5px]" aria-label="接口格式">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="chat">Chat Completions</SelectItem>
                    <SelectItem value="responses">Responses API</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="mt-2.5 rounded-lg bg-surface-2 p-2">
                <div className="flex items-start gap-2">
                  <span className="shrink-0 rounded bg-surface-3 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-2">POST</span>
                  <span className="min-w-0 flex-1 font-mono text-[11px] leading-5 text-ink [overflow-wrap:anywhere]">
                    {url || '选择中转站与模型后显示请求地址'}
                  </span>
                  {url && <CopyButton text={url} />}
                </div>
                {autoFallback && (
                  <p className="mt-1.5 text-[10.5px] leading-4 text-ink-3">
                    auto 模式：先尝试 Chat Completions，仅在返回 404 / 405 时回退 Responses
                  </p>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {!emptySent && (
        <div className="flex min-h-0 flex-1 flex-col border-t border-line bg-surface">
          <div className="flex h-10 shrink-0 items-center justify-between border-b border-line px-3">
            <span className="font-mono text-[11px] font-medium text-ink-2">Request Body</span>
            <div className="flex items-center gap-1.5">
              <div className="flex items-center rounded-lg bg-surface-2 p-0.5">
                <button
                  type="button"
                  aria-pressed={view === 'messages'}
                  onClick={() => setView('messages')}
                  className={cn(
                    'rounded-md px-2 py-0.5 text-[11px] transition-colors',
                    view === 'messages' ? 'bg-surface text-ink shadow-sm' : 'text-ink-3 hover:text-ink'
                  )}
                >
                  消息
                </button>
                <button
                  type="button"
                  aria-pressed={view === 'json'}
                  onClick={() => setView('json')}
                  className={cn(
                    'rounded-md px-2 py-0.5 text-[11px] transition-colors',
                    view === 'json' ? 'bg-surface text-ink shadow-sm' : 'text-ink-3 hover:text-ink'
                  )}
                >
                  JSON
                </button>
              </div>
              <CopyButton text={jsonText} label="复制 JSON" showLabel />
            </div>
          </div>

          {view === 'json' ? (
            <div className="min-h-0 flex-1 overflow-y-auto">
              <pre className="w-full whitespace-pre-wrap p-3 font-mono text-[11.5px] leading-[1.65] text-ink [overflow-wrap:anywhere]">
                {highlighted}
              </pre>
            </div>
          ) : (
            <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3">
              {stats.cards.length === 0 && (
                <div className="rounded-xl border border-dashed border-line p-4 text-center text-[12px] text-ink-3">
                  {preview || showingSent ? '消息列表为空（发送时只包含你输入的内容）' : '正在生成请求预览…'}
                </div>
              )}
              {stats.cards.map((c, i) => (
                <div key={i} className="rounded-xl border border-line bg-surface p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className={cn('font-mono text-[10.5px] font-semibold', c.role === 'SYSTEM' || c.role === 'INSTRUCTIONS' ? 'text-warn' : 'text-ink-2')}>
                        {c.role}
                      </span>
                      {c.tag && <span className="text-[10px] text-ink-3">· {c.tag}</span>}
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="font-mono text-[10px] text-ink-3">{c.text.length} 字</span>
                      <CopyButton text={c.text} />
                    </div>
                  </div>
                  <div className="mt-1.5 max-h-[220px] overflow-y-auto whitespace-pre-wrap text-[12px] leading-5 text-ink [overflow-wrap:anywhere]">
                    {c.text}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex shrink-0 items-center gap-1.5 border-t border-line bg-surface px-3.5 py-2 text-[11px] text-ink-3">
        <Lock size={11} className="shrink-0 text-mint" />
        <span className="truncate">
          {providerName ? `中转站：${providerName} · ` : ''}API Key 仅在请求头携带，不在此展示
        </span>
      </div>
    </aside>
  )
}
