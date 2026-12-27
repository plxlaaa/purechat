import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { X } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Input } from '@/components/ui/input'

export interface ParamValues {
  temperature: number | null
  maxTokens: number | null
  topP: number | null
}

interface Props {
  value: ParamValues
  onChange: (patch: Partial<ParamValues>) => void
  onOpenConvSettings: () => void
  children: React.ReactNode
}

function pct(v: number, min: number, max: number): CSSProperties {
  return { '--pct': `${Math.max(0, Math.min(100, ((v - min) / (max - min)) * 100))}%` } as CSSProperties
}

export function ParamPopover({ value, onChange, onOpenConvSettings, children }: Props): React.ReactElement {
  const [open, setOpen] = useState(false)
  const [temp, setTemp] = useState(value.temperature ?? 0.7)
  const [topP, setTopP] = useState(value.topP ?? 1)
  const [maxTok, setMaxTok] = useState(value.maxTokens ? String(value.maxTokens) : '')
  const timers = useRef<Record<string, ReturnType<typeof setTimeout> | null>>({})
  const pendingRef = useRef<Partial<ParamValues>>({})

  const flush = useCallback(() => {
    for (const k of Object.keys(timers.current)) {
      const t = timers.current[k]
      if (t) clearTimeout(t)
      timers.current[k] = null
    }
    const p = pendingRef.current
    pendingRef.current = {}
    if (Object.keys(p).length > 0) onChange(p)
  }, [onChange])

  useEffect(() => {
    if (!open) {
      setTemp(value.temperature ?? 0.7)
      setTopP(value.topP ?? 1)
      setMaxTok(value.maxTokens ? String(value.maxTokens) : '')
    }
  }, [open, value.temperature, value.topP, value.maxTokens])

  useEffect(() => () => {
    for (const t of Object.values(timers.current)) if (t) clearTimeout(t)
  }, [])

  const schedule = (key: string, patch: Partial<ParamValues>): void => {
    pendingRef.current = { ...pendingRef.current, ...patch }
    if (timers.current[key]) clearTimeout(timers.current[key])
    timers.current[key] = setTimeout(() => {
      timers.current[key] = null
      flush()
    }, 250)
  }

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        if (!o) flush()
        setOpen(o)
      }}
    >
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align="start" sideOffset={6} className="w-[300px] p-4">
        <div className="flex items-center justify-between">
          <span className="text-[13.5px] font-semibold text-ink">采样参数</span>
          <button
            type="button"
            className="rounded-md px-2 py-1 text-[11.5px] text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink"
            onClick={() => {
              pendingRef.current = {}
              for (const t of Object.values(timers.current)) if (t) clearTimeout(t)
              timers.current = {}
              setTemp(0.7)
              setTopP(1)
              setMaxTok('')
              onChange({ temperature: null, maxTokens: null, topP: null })
            }}
          >
            恢复默认
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-medium text-ink">Temperature</span>
              <span className="flex items-center gap-1.5">
                <span className="font-mono text-[12px] text-ink-2">{value.temperature === null ? '默认' : temp.toFixed(1)}</span>
                {value.temperature !== null && (
                  <button
                    type="button"
                    aria-label="重置 Temperature"
                    className="rounded p-0.5 text-ink-3 hover:bg-surface-2 hover:text-ink"
                    onClick={() => { setTemp(0.7); flush(); onChange({ temperature: null }) }}
                  >
                    <X size={11} />
                  </button>
                )}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={2}
              step={0.1}
              aria-label="Temperature 滑块"
              className="pc-range w-full"
              style={pct(temp, 0, 2)}
              value={temp}
              onChange={(e) => {
                const v = Number(e.target.value)
                setTemp(v)
                schedule('temperature', { temperature: v })
              }}
            />
            <div className="mt-1 flex justify-between text-[10.5px] text-ink-3">
              <span>0 精确</span><span>2 发散</span>
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-medium text-ink">Top P</span>
              <span className="flex items-center gap-1.5">
                <span className="font-mono text-[12px] text-ink-2">{value.topP === null ? '默认' : topP.toFixed(2)}</span>
                {value.topP !== null && (
                  <button
                    type="button"
                    aria-label="重置 Top P"
                    className="rounded p-0.5 text-ink-3 hover:bg-surface-2 hover:text-ink"
                    onClick={() => { setTopP(1); flush(); onChange({ topP: null }) }}
                  >
                    <X size={11} />
                  </button>
                )}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              aria-label="Top P 滑块"
              className="pc-range w-full"
              style={pct(topP, 0, 1)}
              value={topP}
              onChange={(e) => {
                const v = Number(e.target.value)
                setTopP(v)
                schedule('topP', { topP: v })
              }}
            />
            <div className="mt-1 flex justify-between text-[10.5px] text-ink-3">
              <span>0 集中</span><span>1 全部候选</span>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-medium text-ink">最大 Tokens</span>
              {value.maxTokens !== null && (
                <button
                  type="button"
                  className="text-[11px] text-ink-3 hover:text-ink"
                  onClick={() => { setMaxTok(''); flush(); onChange({ maxTokens: null }) }}
                >
                  用默认
                </button>
              )}
            </div>
            <Input
              type="number"
              min={1}
              max={200000}
              placeholder="默认（不限制）"
              aria-label="最大 Tokens"
              className="h-8 font-mono text-xs"
              value={maxTok}
              onChange={(e) => {
                const raw = e.target.value
                setMaxTok(raw)
                const n = Math.floor(Number(raw))
                schedule('maxTokens', { maxTokens: raw.trim() && Number.isFinite(n) && n > 0 ? n : null })
              }}
            />
          </div>
        </div>

        <div className="mt-4 border-t border-line pt-2.5">
          <button
            type="button"
            className="w-full rounded-lg px-2 py-1.5 text-left text-[12px] text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink"
            onClick={() => {
              flush()
              setOpen(false)
              onOpenConvSettings()
            }}
          >
            编辑 System 提示词与完整参数
          </button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
