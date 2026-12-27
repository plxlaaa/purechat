/* Ported from lucian-uxui-prompt 008-copy-to-check (MIT) © 2026 Seokwoooo */
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

interface Props {
  text: string
  className?: string
  label?: string
  showLabel?: boolean
}

export function CopyButton({ text, className, label = '复制', showLabel = false }: Props): React.ReactElement {
  const [ok, setOk] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(text)
      setOk(true)
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => setOk(false), 1600)
    } catch {
      /* clipboard unavailable */
    }
  }

  if (showLabel) {
    return (
      <button
        type="button"
        className={cn('u008 u008-wide', ok && 'is-ok', className)}
        onClick={() => void copy()}
        aria-label={label}
        title={label}
      >
        {ok ? (
          <svg className="u008-inline u008-check-inline" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3 8.5 6.5 12 13 4.5" />
          </svg>
        ) : (
          <svg className="u008-inline" viewBox="0 0 16 16" aria-hidden="true">
            <rect x="5.5" y="5.5" width="8" height="8" rx="2" />
            <path d="M10.5 5.5v-2a2 2 0 0 0-2-2h-5a2 2 0 0 0-2 2v5a2 2 0 0 0 2 2h2" />
          </svg>
        )}
        <span>{ok ? '已复制' : label}</span>
      </button>
    )
  }

  return (
    <button type="button" className={cn('u008', ok && 'is-ok', className)} onClick={() => void copy()} aria-label={label} title={label}>
      <svg className="u008-copy" viewBox="0 0 16 16" aria-hidden="true">
        <rect x="5.5" y="5.5" width="8" height="8" rx="2" />
        <path d="M10.5 5.5v-2a2 2 0 0 0-2-2h-5a2 2 0 0 0-2 2v5a2 2 0 0 0 2 2h2" />
      </svg>
      <svg className="u008-check" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M3 8.5 6.5 12 13 4.5" />
      </svg>
    </button>
  )
}
