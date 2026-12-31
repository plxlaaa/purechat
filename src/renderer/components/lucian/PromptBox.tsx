/* Ported from lucian-uxui-prompt 452-ai-prompt-box (MIT) © 2026 Seokwoooo */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Paperclip, ShieldCheck, SlidersHorizontal } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { ParamPopover, type ParamValues } from '@/features/chat/ParamPopover'

interface Props {
  value: string
  streaming: boolean
  disabled: boolean
  sendOnEnter: boolean
  systemActive: boolean
  mode?: 'agent' | 'chat'
  paramSummary?: string
  paramsValue?: ParamValues
  onChange: (v: string) => void
  onSend: (text: string) => void
  onStop: () => void
  onOpenConvSettings: () => void
  onParamsChange?: (patch: Partial<ParamValues>) => void
}

export function PromptBox({
  value,
  streaming,
  disabled,
  sendOnEnter,
  systemActive,
  mode = 'chat',
  paramSummary,
  paramsValue,
  onChange,
  onSend,
  onStop,
  onOpenConvSettings,
  onParamsChange
}: Props): React.ReactElement {
  const taRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const valueRef = useRef(value)
  valueRef.current = value
  const [dragging, setDragging] = useState(false)

  useLayoutEffect(() => {
    const ta = taRef.current
    if (!ta) return
    ta.style.height = 'auto'
    const h = Math.min(ta.scrollHeight, 200)
    ta.style.height = `${h}px`
    ta.style.overflowY = ta.scrollHeight > 200 ? 'auto' : 'hidden'
  }, [value])

  useEffect(() => {
    const onFocusComposer = (): void => taRef.current?.focus()
    window.addEventListener('purechat:focus-composer', onFocusComposer)
    return () => window.removeEventListener('purechat:focus-composer', onFocusComposer)
  }, [])

  const handleSend = (): void => {
    const text = value.trim()
    if (!text || streaming || disabled) return
    onChange('')
    onSend(text)
    requestAnimationFrame(() => taRef.current?.focus())
  }

  const insertText = (snippet: string): void => {
    const ta = taRef.current
    const cur = valueRef.current
    const start = ta ? ta.selectionStart : cur.length
    const end = ta ? ta.selectionEnd : cur.length
    const before = cur.slice(0, start)
    const after = cur.slice(end)
    const lead = before && !before.endsWith('\n') ? '\n\n' : ''
    const tail = after && !after.startsWith('\n') ? '\n\n' : after ? '\n' : ''
    const inserted = `${lead}${snippet}${tail}`
    const next = before + inserted + after
    const caret = (before + inserted).length
    onChange(next)
    requestAnimationFrame(() => {
      const el = taRef.current
      if (!el) return
      el.focus()
      el.setSelectionRange(caret, caret)
    })
  }

  const readFiles = async (files: FileList | File[] | null): Promise<void> => {
    if (!files || files.length === 0) return
    const list = Array.from(files).slice(0, 4)
    if (Array.from(files).length > 4) toast.info('一次最多附加 4 个文件，已取前 4 个')
    const blocks: string[] = []
    for (const file of list) {
      if (file.size > 256 * 1024) {
        toast.error(`「${file.name}」超过 256 KB，已跳过（请只附加纯文本）`)
        continue
      }
      try {
        const content = await file.text()
        if (content.includes('\0')) {
          toast.error(`「${file.name}」看起来是二进制文件，已跳过`)
          continue
        }
        const ext = file.name.includes('.') ? file.name.split('.').pop() ?? '' : ''
        const fence = content.includes('```') ? '````' : '```'
        blocks.push(`附件：${file.name}\n${fence}${ext}\n${content.trim()}\n${fence}`)
      } catch {
        toast.error(`读取「${file.name}」失败`)
      }
    }
    if (blocks.length > 0) insertText(blocks.join('\n\n'))
  }

  const paramChip = (
    <button
      type="button"
      className="u452-chip"
      title="调整 Temperature、Top P、最大 Tokens"
    >
      <SlidersHorizontal size={13} className="shrink-0" />
      <span>{paramSummary || '默认参数'}</span>
    </button>
  )

  return (
    <div className={cn('u452', streaming && 'is-gen', dragging && 'is-drag')}>
      <div
        className="u452-box"
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) {
            e.preventDefault()
            setDragging(true)
          }
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false)
        }}
        onDrop={(e) => {
          if (e.dataTransfer.files.length > 0) {
            e.preventDefault()
            setDragging(false)
            void readFiles(e.dataTransfer.files)
          }
        }}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('button, [role="dialog"]')) return
          taRef.current?.focus()
        }}
      >
        <textarea
          ref={taRef}
          className="u452-ta"
          rows={1}
          value={value}
          placeholder={disabled ? '请先选择中转站与模型' : '输入消息'}
          aria-label="提示词输入框"
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.shiftKey || e.altKey) return
            if (e.nativeEvent.isComposing || e.keyCode === 229 || e.repeat) return
            if (e.ctrlKey || e.metaKey || sendOnEnter) {
              e.preventDefault()
              handleSend()
            }
          }}
        />
        <div className="u452-bar no-drag" onClick={(e) => e.stopPropagation()}>
          <input
            ref={fileRef}
            type="file"
            multiple
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
            onChange={(e) => {
              void readFiles(e.target.files)
              e.target.value = ''
            }}
          />
          <button
            type="button"
            aria-label="附加文本文件"
            title="附加文本文件（内容以可见原文插入输入框，不隐藏上传）"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink"
            onClick={() => fileRef.current?.click()}
          >
            <Paperclip size={15} />
          </button>

          <button
            type="button"
            className={cn('u452-chip', systemActive && 'u452-sys')}
            onClick={onOpenConvSettings}
            title={systemActive ? '已设置会话 System Prompt（点击编辑）' : '未设置 System Prompt（点击设置）'}
          >
            <ShieldCheck size={13} className={cn('shrink-0', systemActive ? 'text-warn' : 'text-mint')} />
            <span>{mode === 'agent' ? (systemActive ? 'Agent · 追加指令' : 'Agent · 5 工具') : systemActive ? 'System · 已自定义' : '纯净 · 无 System'}</span>
          </button>

          {onParamsChange ? (
            <ParamPopover
              value={paramsValue ?? { temperature: null, maxTokens: null, topP: null }}
              onChange={onParamsChange}
              onOpenConvSettings={onOpenConvSettings}
            >
              {paramChip}
            </ParamPopover>
          ) : (
            <span onClick={onOpenConvSettings} className="inline-flex min-w-0">{paramChip}</span>
          )}

          <div className="min-w-0 flex-1" />

          <button
            type="button"
            className="u452-send"
            aria-label={streaming ? '停止生成' : '发送'}
            title={streaming ? '停止生成' : sendOnEnter ? '发送 (Enter，Shift+Enter 换行)' : '发送 (Ctrl+Enter)'}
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
