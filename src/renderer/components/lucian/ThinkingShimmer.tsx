/* Ported from lucian-uxui-prompt 453-thinking-shimmer (MIT) © 2026 Seokwoooo */
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

interface Props {
  live: boolean
  reasoning?: string
}

export function ThinkingShimmer({ live, reasoning }: Props): React.ReactElement | null {
  const [open, setOpen] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const startRef = useRef<number>(0)

  useEffect(() => {
    if (live) {
      startRef.current = Date.now()
      setSeconds(0)
      const t = setInterval(() => setSeconds(Math.round((Date.now() - startRef.current) / 1000)), 1000)
      return () => clearInterval(t)
    }
  }, [live])

  const hasReasoning = !!reasoning?.trim()
  if (!live && !hasReasoning) return null
  const done = !live
  const expandable = hasReasoning

  return (
    <div className={cn('u453', live && 'is-live', done && 'is-done')}>
      <button
        type="button"
        className="u453-h"
        aria-expanded={open}
        onClick={() => expandable && setOpen(!open)}
        style={expandable ? undefined : { cursor: 'default' }}
      >
        <span className="u453-ic" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path d="M12 1.6c.8 5.3 5.1 9.6 10.4 10.4-5.3.8-9.6 5.1-10.4 10.4C11.2 17.1 6.9 12.8 1.6 12 6.9 11.2 11.2 6.9 12 1.6Z" />
          </svg>
        </span>
        <span className="u453-tx">
          <span className="u453-a">思考中…</span>
          <span className="u453-b">{seconds > 0 ? `已思考 ${seconds} 秒` : '已完成思考'}</span>
        </span>
        {expandable && (
          <svg className="u453-cv" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M6 3.5 10.5 8 6 12.5" />
          </svg>
        )}
      </button>
      <div className={cn('u453-pn', open && 'is-open')}>
        <div className="u453-in">
          <div className="u453-ls">{reasoning}</div>
        </div>
      </div>
    </div>
  )
}
