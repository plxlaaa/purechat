import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Braces, Code2, Download, Lightbulb, ListChecks, PanelLeft, PenLine,
  ShieldCheck, SlidersHorizontal, SquarePen
} from 'lucide-react'
import { toast } from 'sonner'
import type { Conversation, HarnessMode } from '@shared/types'
import { cn } from '@/lib/utils'
import { defaultTarget, useApp } from '@/state/store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle
} from '@/components/ui/dialog'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { PromptBox } from '@/components/lucian/PromptBox'
import { EmptyState } from '@/components/lucian/EmptyState'
import { MessageList } from './MessageList'
import { Inspector } from './Inspector'
import { ModelPicker } from './ModelPicker'
import type { ParamValues } from './ParamPopover'
import { ModePicker } from './ModePicker'

type ConvParamPatch = {
  systemPrompt: string
  temperature: number | null
  maxTokens: number | null
  topP: number | null
}

function ConvSettingsDialog({
  open,
  onOpenChange,
  value,
  onSave
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  value: Conversation | null
  onSave: (patch: ConvParamPatch) => Promise<void> | void
}): React.ReactElement {
  const [systemPrompt, setSystemPrompt] = useState('')
  const [temperature, setTemperature] = useState('')
  const [maxTokens, setMaxTokens] = useState('')
  const [topP, setTopP] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setSystemPrompt(value?.systemPrompt ?? '')
    setTemperature(value?.temperature != null ? String(value.temperature) : '')
    setMaxTokens(value?.maxTokens != null ? String(value.maxTokens) : '')
    setTopP(value?.topP != null ? String(value.topP) : '')
    // 打开弹窗时快照一次，避免输入时被后台流式更新覆盖
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const parseNum = (raw: string, min: number, max: number): number | null => {
    if (!raw.trim()) return null
    const n = Number(raw)
    if (!Number.isFinite(n) || n < min || n > max) return NaN
    return n
  }

  const save = async (): Promise<void> => {
    const t = parseNum(temperature, 0, 2)
    const mt = parseNum(maxTokens, 1, 200000)
    const tp = parseNum(topP, 0, 1)
    if ([t, mt, tp].some((x) => typeof x === 'number' && Number.isNaN(x))) {
      toast.error('参数超出有效范围：Temperature 0–2，Top P 0–1，最大 Tokens ≥ 1')
      return
    }
    setSaving(true)
    try {
      await onSave({
        systemPrompt,
        temperature: t,
        maxTokens: mt === null ? null : Math.floor(mt),
        topP: tp
      })
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[540px]">
        <DialogTitle>会话参数与 System 提示词</DialogTitle>
        <DialogDescription>
          {value?.mode === 'agent' ? 'Agent 模式会发送可见的内置 harness 指令；这里填写的内容会追加到其后。' : '仅作用于当前会话。System 提示词留空时不会向接口发送任何 System 消息。'}
        </DialogDescription>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="conv-system">System 提示词（可选）</Label>
            <Textarea
              id="conv-system"
              rows={5}
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              placeholder={value?.mode === 'agent' ? '可填写追加指令，例如项目约定、回答风格或边界。' : '留空即 0 条 System 提示词。只有你写在这里的内容才会作为 system 发送。'}
              className="font-mono text-xs leading-5"
            />
            <p className={cn('text-[11.5px]', systemPrompt.trim() ? 'text-warn' : 'text-ink-3')}>
              {systemPrompt.trim()
                ? '当前已自定义 System：每次请求都会携带这条消息'
                : value?.mode === 'agent' ? '使用内置 Agent harness；此处可追加自定义指令' : '当前 0 条 System 提示词，纯净模式'}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 max-[480px]:grid-cols-1">
            <div className="space-y-1.5">
              <Label htmlFor="conv-temp">Temperature</Label>
              <Input
                id="conv-temp"
                type="number"
                step="0.1"
                min="0"
                max="2"
                placeholder="默认"
                value={temperature}
                onChange={(e) => setTemperature(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="conv-maxtok">最大 Tokens</Label>
              <Input
                id="conv-maxtok"
                type="number"
                step="1"
                min="1"
                placeholder="默认"
                value={maxTokens}
                onChange={(e) => setMaxTokens(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="conv-topp">Top P</Label>
              <Input
                id="conv-topp"
                type="number"
                step="0.05"
                min="0"
                max="1"
                placeholder="默认"
                value={topP}
                onChange={(e) => setTopP(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-line bg-surface-2/70 p-3 text-[12px] leading-5 text-ink-2">
            <ShieldCheck size={15} className="mt-0.5 shrink-0 text-mint" />
            <span>{value?.mode === 'agent' ? 'Agent 的内置指令与 5 个工具定义会完整显示在请求检查器中；没有额外隐藏前缀。' : '会话之间上下文完全隔离；除这里填写的 System 外，应用不会注入任何隐藏角色设定或前缀。'}</span>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>取消</Button>
          <Button disabled={saving} onClick={() => void save()}>保存</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const SUGGESTIONS = [
  {
    icon: Code2,
    tag: '编程',
    short: 'Python 快速排序与边界处理',
    prompt: '用 Python 写一个快速排序，处理空列表和重复元素，并说明时间复杂度'
  },
  {
    icon: PenLine,
    tag: '写作',
    short: '润色产品介绍，简洁有力',
    prompt: '帮我润色一段产品介绍，让表达更简洁有力，保留原有事实，不要添加夸张修饰'
  },
  {
    icon: ListChecks,
    tag: '效率',
    short: '整理优先级执行计划',
    prompt: '把一份复杂的任务清单整理成按优先级排序的执行计划，并标出每项的预期产出'
  },
  {
    icon: Lightbulb,
    tag: '学习',
    short: '用生活例子解释量子纠缠',
    prompt: '用通俗的语言和两个生活例子解释量子纠缠，最后给出一个常见误解'
  }
]

const AGENT_SUGGESTIONS = [
  { icon: Code2, tag: '项目理解', short: '查看目录，梳理项目结构与入口', prompt: '查看当前工作目录，阅读关键文件，介绍项目结构、主要入口和开发命令' },
  { icon: ListChecks, tag: '编码助手', short: '检查代码与测试，完成一个小修复', prompt: '检查当前项目的代码和测试，找出一个可以安全修复的问题，修改后运行合适的验证' },
  { icon: PenLine, tag: '文件处理', short: '查找 Markdown 并整理内容', prompt: '查找工作目录中的 Markdown 文件，概括内容并提出一个清晰的文档索引' },
  { icon: Lightbulb, tag: '命令验证', short: '运行合适的测试并汇报结果', prompt: '查看项目已有脚本，选择合适的测试或检查命令运行，并汇报真实结果' }
]

export function ChatView({
  onToggleSidebar,
  sidebarOpen
}: {
  onToggleSidebar: () => void
  sidebarOpen: boolean
}): React.ReactElement {
  const conv = useApp((s) => s.conv)
  const providers = useApp((s) => s.providers)
  const metas = useApp((s) => s.metas)
  const streaming = useApp((s) => s.streaming)
  const settings = useApp((s) => s.settings)
  const inspectorOpen = useApp((s) => s.inspectorOpen)
  const toggleInspector = useApp((s) => s.toggleInspector)
  const updateConv = useApp((s) => s.updateConv)
  const stop = useApp((s) => s.stop)
  const newConversation = useApp((s) => s.newConversation)
  const renameConversation = useApp((s) => s.renameConversation)
  const draftNonce = useApp((s) => s.draftNonce)
  const appInfo = useApp((s) => s.appInfo)

  const draftKey = conv?.id ?? `__new_${draftNonce}__`
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const draft = drafts[draftKey] ?? ''
  const setDraft = (v: string): void => setDrafts((prev) => ({ ...prev, [draftKey]: v }))

  const [draftTarget, setDraftTarget] = useState<{ providerId: string | null; model: string | null } | null>(null)
  const [draftParams, setDraftParams] = useState<ParamValues & { systemPrompt: string; mode: HarnessMode; workspace: string }>({
    systemPrompt: '', temperature: null, maxTokens: null, topP: null,
    mode: settings.defaultMode ?? 'agent', workspace: settings.agentWorkspace ?? ''
  })

  useEffect(() => {
    setDraftTarget(null)
    setDraftParams({ systemPrompt: '', temperature: null, maxTokens: null, topP: null, mode: settings.defaultMode ?? 'agent', workspace: settings.agentWorkspace ?? '' })
  }, [draftNonce])

  const nowRef = useRef(Date.now())
  const def = useMemo(() => defaultTarget(providers, metas), [providers, metas])
  const providerId = conv ? conv.providerId ?? def.providerId : draftTarget?.providerId ?? def.providerId
  const targetProvider = useMemo(
    () => providers.find((p) => p.id === providerId),
    [providers, providerId]
  )
  const model = conv
    ? conv.model ?? targetProvider?.models[0] ?? def.model
    : draftTarget?.model ?? targetProvider?.models[0] ?? def.model

  const draftEffective = conv ? conv.systemPrompt : draftParams.systemPrompt
  const curTemp = conv ? conv.temperature : draftParams.temperature
  const curMaxTok = conv ? conv.maxTokens : draftParams.maxTokens
  const curTopP = conv ? conv.topP : draftParams.topP
  const systemActive = !!draftEffective.trim()
  const mode: HarnessMode = conv ? conv.mode ?? 'chat' : draftParams.mode
  const workspace = (conv ? conv.workspace ?? '' : draftParams.workspace) || settings.agentWorkspace || ''

  const paramSummary = useMemo(() => {
    const parts: string[] = []
    if (curTemp !== null) parts.push(`T ${curTemp}`)
    if (curTopP !== null) parts.push(`P ${curTopP}`)
    if (curMaxTok !== null) parts.push(`max ${curMaxTok}`)
    return parts.length ? parts.join(' · ') : '默认参数'
  }, [curTemp, curTopP, curMaxTok])

  const effectiveConv = useMemo<Conversation | null>(() => {
    if (conv) {
      if (conv.providerId === providerId && conv.model === model) return conv
      return { ...conv, providerId, model }
    }
    if (!providerId || !model) return null
    return {
      id: '__preview__',
      title: '新会话',
      providerId,
      model,
      mode: draftParams.mode,
      workspace: draftParams.workspace || settings.agentWorkspace,
      systemPrompt: draftParams.systemPrompt,
      temperature: draftParams.temperature,
      maxTokens: draftParams.maxTokens,
      topP: draftParams.topP,
      pinned: false,
      messages: [],
      createdAt: nowRef.current,
      updatedAt: nowRef.current
    }
  }, [conv, providerId, model, draftParams, settings.agentWorkspace])

  const settingsDialogValue = useMemo<Conversation | null>(() => {
    if (conv) return { ...conv, providerId, model }
    if (!providerId || !model) return null
    return {
      id: '__draft_settings__',
      title: '新会话',
      providerId,
      model,
      mode: draftParams.mode,
      workspace: draftParams.workspace || settings.agentWorkspace,
      systemPrompt: draftParams.systemPrompt,
      temperature: draftParams.temperature,
      maxTokens: draftParams.maxTokens,
      topP: draftParams.topP,
      messages: [],
      createdAt: nowRef.current,
      updatedAt: nowRef.current
    }
  }, [conv, providerId, model, draftParams, settings.agentWorkspace])

  const [convSettingsOpen, setConvSettingsOpen] = useState(false)
  const [manualOpen, setManualOpen] = useState(false)
  const [manualModel, setManualModel] = useState('')
  const [renaming, setRenaming] = useState(false)
  const [renameVal, setRenameVal] = useState('')

  const handleSelectModel = async (pid: string, m: string): Promise<void> => {
    if (useApp.getState().conv) await updateConv({ providerId: pid, model: m })
    else setDraftTarget({ providerId: pid, model: m })
  }

  const handleParamsChange = (patch: Partial<ParamValues>): void => {
    if (useApp.getState().conv) {
      void updateConv(patch)
    } else {
      setDraftParams((prev) => ({ ...prev, ...patch }))
    }
  }

  const handleOpenConvSettings = (): void => setConvSettingsOpen(true)

  const handleModeChange = (nextMode: HarnessMode): void => {
    if (useApp.getState().conv) void updateConv({ mode: nextMode })
    else setDraftParams((prev) => ({ ...prev, mode: nextMode }))
  }

  const handleChooseWorkspace = async (): Promise<void> => {
    try {
      const selected = await window.api.chooseAgentWorkspace()
      if (!selected) return
      await useApp.getState().saveSettings({ agentWorkspace: selected })
      if (useApp.getState().conv) await updateConv({ workspace: selected, mode: 'agent' })
      else setDraftParams((prev) => ({ ...prev, workspace: selected, mode: 'agent' }))
      toast.success(`Agent 工作目录：${selected}`)
    } catch (e) {
      toast.error(String((e as Error).message ?? e))
    }
  }

  const handleSaveConvSettings = async (patch: ConvParamPatch): Promise<void> => {
    if (useApp.getState().conv) await updateConv(patch)
    else setDraftParams((prev) => ({ ...prev, ...patch }))
  }

  const handleSend = async (text: string): Promise<void> => {
    const st = useApp.getState()
    let current = st.conv
    if (!current) {
      if (!providerId || !model) {
        toast.error('请先选择中转站与模型')
        return
      }
      try {
        current = await window.api.createConversation({ providerId, model, mode: draftParams.mode, workspace: draftParams.workspace || settings.agentWorkspace })
        const hasParams =
          !!draftParams.systemPrompt.trim() ||
          draftParams.temperature !== null ||
          draftParams.maxTokens !== null ||
          draftParams.topP !== null
        if (hasParams) {
          current = await window.api.updateConversation({ ...current, ...draftParams })
        }
        await st.refreshMetas()
        useApp.setState({ conv: current, lastRequest: null })
      } catch (e) {
        toast.error(String((e as Error).message ?? e))
        return
      }
    } else if (!current.providerId || !current.model) {
      if (!providerId || !model) {
        toast.error('请先选择中转站与模型')
        return
      }
      await st.updateConv({ providerId, model })
    }
    await useApp.getState().send(text)
  }

  const exportConv = async (format: 'md' | 'json'): Promise<void> => {
    const cur = useApp.getState().conv
    if (!cur) return
    const r = await window.api.exportConversation(cur.id, format)
    if (r.ok) toast.success(`已导出到 ${r.filePath}`)
    else if (!r.canceled) toast.error(r.message ?? '导出失败')
  }

  const commitRename = (): void => {
    setRenaming(false)
    if (conv && renameVal.trim() && renameVal.trim() !== conv.title) {
      void renameConversation(conv.id, renameVal)
    }
  }

  const saveManual = async (): Promise<void> => {
    const m = manualModel.trim()
    if (!m) return
    const pid = providerId ?? providers[0]?.id
    if (!pid) {
      toast.error('请先添加中转站')
      return
    }
    await handleSelectModel(pid, m)
    setManualOpen(false)
  }

  const isEmpty = !conv || conv.messages.length === 0
  const suggestions = mode === 'agent' ? AGENT_SUGGESTIONS : SUGGESTIONS

  const composer = (
    <PromptBox
      value={draft}
      onChange={setDraft}
      streaming={!!streaming}
      disabled={!providerId || !model}
      sendOnEnter={settings.sendOnEnter}
      systemActive={systemActive}
      mode={mode}
      paramSummary={paramSummary}
      paramsValue={{ temperature: curTemp, maxTokens: curMaxTok, topP: curTopP }}
      onParamsChange={handleParamsChange}
      onSend={(t) => void handleSend(t)}
      onStop={stop}
      onOpenConvSettings={handleOpenConvSettings}
    />
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-page">
      <header
        className={cn(
          'drag @container flex h-12 shrink-0 items-center justify-between gap-2 bg-page pl-2',
          appInfo.platform === 'win32' ? 'pr-[146px]' : 'pr-2'
        )}
      >
        <div className="no-drag flex min-w-0 flex-1 items-center gap-1">
          <Button
            variant="ghost"
            size="iconSm"
            className="h-8 w-8 shrink-0 rounded-lg text-ink-2"
            data-testid="sidebar-toggle"
            aria-label={sidebarOpen ? '收起侧边栏' : '展开侧边栏'}
            title="切换侧边栏 (Ctrl+B)"
            onClick={onToggleSidebar}
          >
            <PanelLeft size={17} strokeWidth={1.7} />
          </Button>
          {!sidebarOpen && (
            <Button
              variant="ghost"
              size="iconSm"
              className="h-8 w-8 shrink-0 rounded-lg text-ink-2"
              aria-label="新聊天"
              title="新聊天 (Ctrl+N)"
              onClick={() => void newConversation()}
            >
              <SquarePen size={17} strokeWidth={1.7} />
            </Button>
          )}

          <ModelPicker
            providerId={providerId}
            model={model}
            onSelect={handleSelectModel}
            onManual={() => { setManualModel(model ?? ''); setManualOpen(true) }}
          />

          <ModePicker
            mode={mode}
            workspace={workspace}
            disabled={!!streaming}
            onModeChange={handleModeChange}
            onChooseWorkspace={() => void handleChooseWorkspace()}
          />

          {conv && conv.messages.length > 0 && (
            <div className="hidden min-w-0 @min-[760px]:block">
              {renaming ? (
                <Input
                  autoFocus
                  value={renameVal}
                  onChange={(e) => setRenameVal(e.target.value)}
                  onBlur={commitRename}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.nativeEvent.isComposing) commitRename()
                    if (e.key === 'Escape') { setRenaming(false); setRenameVal(conv.title) }
                  }}
                  className="h-7 w-[180px] text-xs"
                  aria-label="会话标题"
                />
              ) : (
                <button
                  type="button"
                  title="点击重命名会话"
                  className="max-w-[200px] truncate rounded-lg px-2 py-1 text-[12.5px] text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink"
                  onClick={() => { setRenameVal(conv.title); setRenaming(true) }}
                >
                  {conv.title}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="no-drag flex shrink-0 items-center gap-1">
          <Button
            variant="ghost"
            size="iconSm"
            className={cn('h-8 w-8 rounded-lg text-ink-2', convSettingsOpen && 'bg-surface-2 text-ink')}
            data-testid="conv-settings-btn"
            aria-label="会话设置"
            title="会话参数与 System 提示词"
            onClick={handleOpenConvSettings}
          >
            <SlidersHorizontal size={16} strokeWidth={1.7} />
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="iconSm"
                className="h-8 w-8 rounded-lg text-ink-2"
                aria-label="导出会话"
                title="导出会话"
                disabled={!conv || conv.messages.length === 0}
              >
                <Download size={16} strokeWidth={1.7} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem disabled={!conv || conv.messages.length === 0} onSelect={() => void exportConv('md')}>
                导出 Markdown
              </DropdownMenuItem>
              <DropdownMenuItem disabled={!conv || conv.messages.length === 0} onSelect={() => void exportConv('json')}>
                导出 JSON
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            variant="ghost"
            size="iconSm"
            className={cn('h-8 w-8 rounded-lg text-ink-2', inspectorOpen && 'bg-surface-3 text-ink')}
            data-testid="inspector-toggle"
            aria-pressed={inspectorOpen}
            aria-label="请求预览"
            title="请求预览 (Ctrl+J)"
            onClick={toggleInspector}
          >
            <Braces size={16} strokeWidth={1.7} />
          </Button>
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1 bg-page">
        <div className="flex min-w-0 flex-1 flex-col">
          {isEmpty ? (
            <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-4 pb-[5vh] pt-4">
              <div className="w-full max-w-[768px]">
                <EmptyState
                  title="有什么可以帮忙的？"
                  desc={mode === 'agent' ? '默认 Agent harness · 5 个本机工具 · 写入与命令需你批准' : '0 条内置 System 提示词 · 会话相互隔离 · 请求逐字可核验'}
                />
                <div className="mt-7">{composer}</div>
                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {suggestions.map((s) => (
                    <button
                      key={s.tag}
                      type="button"
                      className="rounded-2xl border border-line bg-surface px-4 py-3 text-left transition-colors hover:bg-surface-2"
                      onClick={() => {
                        setDraft(s.prompt)
                        requestAnimationFrame(() => {
                          window.dispatchEvent(new Event('purechat:focus-composer'))
                        })
                      }}
                    >
                      <span className="flex items-center gap-2">
                        <s.icon size={14} className="shrink-0 text-ink-3" />
                        <span className="text-[13px] font-medium text-ink">{s.tag}</span>
                      </span>
                      <span className="mt-1 block truncate text-[12px] text-ink-3">{s.short}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              <MessageList />
              <div className="shrink-0 px-4 pb-3 pt-1.5 sm:px-6">
                <div className="mx-auto w-full max-w-[768px]">
                  {composer}
                  <p className="mt-2 text-center text-[11px] text-ink-3">
                    {mode === 'agent' ? 'Agent 会自动调用只读工具 · 写入文件与运行命令需逐次批准' : '只发送你写的内容与当前会话历史 · 不含隐藏提示词'}
                  </p>
                </div>
              </div>
            </>
          )}
        </div>

        <Inspector
          draftText={draft}
          effectiveConv={effectiveConv}
          onOpenConvSettings={handleOpenConvSettings}
        />
      </div>

      <ConvSettingsDialog
        open={convSettingsOpen}
        onOpenChange={setConvSettingsOpen}
        value={settingsDialogValue}
        onSave={handleSaveConvSettings}
      />

      <Dialog open={manualOpen} onOpenChange={setManualOpen}>
        <DialogContent className="max-w-[420px]">
          <DialogTitle>手动输入模型名</DialogTitle>
          <DialogDescription>直接填写中转站支持的模型 ID，适用于未出现在模型列表中的模型。</DialogDescription>
          <Input
            autoFocus
            value={manualModel}
            onChange={(e) => setManualModel(e.target.value)}
            placeholder="例如 gpt-5.2-codex"
            className="font-mono"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) void saveManual()
            }}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setManualOpen(false)}>取消</Button>
            <Button disabled={!manualModel.trim()} onClick={() => void saveManual()}>使用此模型</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
