import { useEffect, useMemo, useRef, useState } from 'react'
import { Braces, PanelLeft, ShieldCheck, SlidersHorizontal } from 'lucide-react'
import { toast } from 'sonner'
import type { Conversation } from '@shared/types'
import { useApp } from '@/state/store'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle
} from '@/components/ui/dialog'
import {
  Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue
} from '@/components/ui/select'
import { PromptBox } from '@/components/lucian/PromptBox'
import { MessageList } from './MessageList'
import { Inspector } from './Inspector'

function ConvSettingsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const conv = useApp((s) => s.conv)
  const updateConv = useApp((s) => s.updateConv)
  const [systemPrompt, setSystemPrompt] = useState('')
  const [temperature, setTemperature] = useState('')
  const [maxTokens, setMaxTokens] = useState('')
  const [topP, setTopP] = useState('')

  useEffect(() => {
    if (open && conv) {
      setSystemPrompt(conv.systemPrompt)
      setTemperature(conv.temperature?.toString() ?? '')
      setMaxTokens(conv.maxTokens?.toString() ?? '')
      setTopP(conv.topP?.toString() ?? '')
    }
  }, [open, conv?.id])

  const num = (s: string): number | null => {
    const t = s.trim()
    if (!t) return null
    const n = Number(t)
    return Number.isFinite(n) ? n : null
  }

  const save = async () => {
    await updateConv({
      systemPrompt,
      temperature: num(temperature),
      maxTokens: num(maxTokens),
      topP: num(topP)
    })
    onOpenChange(false)
    toast.success('会话设置已保存')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>会话设置</DialogTitle>
          <DialogDescription>
            这里写什么就发送什么。留空 = 不发送任何 System Prompt，绝无隐藏注入。
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="sys">系统提示词（System Prompt）</Label>
              <div className="flex items-center gap-2">
                <span className={cn('text-[11px]', systemPrompt.trim() ? 'text-accent-2' : 'text-mint')}>
                  {systemPrompt.trim() ? '1 条自定义 System' : '0 条 System · 纯净'}
                </span>
                {systemPrompt && (
                  <Button type="button" variant="ghost" size="sm" className="h-6 px-2 text-[11px]" onClick={() => setSystemPrompt('')}>
                    清空
                  </Button>
                )}
              </div>
            </div>
            <Textarea
              id="sys"
              rows={6}
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              placeholder="留空则不发送 system 消息…"
              className="font-mono text-[13px] leading-6"
            />
          </div>
          <div className="grid grid-cols-3 gap-3 max-[480px]:grid-cols-1">
            <div className="space-y-1.5">
              <Label htmlFor="temp">Temperature</Label>
              <Input id="temp" type="number" step="0.1" min="0" max="2" value={temperature} onChange={(e) => setTemperature(e.target.value)} placeholder="默认" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="maxtok">最大 Tokens</Label>
              <Input id="maxtok" type="number" min="1" value={maxTokens} onChange={(e) => setMaxTokens(e.target.value)} placeholder="默认" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="topp">Top P</Label>
              <Input id="topp" type="number" step="0.05" min="0" max="1" value={topP} onChange={(e) => setTopP(e.target.value)} placeholder="默认" />
            </div>
          </div>
          <div className="flex items-start gap-2 rounded-xl border border-line bg-surface-2 p-3 text-[12px] leading-5 text-ink-2">
            <ShieldCheck size={15} className="mt-0.5 shrink-0 text-mint" />
            <span>参数留空 = 请求体不包含该字段（部分 GPT / Codex 推理模型不支持 temperature）。Responses 格式下 System 会原样映射为 instructions。</span>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>取消</Button>
          <Button onClick={() => void save()}>保存</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function ChatView({
  onToggleSidebar,
  sidebarOpen
}: {
  onToggleSidebar: () => void
  sidebarOpen: boolean
}): React.ReactElement {
  const conv = useApp((s) => s.conv)
  const providers = useApp((s) => s.providers)
  const streaming = useApp((s) => s.streaming)
  const settings = useApp((s) => s.settings)
  const appInfo = useApp((s) => s.appInfo)
  const inspectorOpen = useApp((s) => s.inspectorOpen)
  const toggleInspector = useApp((s) => s.toggleInspector)
  const updateConv = useApp((s) => s.updateConv)
  const stop = useApp((s) => s.stop)
  const setSettingsOpen = useApp((s) => s.setSettingsOpen)

  const [convSettingsOpen, setConvSettingsOpen] = useState(false)
  const [manualOpen, setManualOpen] = useState(false)
  const [manualModel, setManualModel] = useState('')
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const nowRef = useRef(Date.now())

  const draftKey = conv?.id ?? '__draft_new__'
  const draft = drafts[draftKey] ?? ''
  const setDraft = (value: string): void => {
    setDrafts((prev) => ({ ...prev, [draftKey]: value }))
  }

  const fallback = providers.find((p) => p.models.length > 0)
  const providerId = conv?.providerId ?? fallback?.id ?? null
  const targetProvider = providers.find((p) => p.id === providerId)
  const model = conv?.model ?? targetProvider?.models[0] ?? null
  const selectValue = providerId && model ? `${providerId}::${model}` : undefined

  const effectiveConv = useMemo<Conversation | null>(() => {
    if (conv) {
      return conv.providerId && conv.model ? conv : { ...conv, providerId, model }
    }
    if (!providerId || !model) return null
    const now = nowRef.current
    return {
      id: '__preview__',
      title: '新会话',
      providerId,
      model,
      systemPrompt: '',
      temperature: null,
      maxTokens: null,
      topP: null,
      messages: [],
      createdAt: now,
      updatedAt: now
    }
  }, [conv, providerId, model])

  const paramParts: string[] = []
  if (conv?.temperature != null) paramParts.push(`T ${conv.temperature}`)
  if (conv?.maxTokens != null) paramParts.push(`${conv.maxTokens} tok`)
  if (conv?.topP != null) paramParts.push(`P ${conv.topP}`)
  const paramSummary = paramParts.length > 0 ? paramParts.join(' · ') : null

  const onModelChange = async (v: string) => {
    if (v === '__manual__') {
      setManualModel('')
      setManualOpen(true)
      return
    }
    const idx = v.indexOf('::')
    const pid = v.slice(0, idx)
    const m = v.slice(idx + 2)
    if (conv) {
      await updateConv({ providerId: pid, model: m })
    } else {
      const c = await window.api.createConversation({ providerId: pid, model: m })
      await useApp.getState().refreshMetas()
      useApp.setState({ conv: c, lastRequest: null })
    }
  }

  const saveManual = async () => {
    const m = manualModel.trim()
    if (!m) return
    const pid = providerId ?? providers[0]?.id
    if (!pid) return
    if (conv) await updateConv({ providerId: pid, model: m })
    else {
      const c = await window.api.createConversation({ providerId: pid, model: m })
      await useApp.getState().refreshMetas()
      useApp.setState({ conv: c, lastRequest: null })
    }
    setManualOpen(false)
    toast.success(`已使用模型 ${m}`)
  }

  const openConvSettings = async (): Promise<void> => {
    if (useApp.getState().conv) {
      setConvSettingsOpen(true)
      return
    }
    if (!providerId) {
      setSettingsOpen(true, 'providers')
      return
    }
    const c = await window.api.createConversation({ providerId, model })
    await useApp.getState().refreshMetas()
    useApp.setState({ conv: c, lastRequest: null })
    setConvSettingsOpen(true)
  }

  const handleSend = async (text: string): Promise<void> => {
    const st = useApp.getState()
    let current = st.conv
    if (!current) {
      current = await window.api.createConversation({ providerId, model })
      await st.refreshMetas()
      useApp.setState({ conv: current, lastRequest: null })
    } else if (!current.providerId || !current.model) {
      await st.updateConv({
        providerId: current.providerId ?? providerId,
        model: current.model ?? model
      })
    }
    await useApp.getState().send(text)
  }

  return (
    <>
      <header
        className={cn(
          '@container drag flex h-11 shrink-0 items-center gap-2 border-b border-line bg-page px-3',
          appInfo.platform === 'win32' && 'pr-[142px]'
        )}
      >
        <div className="no-drag flex shrink-0 items-center">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 no-drag"
            onClick={onToggleSidebar}
            aria-label={sidebarOpen ? '收起侧边栏' : '展开侧边栏'}
            title="切换侧边栏 (Ctrl+B)"
            data-testid="sidebar-toggle"
          >
            <PanelLeft size={16} />
          </Button>
        </div>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="truncate text-[13px] font-semibold text-ink">
            {conv?.title ?? '新会话'}
          </span>
          {conv && conv.messages.length > 0 && (
            <span className="shrink-0 font-mono text-[11px] text-ink-3 max-[1100px]:hidden">
              {conv.messages.length} 条
            </span>
          )}
        </div>
        <div className="no-drag flex shrink-0 items-center gap-1.5">
          <Select value={selectValue} onValueChange={(v) => void onModelChange(v)}>
            <SelectTrigger className="h-8 w-[176px] min-w-0 text-xs @max-[520px]:w-[140px] @max-[400px]:w-[112px]" aria-label="选择模型" title="选择中转站与模型">
              <SelectValue placeholder="选择中转站模型" />
            </SelectTrigger>
            <SelectContent>
              {providers.map((p) => (
                <SelectGroup key={p.id}>
                  <SelectLabel>{p.name}</SelectLabel>
                  {p.models.map((m) => (
                    <SelectItem key={`${p.id}::${m}`} value={`${p.id}::${m}`}>{m}</SelectItem>
                  ))}
                  {providerId === p.id && model && !p.models.includes(model) && (
                    <SelectItem value={`${p.id}::${model}`}>{model}（手动）</SelectItem>
                  )}
                </SelectGroup>
              ))}
              <SelectItem value="__manual__">手动输入模型名…</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="ghost"
            size="iconSm"
            className="h-8 w-8"
            title="会话设置（System / 参数）"
            aria-label="会话设置"
            data-testid="conv-settings-btn"
            onClick={() => void openConvSettings()}
            disabled={!providerId}
          >
            <SlidersHorizontal size={15} />
          </Button>
          <Button
            variant="outline"
            size="sm"
            className={cn(
              'h-8 gap-1.5 px-2 text-xs @min-[440px]:px-2.5',
              inspectorOpen && 'border-accent/30 bg-accent-soft text-accent-2 hover:bg-accent-soft hover:text-accent-2'
            )}
            title="请求检查器：实时预览与实际发送的 JSON (Ctrl+J)"
            aria-pressed={inspectorOpen}
            data-testid="inspector-toggle"
            onClick={toggleInspector}
          >
            <Braces />
            <span className="hidden @min-[440px]:inline">请求预览</span>
          </Button>
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1 bg-page">
        <div className="flex min-w-0 flex-1 flex-col">
          <MessageList
            onPickSuggestion={(t) => {
              setDraft(t)
              requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>('.u452-ta')?.focus())
            }}
          />
          <div className="shrink-0 px-5 pb-3.5 pt-2 max-[640px]:px-3">
            <div className="mx-auto w-full max-w-[740px]">
              <PromptBox
                value={draft}
                onChange={setDraft}
                streaming={!!streaming}
                disabled={!providerId || !model}
                sendOnEnter={settings.sendOnEnter}
                systemActive={!!conv?.systemPrompt.trim()}
                paramSummary={paramSummary}
                onSend={(t) => void handleSend(t)}
                onStop={stop}
                onOpenConvSettings={() => void openConvSettings()}
              />
              <p className="mt-2 text-center text-[11px] text-ink-3">
                只发送你写的内容 · 会话相互隔离 ·{' '}
                <button
                  type="button"
                  className="cursor-pointer text-accent-2 hover:underline"
                  onClick={toggleInspector}
                >
                  核验请求内容
                </button>
              </p>
            </div>
          </div>
        </div>
        <Inspector
          draftText={draft}
          effectiveConv={effectiveConv}
          onOpenConvSettings={() => void openConvSettings()}
        />
      </div>

      <ConvSettingsDialog open={convSettingsOpen} onOpenChange={setConvSettingsOpen} />

      <Dialog open={manualOpen} onOpenChange={setManualOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>手动输入模型名</DialogTitle>
            <DialogDescription>用于中转站未列出模型的情况，将使用当前选中的中转站。</DialogDescription>
          </DialogHeader>
          <Label htmlFor="manual-model-input" className="sr-only">模型名称</Label>
          <Input
            id="manual-model-input"
            value={manualModel}
            onChange={(e) => setManualModel(e.target.value)}
            placeholder="例如 gpt-5.2"
            autoFocus
            onKeyDown={(e) => { if (e.key === 'Enter') void saveManual() }}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setManualOpen(false)}>取消</Button>
            <Button onClick={() => void saveManual()} disabled={!manualModel.trim()}>确定</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
