import { useEffect, useMemo, useState } from 'react'
import { Braces, Lock, ShieldCheck, X } from 'lucide-react'
import type { Conversation, RequestPreview, ResolvedFormat } from '@shared/types'
import { useApp } from '@/state/store'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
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
    const cls = m[1]
      ? 'text-mint'
      : m[2]
        ? 'text-accent'
        : 'text-warn'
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
        <span className="text-accent-2">{m[2]}</span>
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

  useEffect(() => {
    setFormatOverride(undefined)
    setTab('preview')
  }, [effectiveConv?.id])

  useEffect(() => {
    if (lastRequest) setTab('sent')
  }, [lastRequest])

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

  const jsonText = useMemo(() => JSON.stringify(body, null, 2), [body])
  const highlighted = useMemo(() => highlightJson(jsonText), [jsonText])

  const stats = useMemo(() => {
    const msgs: RoleItem[] = Array.isArray(body.messages) ? (body.messages as RoleItem[]) : []
    const input: RoleItem[] = Array.isArray(body.input) ? (body.input as RoleItem[]) : []
    const systemTexts: string[] = []
    for (const m of msgs) {
      if (m?.role === 'system') systemTexts.push(String(m.content ?? ''))
    }
    if (typeof body.instructions === 'string' && body.instructions.trim()) {
      systemTexts.push(body.instructions)
    }
    const userCount = [...msgs, ...input].filter((m) => m?.role === 'user').length
    const assistantCount = [...msgs, ...input].filter((m) => m?.role === 'assistant').length
    const params: string[] = []
    if (typeof body.temperature === 'number') params.push(`T ${body.temperature}`)
    if (typeof body.max_tokens === 'number') params.push(`max ${body.max_tokens}`)
    if (typeof body.max_output_tokens === 'number') params.push(`max ${body.max_output_tokens}`)
    if (typeof body.top_p === 'number') params.push(`P ${body.top_p}`)
    return {
      systemTexts,
      userCount,
      assistantCount,
      topKeys: Object.keys(body).length,
      params
    }
  }, [body])

  if (!open) return null

  return (
    <aside
      aria-label="请求检查器"
      className="flex w-[360px] shrink-0 flex-col border-l border-line bg-surface max-[1100px]:absolute max-[1100px]:inset-y-0 max-[1100px]:right-0 max-[1100px]:z-20 max-[1100px]:max-w-[92%] max-[1100px]:shadow-2xl"
    >
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-line px-4">
        <Braces size={15} className="shrink-0 text-accent-2" />
        <span className="text-[13px] font-semibold text-ink">请求检查器</span>
        <span
          className={cn(
            'ml-1 inline-flex items-center rounded-md border border-line bg-surface-2 px-1.5 py-0.5 text-[10.5px] font-medium',
            showingSent ? 'text-mint' : 'text-ink-2'
          )}
        >
          {showingSent ? '实际已发送' : '预览 · 尚未发送'}
        </span>
        <div className="flex-1" />
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          aria-label="关闭请求检查器"
          title="关闭 (Ctrl+J)"
          onClick={toggleInspector}
        >
          <X size={15} />
        </Button>
      </div>

      <div className="shrink-0 space-y-2.5 border-b border-line p-3.5">
        <div className="flex h-9 items-center rounded-lg border border-line bg-surface-2 p-1" role="group" aria-label="请求内容来源">
          <button
            type="button"
            aria-pressed={tab === 'preview'}
            onClick={() => setTab('preview')}
            className={cn(
              'h-7 flex-1 cursor-pointer rounded-md text-xs font-medium transition-colors duration-150',
              tab === 'preview'
                ? 'bg-surface text-ink shadow-sm ring-1 ring-line'
                : 'text-ink-2 hover:text-ink'
            )}
          >
            实时预览
          </button>
          <button
            type="button"
            aria-pressed={tab === 'sent'}
            onClick={() => setTab('sent')}
            className={cn(
              'h-7 flex-1 cursor-pointer rounded-md text-xs font-medium transition-colors duration-150',
              tab === 'sent'
                ? 'bg-surface text-ink shadow-sm ring-1 ring-line'
                : 'text-ink-2 hover:text-ink'
            )}
          >
            上次实发
          </button>
        </div>

        {emptySent ? (
          <div className="rounded-xl border border-dashed border-line-2 bg-surface-2/50 px-4 py-5 text-center">
            <div className="text-[13px] font-medium text-ink">还没有已发送的请求</div>
            <p className="mt-1 text-[12px] leading-5 text-ink-2">发送消息后，这里会保留并展示实际发出的完整 JSON。</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => setTab('preview')}>
              查看实时预览
            </Button>
          </div>
        ) : (
          <>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11.5px] font-medium text-ink-2">接口格式</span>
                <span className="font-mono text-[10.5px] text-ink-3">POST</span>
              </div>
              <Select
                value={selectedFormat}
                onValueChange={(v) => setFormatOverride(v as ResolvedFormat)}
                disabled={showingSent}
              >
                <SelectTrigger className="h-8 text-xs" aria-label="接口格式预览">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="chat">Chat Completions (/chat/completions)</SelectItem>
                  <SelectItem value="responses">Responses API (/responses)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="rounded-xl border border-line bg-surface-2/60 p-3">
              <div className="flex items-start gap-2.5">
                <ShieldCheck size={16} className={cn('mt-0.5 shrink-0', stats.systemTexts.length === 0 ? 'text-mint' : 'text-accent-2')} />
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-semibold text-ink">
                    {stats.systemTexts.length === 0 ? '0 条 System 提示词' : `${stats.systemTexts.length} 条 System 提示词`}
                  </div>
                  <div className="mt-0.5 text-[11.5px] text-ink-2">
                    {stats.systemTexts.length === 0 ? '无任何隐藏注入' : '仅来自当前会话设置'}
                  </div>
                </div>
                {!showingSent && (
                  <Button variant="ghost" size="sm" className="h-7 px-2 text-[11.5px]" onClick={onOpenConvSettings}>
                    {stats.systemTexts.length === 0 ? '设置' : '编辑'}
                  </Button>
                )}
              </div>
              {stats.systemTexts.length > 0 && (
                <div className="mt-2 line-clamp-3 rounded-md border border-line bg-surface p-2 font-mono text-[11px] leading-4 text-ink-2">
                  {stats.systemTexts.join('\n')}
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg bg-surface-2 px-2 py-2 text-center">
                <div className="font-mono text-[15px] font-semibold tabular-nums text-ink">{stats.userCount}</div>
                <div className="mt-0.5 text-[11px] text-ink-3">用户消息</div>
              </div>
              <div className="rounded-lg bg-surface-2 px-2 py-2 text-center">
                <div className="font-mono text-[15px] font-semibold tabular-nums text-ink">{stats.assistantCount}</div>
                <div className="mt-0.5 text-[11px] text-ink-3">助手消息</div>
              </div>
              <div className="rounded-lg bg-surface-2 px-2 py-2 text-center">
                <div className="font-mono text-[15px] font-semibold tabular-nums text-ink">{stats.topKeys}</div>
                <div className="mt-0.5 text-[11px] text-ink-3">顶层字段</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {stats.params.length > 0 ? (
                stats.params.map((p) => (
                  <span key={p} className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[10.5px] text-ink-2">
                    {p}
                  </span>
                ))
              ) : (
                <span className="text-[11.5px] text-ink-3">未附加采样参数（使用模型默认）</span>
              )}
            </div>

            <div className="rounded-lg border border-line bg-surface-2/50 px-2.5 py-2">
              <div className="flex items-start gap-2">
                <span className="mt-0.5 shrink-0 rounded border border-line bg-surface px-1 font-mono text-[9.5px] font-semibold leading-4 text-accent-2">POST</span>
                <span className="break-all font-mono text-[11px] leading-4 text-ink-2">{url || '—'}</span>
              </div>
              {!showingSent && preview?.autoFallback && (
                <p className="mt-1.5 text-[10.5px] leading-4 text-ink-3">
                  auto 模式默认先请求 Chat；遇到 404 / 405 时自动回退 Responses（可在上方切换预览）。
                </p>
              )}
            </div>
          </>
        )}
      </div>

      {!emptySent && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center justify-between border-b border-line bg-surface-2/60 px-4 py-1.5">
            <span className="font-mono text-[11px] font-medium text-ink-2">Request Body</span>
            <CopyButton text={jsonText} label="复制 JSON" showLabel />
          </div>
          <div className="min-h-0 flex-1 overflow-auto">
            <pre className="w-full whitespace-pre-wrap break-all p-3.5 font-mono text-[11.5px] leading-[1.6] text-ink">{highlighted}</pre>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 border-t border-line px-4 py-2.5 text-[11px] leading-4 text-ink-3">
            <Lock size={11} className="shrink-0 text-mint" />
            <span className="truncate">
              {providerName ? `中转站：${providerName} · ` : ''}API Key 仅在请求头携带，不在此展示
            </span>
          </div>
        </div>
      )}
    </aside>
  )
}
