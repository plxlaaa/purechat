/* Ported from lucian-uxui-prompt 452-ai-prompt-box + 005-paper-plane-send (MIT) © 2026 Seokwoooo */
import { useLayoutEffect, useRef, useState } from 'react'
import { ShieldCheck, SlidersHorizontal } from 'lucide-react'
import { cn } from '@/lib/utils'

const PLANE_SVG =
  '<svg viewBox="0 0 28 24"><path d="M1 3 27 12 10 13Z" fill="#2563EB"/><path d="M10 13 27 12 6 22Z" fill="#93C5FD"/><path d="M10 13 27 12 12.5 17Z" fill="#60A5FA"/><path d="M1 3 27 12 10 13Z" fill="none" stroke="#1D4ED8" stroke-width=".8" stroke-linejoin="round"/><path d="M10 13 27 12 6 22Z" fill="none" stroke="#1D4ED8" stroke-width=".8" stroke-linejoin="round"/></svg>'

interface Props {
  value: string
  streaming: boolean
  disabled: boolean
  sendOnEnter: boolean
  systemActive: boolean
  paramSummary?: string | null
  onChange: (value: string) => void
  onSend: (text: string) => void
  onStop: () => void
  onOpenConvSettings: () => void
}

export function PromptBox({
  value,
  streaming,
  disabled,
  sendOnEnter,
  systemActive,
  paramSummary,
  onChange,
  onSend,
  onStop,
  onOpenConvSettings
}: Props): React.ReactElement {
  const [flyText, setFlyText] = useState<string | null>(null)
  const taRef = useRef<HTMLTextAreaElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const sendRef = useRef<HTMLButtonElement>(null)

  useLayoutEffect(() => {
    const ta = taRef.current
    if (!ta) return
    ta.style.height = '24px'
    const h = Math.min(ta.scrollHeight, 192)
    ta.style.height = `${h}px`
    ta.style.overflowY = ta.scrollHeight > 192 ? 'auto' : 'hidden'
  }, [value])

  const launchPlane = (): void => {
    const box = boxRef.current
    const btn = sendRef.current
    if (!box || !btn) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const b = btn.getBoundingClientRect()
    const r = box.getBoundingClientRect()
    const fp = document.createElement('div')
    fp.className = 'u005-fp'
    fp.innerHTML = PLANE_SVG
    fp.style.left = `${b.left - r.left + b.width / 2 - 14}px`
    fp.style.top = `${b.top - r.top + b.height / 2 - 12}px`
    box.appendChild(fp)
    const anim = fp.animate(
      [
        { transform: 'translate(0,0) scale(.75) rotate(0deg)', opacity: 1 },
        { transform: 'translate(36px,-80px) scale(1.15) rotate(-12deg)', opacity: 1, offset: 0.45 },
        { transform: 'translate(110px,-220px) scale(.55) rotate(-28deg)', opacity: 0 }
      ],
      { duration: 880, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'forwards' }
    )
    anim.onfinish = () => fp.remove()
  }

  const handleSend = (): void => {
    const text = value.trim()
    if (!text || streaming || disabled) return
    setFlyText(text)
    onChange('')
    launchPlane()
    onSend(text)
    taRef.current?.focus()
  }

  const hint = sendOnEnter ? 'Enter 发送 · Shift+Enter 换行' : 'Ctrl+Enter 发送 · Enter 换行'

  return (
    <div className={cn('u452', streaming && 'is-gen')}>
      <div className="u452-box" ref={boxRef} onClick={(e) => {
        if ((e.target as HTMLElement).closest('button')) return
        taRef.current?.focus()
      }}>
        <textarea
          ref={taRef}
          className="u452-ta"
          rows={1}
          value={value}
          placeholder={disabled ? '请先在右上角选择中转站模型…' : '输入消息… 每一次请求都可在右侧逐字核验'}
          aria-label="提示词输入框"
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
            if (e.ctrlKey || e.metaKey || sendOnEnter) {
              e.preventDefault()
              handleSend()
            }
          }}
        />
        {flyText && (
          <div className="u452-fly" aria-hidden="true" onAnimationEnd={() => setFlyText(null)}>
            {flyText}
          </div>
        )}
        <div className="u452-bar no-drag" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className={cn('u452-chip', systemActive && 'u452-sys')}
            onClick={onOpenConvSettings}
            title={systemActive ? '已设置会话 System Prompt（点击编辑）' : '未设置 System Prompt（点击设置）'}
          >
            <ShieldCheck size={13} className="shrink-0" />
            <span>{systemActive ? 'System · 已自定义' : '纯净 · 无 System'}</span>
          </button>
          <button
            type="button"
            className="u452-chip"
            onClick={onOpenConvSettings}
            title="会话参数设置"
          >
            <SlidersHorizontal size={13} className="shrink-0" />
            <span>{paramSummary || '默认参数'}</span>
          </button>
          <div className="min-w-0 flex-1" />
          <span className="u452-hint hidden md:inline">{hint}</span>
          <button
            ref={sendRef}
            type="button"
            className="u452-send"
            aria-label={streaming ? '停止生成' : '发送'}
            title={streaming ? '停止生成' : '发送'}
            disabled={!streaming && (disabled || !value.trim())}
            onClick={(e) => {
              e.stopPropagation()
              if (streaming) onStop()
              else handleSend()
            }}
          >
            <svg className="u452-arrow" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" />
            </svg>
            <span className="u452-stopsq" />
          </button>
        </div>
      </div>
    </div>
  )
}
