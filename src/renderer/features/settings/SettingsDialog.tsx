import { useEffect, useState } from 'react'
import {
  Check, Download, Eye, EyeOff, KeyRound, Loader2, Pencil, Plus, RefreshCw, Trash2
} from 'lucide-react'
import { toast } from 'sonner'
import type { ApiFormat, Provider } from '@shared/types'
import { useApp } from '@/state/store'
import { cn, newId } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { Logo } from '@/components/Logo'
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle
} from '@/components/ui/alert-dialog'

interface Draft {
  id: string | null
  name: string
  baseUrl: string
  apiKey: string
  format: ApiFormat
  modelsText: string
}
const EMPTY: Draft = { id: null, name: '', baseUrl: '', apiKey: '', format: 'auto', modelsText: '' }

function ProvidersTab(): React.ReactElement {
  const providers = useApp((s) => s.providers)
  const saveProvider = useApp((s) => s.saveProvider)
  const deleteProvider = useApp((s) => s.deleteProvider)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [showKey, setShowKey] = useState(false)
  const [fetching, setFetching] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Provider | null>(null)

  const patch = (p: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...p } : d))

  const fetchModels = async () => {
    if (!draft) return
    if (!draft.baseUrl.trim()) { toast.error('请先填写 Base URL'); return }
    setFetching(true)
    try {
      const models = await window.api.fetchModels({
        name: draft.name, baseUrl: draft.baseUrl, apiKey: draft.apiKey, format: draft.format
      })
      patch({ modelsText: models.join('\n') })
      toast.success(`已拉取 ${models.length} 个模型`)
    } catch (e) {
      toast.error(`拉取失败：${String((e as Error).message ?? e)}（可手动填写模型名）`, { duration: 8000 })
    } finally {
      setFetching(false)
    }
  }

  const save = async () => {
    if (!draft) return
    if (!draft.name.trim() || !draft.baseUrl.trim()) { toast.error('名称和 Base URL 必填'); return }
    const existing = providers.find((p) => p.id === draft.id)
    const models = draft.modelsText.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean)
    await saveProvider({
      id: draft.id ?? newId(),
      name: draft.name.trim(),
      baseUrl: draft.baseUrl.trim(),
      apiKey: draft.apiKey.trim(),
      format: draft.format,
      models: [...new Set(models)],
      createdAt: existing?.createdAt ?? Date.now()
    })
    toast.success('中转站已保存')
    setDraft(null)
  }

  if (draft) {
    return (
      <div className="space-y-3.5">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>名称</Label>
            <Input value={draft.name} onChange={(e) => patch({ name: e.target.value })} placeholder="例如：我的中转站" autoFocus />
          </div>
          <div className="space-y-1.5">
            <Label>接口格式</Label>
            <Select value={draft.format} onValueChange={(v) => patch({ format: v as ApiFormat })}>
              <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">自动探测（推荐）</SelectItem>
                <SelectItem value="chat">Chat Completions (/v1)</SelectItem>
                <SelectItem value="responses">Responses API (/v1)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>Base URL</Label>
          <Input value={draft.baseUrl} onChange={(e) => patch({ baseUrl: e.target.value })} placeholder="https://api.example.com 或 https://api.example.com/v1" className="font-mono text-[13px]" />
        </div>
        <div className="space-y-1.5">
          <Label>API Key</Label>
          <div className="relative">
            <Input
              type={showKey ? 'text' : 'password'}
              value={draft.apiKey}
              onChange={(e) => patch({ apiKey: e.target.value })}
              placeholder="sk-…"
              className="pr-9 font-mono text-[13px]"
            />
            <button
              type="button"
              className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-ink-3 hover:text-ink"
              onClick={() => setShowKey(!showKey)}
              aria-label={showKey ? '隐藏密钥' : '显示密钥'}
            >
              {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
          <p className="text-[11.5px] text-ink-3">密钥仅保存在本机，并使用系统级加密（Windows DPAPI）存储。</p>
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label>模型列表（每行一个）</Label>
            <Button variant="outline" size="sm" onClick={() => void fetchModels()} disabled={fetching}>
              {fetching ? <Loader2 className="animate-spin" /> : <RefreshCw />} 从接口拉取
            </Button>
          </div>
          <Textarea
            rows={5}
            value={draft.modelsText}
            onChange={(e) => patch({ modelsText: e.target.value })}
            placeholder={'gpt-5.2\ngpt-5.1-codex\n…也可在聊天时手动输入模型名'}
            className="font-mono text-[13px]"
          />
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="outline" onClick={() => setDraft(null)}>取消</Button>
          <Button onClick={() => void save()}>保存中转站</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-2.5">
      {providers.length === 0 && (
        <div className="rounded-xl border border-dashed border-line-2 px-4 py-8 text-center text-[13px] text-ink-3">
          还没有中转站。点击下方按钮添加你的第一个 AI 中转站。
        </div>
      )}
      {providers.map((p) => (
        <div key={p.id} className="flex items-center gap-3 rounded-xl border border-line bg-surface-2 px-4 py-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
            <KeyRound size={15} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="truncate text-[13.5px] font-semibold text-ink">{p.name}</span>
              <span className="shrink-0 rounded-md bg-surface-3 px-1.5 py-0.5 text-[10.5px] text-ink-2">
                {p.format === 'auto' ? '自动' : p.format === 'chat' ? 'Chat' : 'Responses'}
              </span>
            </div>
            <div className="mt-0.5 truncate font-mono text-[11.5px] text-ink-3">{p.baseUrl}</div>
            <div className="mt-0.5 text-[11.5px] text-ink-3">
              {p.models.length > 0 ? `${p.models.length} 个模型：${p.models.slice(0, 3).join('、')}${p.models.length > 3 ? '…' : ''}` : '未配置模型（可手动输入）'}
            </div>
          </div>
          <Button variant="ghost" size="iconSm" title="编辑" onClick={() => {
            setDraft({ id: p.id, name: p.name, baseUrl: p.baseUrl, apiKey: p.apiKey, format: p.format, modelsText: p.models.join('\n') })
            setShowKey(false)
          }}>
            <Pencil size={14} />
          </Button>
          <Button variant="ghost" size="iconSm" title="删除" className="text-danger hover:bg-danger/10" onClick={() => setDeleteTarget(p)}>
            <Trash2 size={14} />
          </Button>
        </div>
      ))}
      <Button variant="outline" className="w-full" onClick={() => { setDraft({ ...EMPTY }); setShowKey(false) }}>
        <Plus /> 添加中转站
      </Button>

      <AlertDialog open={deleteTarget !== null} onOpenChange={(o) => { if (!o) setDeleteTarget(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除中转站「{deleteTarget?.name}」？</AlertDialogTitle>
            <AlertDialogDescription>
              删除后，使用该中转站的会话需要重新选择模型。会话记录本身不会被删除。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (deleteTarget) void deleteProvider(deleteTarget.id); setDeleteTarget(null) }}>
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function PreferencesTab(): React.ReactElement {
  const settings = useApp((s) => s.settings)
  const saveSettings = useApp((s) => s.saveSettings)
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[13.5px] font-medium text-ink">主题</div>
          <div className="text-[12px] text-ink-3">左下角的昼夜开关也可以快速切换</div>
        </div>
        <Select value={settings.theme} onValueChange={(v) => void saveSettings({ theme: v as 'light' | 'dark' | 'system' })}>
          <SelectTrigger className="h-9 w-[140px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="system">跟随系统</SelectItem>
            <SelectItem value="light">浅色</SelectItem>
            <SelectItem value="dark">深色</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Separator />
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[13.5px] font-medium text-ink">Enter 发送消息</div>
          <div className="text-[12px] text-ink-3">关闭后 Enter 换行，Ctrl+Enter 仍需手动点发送</div>
        </div>
        <Switch checked={settings.sendOnEnter} onCheckedChange={(c) => void saveSettings({ sendOnEnter: c })} />
      </div>
      <Separator />
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[13.5px] font-medium text-ink">启动时自动检查更新</div>
          <div className="text-[12px] text-ink-3">发现新版本时弹出提示，不会自动下载</div>
        </div>
        <Switch checked={settings.autoCheckUpdate} onCheckedChange={(c) => void saveSettings({ autoCheckUpdate: c })} />
      </div>
    </div>
  )
}

function UpdateTab(): React.ReactElement {
  const appInfo = useApp((s) => s.appInfo)
  const settings = useApp((s) => s.settings)
  const saveSettings = useApp((s) => s.saveSettings)
  const status = useApp((s) => s.updateStatus)
  const [feed, setFeed] = useState(settings.updateFeedUrl)
  useEffect(() => setFeed(settings.updateFeedUrl), [settings.updateFeedUrl])

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-xl border border-line bg-surface-2 px-4 py-3">
        <div>
          <div className="text-[13.5px] font-medium text-ink">当前版本</div>
          <div className="font-mono text-[12px] text-ink-3">v{appInfo.version}{!appInfo.packaged && '（开发模式）'}</div>
        </div>
        <Button onClick={() => void window.api.updater.check()} disabled={status.state === 'checking' || status.state === 'downloading'}>
          {status.state === 'checking' ? <Loader2 className="animate-spin" /> : <RefreshCw />} 检查更新
        </Button>
      </div>

      {status.state === 'available' && (
        <div className="rounded-xl border border-accent/40 bg-accent-soft px-4 py-3">
          <div className="text-[13.5px] font-semibold text-ink">发现新版本 v{status.version}</div>
          <Button size="sm" className="mt-2" onClick={() => void window.api.updater.download()}>
            <Download /> 下载更新
          </Button>
        </div>
      )}
      {status.state === 'downloading' && (
        <div className="rounded-xl border border-line bg-surface-2 px-4 py-3">
          <div className="mb-2 flex items-center justify-between text-[13px] text-ink-2">
            <span>正在下载 v{status.version}…</span>
            <span className="font-mono">{status.percent ?? 0}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-surface-3">
            <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${status.percent ?? 0}%` }} />
          </div>
        </div>
      )}
      {status.state === 'downloaded' && (
        <div className="rounded-xl border border-mint/40 bg-mint/10 px-4 py-3">
          <div className="text-[13.5px] font-semibold text-ink">v{status.version} 已下载完成</div>
          <div className="mt-0.5 text-[12px] text-ink-2">重启应用后自动完成安装（退出时也会自动安装）。</div>
          <Button size="sm" className="mt-2" onClick={() => void window.api.updater.install()}>
            <Check /> 立即重启安装
          </Button>
        </div>
      )}
      {status.state === 'not-available' && (
        <div className="flex items-center gap-2 rounded-xl border border-line bg-surface-2 px-4 py-3 text-[13px] text-ink-2">
          <Check size={15} className="text-mint" /> 已是最新版本
        </div>
      )}
      {status.state === 'error' && (
        <div className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-[13px] text-danger">
          {status.error}
        </div>
      )}

      <Separator />
      <div className="space-y-1.5">
        <Label>更新源地址</Label>
        <div className="flex gap-2">
          <Input value={feed} onChange={(e) => setFeed(e.target.value)} className="font-mono text-[12.5px]" placeholder="https://github.com/owner/repo" />
          <Button variant="outline" onClick={() => { void saveSettings({ updateFeedUrl: feed.trim() }); toast.success('更新地址已保存') }}>
            保存
          </Button>
        </div>
        <p className="text-[11.5px] leading-relaxed text-ink-3">
          支持 GitHub 仓库（自动读取 Releases）或存放 latest.yml 的自定义目录。发布新版本：把安装包、.blockmap 和 latest.yml 上传到 Release 即可。
        </p>
      </div>
    </div>
  )
}

function AboutTab(): React.ReactElement {
  const appInfo = useApp((s) => s.appInfo)
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Logo size={44} />
        <div>
          <div className="text-[15px] font-bold text-ink">PureChat <span className="font-mono text-[12px] font-normal text-ink-3">v{appInfo.version}</span></div>
          <div className="text-[12.5px] text-ink-2">不串提示词的 AI 聊天客户端</div>
        </div>
      </div>
      <div className="rounded-xl border border-line bg-surface-2 px-4 py-3 text-[13px] leading-relaxed text-ink-2">
        <div className="mb-1 font-semibold text-ink">纯净承诺</div>
        · 只发送你自己写的系统提示词（可为空），绝无内置/隐藏注入<br />
        · 会话之间完全隔离，互不携带上下文<br />
        · 请求检查器可随时核验实际发送的完整内容<br />
        · 密钥与会话仅存本机，密钥经系统级加密
      </div>
      <div className="text-[12px] leading-relaxed text-ink-3">
        技术：Electron · React · Tailwind CSS · shadcn/ui（MIT）<br />
        交互组件移植自 lucian-uxui-prompt（MIT © 2026 Seokwoooo）
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={() => void window.api.openExternal('https://github.com/Seokwoooo/lucian-uxui-prompt')}>
          lucian-uxui-prompt
        </Button>
        <Button variant="outline" size="sm" onClick={() => void window.api.openExternal('https://ui.shadcn.com')}>
          shadcn/ui
        </Button>
      </div>
    </div>
  )
}

export function SettingsDialog(): React.ReactElement {
  const open = useApp((s) => s.settingsOpen)
  const tab = useApp((s) => s.settingsTab)
  const setSettingsOpen = useApp((s) => s.setSettingsOpen)

  return (
    <Dialog open={open} onOpenChange={(o) => setSettingsOpen(o)}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>设置</DialogTitle>
          <DialogDescription>中转站、偏好、更新与关于</DialogDescription>
        </DialogHeader>
        <Tabs value={tab} onValueChange={(t) => setSettingsOpen(true, t)}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="providers">中转站</TabsTrigger>
            <TabsTrigger value="preferences">偏好</TabsTrigger>
            <TabsTrigger value="update">更新</TabsTrigger>
            <TabsTrigger value="about">关于</TabsTrigger>
          </TabsList>
          <div className={cn('mt-4 max-h-[62vh] overflow-y-auto pr-1')}>
            <TabsContent value="providers" className="mt-0"><ProvidersTab /></TabsContent>
            <TabsContent value="preferences" className="mt-0"><PreferencesTab /></TabsContent>
            <TabsContent value="update" className="mt-0"><UpdateTab /></TabsContent>
            <TabsContent value="about" className="mt-0"><AboutTab /></TabsContent>
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
