/* Ported from lucian-uxui-prompt 452-ai-prompt-box + 005-paper-plane-send (MIT) © 2026 Seokwoooo */
import { useLayoutEffect, useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'

const PLANE_SVG =
  '<svg viewBox="0 0 28 24"><path d="M1 3 27 12 10 13Z" fill="#fff"/><path d="M10 13 27 12 6 22Z" fill="#D8E0FF"/><path d="M10 13 27 12 12.5 17Z" fill="#A3B4FF"/><path d="M1 3 27 12 10 13Z" fill="none" stroke="#7B61FF" stroke-width=".8" stroke-linejoin="round"/><path d="M10 13 27 12 6 22Z" fill="none" stroke="#7B61FF" stroke-width=".8" stroke-linejoin="round"/></svg>'

interface Props {
  streaming: boolean
  disabled: boolean
  sendOnEnter: boolean
  modelLabel: string | null
  systemActive: boolean
  onSend: (text: string) => void
  onStop: () => void
  onOpenConvSettings: () => void
}

export function PromptBox({
  streaming, disabled, sendOnEnter, modelLabel, systemActive, onSend, onStop, onOpenConvSettings
}: Props): React.ReactElement {
  const [value, setValue] = useState('')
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
    fp.style.left = `${b.left - r.left + b.width / 2 - 15}px`
    fp.style.top = `${b.top - r.top + b.height / 2 - 13}px`
    box.appendChild(fp)
    const anim = fp.animate(
      [
        { transform: 'translate(0,0) scale(.7) rotate(0deg)', opacity: 1 },
        { transform: 'translate(40px,-90px) scale(1.2) rotate(-12deg)', opacity: 1, offset: 0.45 },
        { transform: 'translate(120px,-240px) scale(.55) rotate(-28deg)', opacity: 0 }
      ],
      { duration: 950, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'forwards' }
    )
    anim.onfinish = () => fp.remove()
  }

  const handleSend = (): void => {
    const text = value.trim()
    if (!text || streaming || disabled) return
    setFlyText(text)
    setValue('')
    launchPlane()
    onSend(text)
    taRef.current?.focus()
  }

  return (
    <div className={cn('u452', streaming && 'is-gen')}>
      <div className="u452-box" ref={boxRef} onClick={() => taRef.current?.focus()}>
        <div className="u452-glow" aria-hidden="true" />
        <textarea
          ref={taRef}
          className="u452-ta"
          rows={1}
          value={value}
          placeholder={disabled ? '请先在顶部选择中转站模型…' : '有什么想问的？Enter 发送，Shift+Enter 换行'}
          aria-label="提示词输入框"
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && sendOnEnter && !e.nativeEvent.isComposing) {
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
        <div className="u452-bar">
          <button type="button" className="u452-md no-drag" onClick={onOpenConvSettings} title="会话设置：系统提示词 / 参数">
            <Sparkles size={13} />
            <span>{modelLabel ?? '选择模型'}</span>
            {systemActive && <span className="u452-sys">System ✓</span>}
          </button>
          <div className="flex-1" />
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
