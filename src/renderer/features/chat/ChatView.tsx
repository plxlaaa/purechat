import { useEffect, useState } from 'react'
import { Braces, SlidersHorizontal } from 'lucide-react'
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
import { toast } from 'sonner'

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
            纯净承诺：这里写什么就发送什么。留空 = 不发送任何 system prompt，绝无隐藏注入。
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="sys">系统提示词（System Prompt）</Label>
            <Textarea
              id="sys"
              rows={6}
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              placeholder="留空则不发送 system 消息…"
              className="font-mono text-[13px]"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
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
          <p className="text-[12px] text-ink-3">参数留空 = 不发送该参数（部分推理模型不支持 temperature 等参数）。</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>取消</Button>
          <Button onClick={() => void save()}>保存</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function ChatView(): React.ReactElement {
  const conv = useApp((s) => s.conv)
  const providers = useApp((s) => s.providers)
  const streaming = useApp((s) => s.streaming)
  const settings = useApp((s) => s.settings)
  const appInfo = useApp((s) => s.appInfo)
  const inspectorOpen = useApp((s) => s.inspectorOpen)
  const toggleInspector = useApp((s) => s.toggleInspector)
  const updateConv = useApp((s) => s.updateConv)
  const send = useApp((s) => s.send)
  const stop = useApp((s) => s.stop)
  const setSettingsOpen = useApp((s) => s.setSettingsOpen)

  const [convSettingsOpen, setConvSettingsOpen] = useState(false)
  const [manualOpen, setManualOpen] = useState(false)
  const [manualModel, setManualModel] = useState('')

  const fallback = providers.find((p) => p.models.length > 0)
  const providerId = conv?.providerId ?? fallback?.id ?? null
  const model = conv?.model ?? fallback?.models[0] ?? null
  const selectValue = providerId && model ? `${providerId}::${model}` : undefined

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
      useApp.setState({ conv: c })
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
      useApp.setState({ conv: c })
    }
    setManualOpen(false)
    toast.success(`已使用模型 ${m}`)
  }

  return (
    <>
      <header
        className={cn(
          'drag flex h-11 shrink-0 items-center gap-2 border-b border-line px-4',
          appInfo.platform === 'win32' && 'pr-[150px]'
        )}
      >
        <div className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] font-semibold text-ink">
            {conv?.title ?? '新会话'}
          </span>
        </div>
        <div className="no-drag flex items-center gap-1.5">
          <Select value={selectValue} onValueChange={(v) => void onModelChange(v)}>
            <SelectTrigger className="w-[220px]" aria-label="选择模型">
              <SelectValue placeholder="选择中转站模型" />
            </SelectTrigger>
            <SelectContent>
              {providers.map((p) => (
                <SelectGroup key={p.id}>
                  <SelectLabel>{p.name}</SelectLabel>
                  {p.models.map((m) => (
                    <SelectItem key={`${p.id}::${m}`} value={`${p.id}::${m}`}>{m}</SelectItem>
                  ))}
                  {conv?.providerId === p.id && conv.model && !p.models.includes(conv.model) && (
                    <SelectItem value={`${p.id}::${conv.model}`}>{conv.model}（手动）</SelectItem>
                  )}
                </SelectGroup>
              ))}
              <SelectItem value="__manual__">✏️ 手动输入模型名…</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="ghost" size="iconSm" title="会话设置（系统提示词 / 参数）"
            onClick={() => setConvSettingsOpen(true)}
            disabled={!conv}
          >
            <SlidersHorizontal size={15} />
          </Button>
          <Button
            variant={inspectorOpen ? 'secondary' : 'ghost'} size="iconSm"
            title="请求检查器：查看实际发送的内容"
            onClick={toggleInspector}
          >
            <Braces size={15} />
          </Button>
        </div>
      </header>

      <MessageList />
      <Inspector />

      <div className="shrink-0 px-6 pb-5 pt-1">
        <div className="mx-auto max-w-3xl">
          <PromptBox
            streaming={!!streaming}
            disabled={!providerId || !model}
            sendOnEnter={settings.sendOnEnter}
            modelLabel={model}
            systemActive={!!conv?.systemPrompt.trim()}
            onSend={(t) => void send(t)}
            onStop={stop}
            onOpenConvSettings={() => {
              if (conv) setConvSettingsOpen(true)
              else toast.info('先发送一条消息或选择模型，即可配置会话')
            }}
          />
          <p className="mt-2 text-center text-[11px] text-ink-3">
            PureChat 只发送你写的内容 · 无隐藏提示词 · 会话相互隔离
          </p>
        </div>
      </div>

      <ConvSettingsDialog open={convSettingsOpen} onOpenChange={setConvSettingsOpen} />

      <Dialog open={manualOpen} onOpenChange={setManualOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>手动输入模型名</DialogTitle>
            <DialogDescription>用于中转站未列出模型的情况，将使用当前选中的中转站。</DialogDescription>
          </DialogHeader>
          <Input value={manualModel} onChange={(e) => setManualModel(e.target.value)} placeholder="例如 gpt-5.2" autoFocus
            onKeyDown={(e) => { if (e.key === 'Enter') void saveManual() }} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setManualOpen(false)}>取消</Button>
            <Button onClick={() => void saveManual()} disabled={!manualModel.trim()}>确定</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
