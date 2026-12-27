import { useMemo, useState } from 'react'
import { Check, ChevronDown, Pencil, Search, Server } from 'lucide-react'
import type { ApiFormat } from '@shared/types'
import { cn } from '@/lib/utils'
import { useApp } from '@/state/store'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

function fmtBadge(f: ApiFormat): string {
  return f === 'auto' ? 'auto' : f === 'chat' ? 'Chat' : 'Responses'
}

export function ModelPicker({
  providerId,
  model,
  onSelect,
  onManual
}: {
  providerId: string | null
  model: string | null
  onSelect: (providerId: string, model: string) => Promise<void> | void
  onManual: () => void
}): React.ReactElement {
  const providers = useApp((s) => s.providers)
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')

  const filtered = useMemo(() => {
    const kw = q.trim().toLowerCase()
    return providers
      .map((p) => ({
        provider: p,
        models: kw ? p.models.filter((m) => m.toLowerCase().includes(kw) || p.name.toLowerCase().includes(kw)) : p.models
      }))
      .filter((g) => g.models.length > 0 || (kw && g.provider.name.toLowerCase().includes(kw)))
  }, [providers, q])

  const exactManual = useMemo(() => {
    const kw = q.trim()
    if (!kw || !providers.length) return false
    return !providers.some((p) => p.models.some((m) => m.toLowerCase() === kw.toLowerCase()))
  }, [q, providers])

  const choose = (pid: string, m: string): void => {
    void onSelect(pid, m)
    setOpen(false)
    setQ('')
  }

  const targetPid = providerId ?? providers[0]?.id ?? null

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (!o) setQ('')
      }}
    >
      <PopoverTrigger
        type="button"
        aria-label="选择模型"
        title="切换中转站与模型"
        className="group flex h-9 max-w-[240px] items-center gap-1.5 rounded-xl px-2.5 text-[15px] font-medium text-ink transition-colors hover:bg-surface-2 data-[state=open]:bg-surface-2"
      >
        <span className="truncate">{model ?? '选择模型'}</span>
        <ChevronDown size={14} className="shrink-0 text-ink-3 transition-transform group-data-[state=open]:rotate-180" />
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={6} className="w-[300px] p-1.5">
        <div className="flex h-8 items-center gap-2 rounded-lg bg-surface-2 px-2.5">
          <Search size={13} className="shrink-0 text-ink-3" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="搜索模型…"
            aria-label="搜索模型"
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.keyCode === 229) return
              if (exactManual && targetPid) choose(targetPid, q.trim())
              else {
                for (const g of filtered) {
                  if (g.models[0]) {
                    choose(g.provider.id, g.models[0])
                    break
                  }
                }
              }
            }}
            className="w-full bg-transparent text-[13px] text-ink outline-none placeholder:text-ink-3"
          />
        </div>

        <div className="mt-1 max-h-[280px] overflow-y-auto py-0.5">
          {providers.length === 0 && (
            <div className="px-3 py-6 text-center text-[12.5px] text-ink-3">请先添加中转站</div>
          )}
          {providers.length > 0 && filtered.length === 0 && !exactManual && (
            <div className="px-3 py-5 text-center text-[12.5px] text-ink-3">没有匹配的模型</div>
          )}
          {filtered.map(({ provider: p, models }) => (
            <div key={p.id} className="mb-1 last:mb-0">
              <div className="flex items-center justify-between px-2.5 pb-1 pt-1.5 text-[11px] text-ink-3">
                <span className="truncate font-medium">{p.name}</span>
                <span className="ml-2 shrink-0 rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-ink-3">{fmtBadge(p.format)}</span>
              </div>
              {models.map((m) => {
                const active = providerId === p.id && model === m
                return (
                  <button
                    key={`${p.id}:${m}`}
                    type="button"
                    className={cn(
                      'flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-surface-2',
                      active && 'bg-surface-2'
                    )}
                    onClick={() => choose(p.id, m)}
                  >
                    <span className="truncate font-mono text-[12.5px] text-ink">{m}</span>
                    {active && <Check size={15} className="shrink-0 text-ink" />}
                  </button>
                )
              })}
              {p.id === providerId && model && !p.models.includes(model) && !q.trim() && (
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-2 rounded-xl bg-surface-2 px-2.5 py-2 text-left"
                  onClick={() => choose(p.id, model)}
                >
                  <span className="truncate font-mono text-[12.5px] text-ink">{model}（手动）</span>
                  <Check size={15} className="shrink-0 text-ink" />
                </button>
              )}
            </div>
          ))}
          {exactManual && targetPid && (
            <button
              type="button"
              className="mt-1 flex w-full items-center gap-2 rounded-xl bg-surface-2 px-2.5 py-2 text-left text-[12.5px] text-ink transition-colors hover:bg-surface-3"
              onClick={() => choose(targetPid, q.trim())}
            >
              <span className="truncate">使用「<span className="font-mono">{q.trim()}</span>」作为模型名</span>
            </button>
          )}
        </div>

        <div className="mt-1 border-t border-line pt-1">
          <button
            type="button"
            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink"
            onClick={() => { setOpen(false); setQ(''); onManual() }}
          >
            <Pencil size={14} className="text-ink-3" /> 手动输入模型名…
          </button>
          <button
            type="button"
            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink"
            onClick={() => { setOpen(false); setQ(''); useApp.getState().setSettingsOpen(true, 'providers') }}
          >
            <Server size={14} className="text-ink-3" /> 管理中转站…
          </button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
