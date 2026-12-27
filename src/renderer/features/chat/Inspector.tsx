import { Braces } from 'lucide-react'
import { useApp } from '@/state/store'
import { CopyButton } from '@/components/lucian/CopyButton'

export function Inspector(): React.ReactElement | null {
  const open = useApp((s) => s.inspectorOpen)
  const req = useApp((s) => s.lastRequest)
  if (!open) return null
  return (
    <div className="px-6">
      <div className="mx-auto mb-2 max-w-3xl overflow-hidden rounded-xl border border-line bg-surface-2">
        <div className="flex items-center gap-2 border-b border-line px-3.5 py-2">
          <Braces size={14} className="shrink-0 text-accent" />
          <span className="text-xs font-semibold text-ink">实际发送的请求</span>
          <span className="hidden text-[11px] text-ink-3 sm:inline">这就是全部内容 —— 无任何隐藏提示词</span>
          <div className="flex-1" />
          {req && <CopyButton text={JSON.stringify(req.body, null, 2)} label="复制请求体" />}
        </div>
        {req ? (
          <div className="px-3.5 py-2 font-mono text-[12px]">
            <div className="mb-1 break-all text-ink-3">
              {req.format === 'chat' ? 'Chat Completions' : 'Responses API'} · {req.url}
            </div>
            <pre className="max-h-52 overflow-auto whitespace-pre-wrap text-ink-2">
              {JSON.stringify(req.body, null, 2)}
            </pre>
          </div>
        ) : (
          <div className="px-3.5 py-3 text-xs text-ink-3">
            发送一条消息后，这里会显示实际发出的完整请求体，供你核验。
          </div>
        )}
      </div>
    </div>
  )
}
