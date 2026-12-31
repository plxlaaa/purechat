import { useEffect, useState } from 'react'
import {
  ArrowLeft, Check, Download, Eye, EyeOff, Info, Loader2, Pencil, Plus,
  FolderOpen, RefreshCw, Server, ShieldCheck, SlidersHorizontal, Trash2
} from 'lucide-react'
import { toast } from 'sonner'
import type { ApiFormat, Provider } from '@shared/types'
import { useApp } from '@/state/store'
import { newId } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { Logo } from '@/components/Logo'
import { ThemeToggle } from '@/components/lucian/ThemeToggle'
import {
  Dialog, DialogContent, DialogDescription, DialogTitle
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

function formatLabel(f: ApiFormat): string {
  return f === 'auto' ? '自动' : f === 'chat' ? 'Chat' : 'Responses'
}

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
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" className="px-2" onClick={() => setDraft(null)}>
              <ArrowLeft /> 返回
            </Button>
            <span className="text-[13.5px] font-semibold text-ink">{draft.id ? '编辑中转站' : '新增中转站'}</span>
          </div>
          <span className="text-[11.5px] text-ink-3">支持 OpenAI 兼容接口与 Codex 反代</span>
        </div>

        <div className="space-y-4 rounded-xl border border-line bg-surface p-4">
          <div className="grid grid-cols-2 gap-3 max-[620px]:grid-cols-1">
            <div className="space-y-1.5">
              <Label htmlFor="prov-name">名称</Label>
              <Input
                id="prov-name"
                value={draft.name}
                onChange={(e) => patch({ name: e.target.value })}
                placeholder="例如：我的中转站"
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prov-format">接口格式</Label>
              <Select value={draft.format} onValueChange={(v) => patch({ format: v as ApiFormat })}>
                <SelectTrigger id="prov-format" className="h-9" aria-label="接口格式"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">自动（先 Chat，404/405 回退 Responses）</SelectItem>
                  <SelectItem value="chat">Chat Completions (/chat/completions)</SelectItem>
                  <SelectItem value="responses">Responses API (/responses)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prov-baseurl">Base URL</Label>
            <Input
              id="prov-baseurl"
              value={draft.baseUrl}
              onChange={(e) => patch({ baseUrl: e.target.value })}
              placeholder="https://api.example.com 或 https://api.example.com/v1"
              className="font-mono text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prov-apikey">API Key</Label>
            <div className="relative">
              <Input
                id="prov-apikey"
                type={showKey ? 'text' : 'password'}
                value={draft.apiKey}
                onChange={(e) => patch({ apiKey: e.target.value })}
                placeholder="sk-…"
                className="pr-10 font-mono text-xs"
              />
              <button
                type="button"
                className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink"
                onClick={() => setShowKey(!showKey)}
                aria-label={showKey ? '隐藏密钥' : '显示密钥'}
              >
                {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            <p className="text-[11.5px] leading-5 text-ink-3">
              密钥仅保存在本机；Windows 下使用系统 DPAPI 加密存储，请求时只放进 Authorization 请求头。
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="prov-models">模型列表（每行一个）</Label>
              <Button type="button" variant="outline" size="sm" onClick={() => void fetchModels()} disabled={fetching}>
                {fetching ? <Loader2 className="animate-spin" /> : <RefreshCw />} 从接口拉取
              </Button>
            </div>
            <Textarea
              id="prov-models"
              rows={5}
              value={draft.modelsText}
              onChange={(e) => patch({ modelsText: e.target.value })}
              placeholder={'gpt-5.2\ngpt-5.1-codex\n…也可在聊天时手动输入模型名'}
              className="font-mono text-xs"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDraft(null)}>取消</Button>
          <Button onClick={() => void save()}>保存中转站</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {providers.length === 0 && (
        <div className="rounded-xl border border-dashed border-line-2 bg-surface px-4 py-9 text-center">
          <Server size={22} className="mx-auto text-ink-3" />
          <div className="mt-2.5 text-[13.5px] font-medium text-ink">还没有配置中转站</div>
          <p className="mt-1 text-xs text-ink-2">填入你的中转站 Base URL 和 API Key 即可开始使用。</p>
        </div>
      )}

      {providers.map((p) => (
        <div key={p.id} className="rounded-xl border border-line bg-surface p-4 transition-colors hover:border-line-2">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-ink-2">
              <Server size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate text-[13.5px] font-semibold text-ink">{p.name}</span>
                <span className="shrink-0 rounded-md border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[10.5px] text-ink-2">
                  {formatLabel(p.format)}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-ink-3">
                  <span className={`h-1.5 w-1.5 rounded-full ${p.apiKey ? 'bg-mint' : 'bg-line-2'}`} />
                  {p.apiKey ? '密钥已配置' : '未设密钥'}
                </span>
              </div>
              <div className="mt-1 truncate font-mono text-xs text-ink-3" title={p.baseUrl}>{p.baseUrl}</div>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {p.models.length === 0 && (
                  <span className="text-[11.5px] text-ink-3">未配置模型列表（可在对话顶部手动输入模型名）</span>
                )}
                {p.models.slice(0, 6).map((m) => (
                  <span key={m} className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[10.5px] text-ink-2">
                    {m}
                  </span>
                ))}
                {p.models.length > 6 && (
                  <span className="px-1 font-mono text-[10.5px] text-ink-3">+{p.models.length - 6}</span>
                )}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button
                variant="ghost"
                size="iconSm"
                className="h-8 w-8"
                title="编辑"
                aria-label={`编辑 ${p.name}`}
                onClick={() => {
                  setDraft({ id: p.id, name: p.name, baseUrl: p.baseUrl, apiKey: p.apiKey, format: p.format, modelsText: p.models.join('\n') })
                  setShowKey(false)
                }}
              >
                <Pencil size={14} />
              </Button>
              <Button
                variant="ghost"
                size="iconSm"
                title="删除"
                aria-label={`删除 ${p.name}`}
                className="h-8 w-8 text-danger hover:bg-danger/10 hover:text-danger"
                onClick={() => setDeleteTarget(p)}
              >
                <Trash2 size={14} />
              </Button>
            </div>
          </div>
        </div>
      ))}

      <Button variant="outline" className="w-full border-dashed" onClick={() => { setDraft({ ...EMPTY }); setShowKey(false) }}>
        <Plus /> 添加中转站
      </Button>

      <div className="rounded-xl border border-line bg-surface-2/70 p-3.5 text-[12px] leading-5 text-ink-2">
        <div className="mb-1.5 flex items-center gap-1.5 font-medium text-ink">
          <ShieldCheck size={14} className="text-mint" /> 密钥与请求边界说明
        </div>
        <ul className="space-y-1 text-ink-3">
          <li>· API Key 通过 Windows 系统安全存储（DPAPI）加密后保存在本机，明文只在发送请求时进入 Authorization 请求头。</li>
          <li>· 每个中转站独立配置 Base URL 与接口格式；auto 模式仅当收到 404 / 405 时自动回退 Responses。</li>
          <li>· 除你主动发起的模型请求与应用更新检查外，本应用不连接任何第三方统计或遥测服务。</li>
        </ul>
      </div>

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

const SHORTCUTS: Array<[string, string]> = [
  ['新聊天', 'Ctrl + N'],
  ['搜索聊天', 'Ctrl + K'],
  ['展开 / 收起侧边栏', 'Ctrl + B'],
  ['请求检查器', 'Ctrl + J'],
  ['打开设置', 'Ctrl + ,'],
  ['聚焦输入框', '/'],
  ['换行', 'Shift + Enter'],
  ['发送消息', 'Enter / Ctrl + Enter'],
  ['编辑框内重发', 'Ctrl + Enter']
]

function PreferencesTab(): React.ReactElement {
  const settings = useApp((s) => s.settings)
  const saveSettings = useApp((s) => s.saveSettings)
  const isDark = settings.theme === 'dark' || (settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-line bg-surface p-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <Label htmlFor="pref-theme" className="text-[13.5px] text-ink">主题外观</Label>
            <div className="mt-1 text-xs text-ink-3">支持跟随系统、浅色或深色；右侧开关可快速切换</div>
          </div>
          <div className="flex items-center gap-3">
            <Select value={settings.theme} onValueChange={(v) => void saveSettings({ theme: v as 'light' | 'dark' | 'system' })}>
              <SelectTrigger id="pref-theme" className="h-9 w-[132px]" aria-label="主题"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="system">跟随系统</SelectItem>
                <SelectItem value="light">浅色</SelectItem>
                <SelectItem value="dark">深色</SelectItem>
              </SelectContent>
            </Select>
            <ThemeToggle dark={isDark} onChange={(d) => void saveSettings({ theme: d ? 'dark' : 'light' })} />
          </div>
        </div>

        <Separator className="my-4" />

        <div className="flex items-center justify-between gap-4">
          <div>
            <Label htmlFor="pref-font-size" className="text-[13.5px] text-ink">对话字号</Label>
            <div className="mt-1 text-xs text-ink-3">调整消息正文与输入框文字大小</div>
          </div>
          <Select value={String(settings.chatFontSize ?? 15.5)} onValueChange={(v) => void saveSettings({ chatFontSize: Number(v) })}>
            <SelectTrigger id="pref-font-size" className="h-9 w-[144px]" aria-label="对话字号"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="14">14px 紧凑</SelectItem>
              <SelectItem value="15.5">15.5px 标准</SelectItem>
              <SelectItem value="16.5">16.5px 舒适</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Separator className="my-4" />

        <div className="flex items-center justify-between gap-4">
          <div>
            <Label htmlFor="pref-send-enter" className="text-[13.5px] text-ink">Enter 发送消息</Label>
            <div className="mt-1 text-xs leading-5 text-ink-3">
              开启后 Enter 发送、Shift+Enter 换行；关闭后 Enter 换行，Ctrl+Enter 始终可发送
            </div>
          </div>
          <Switch id="pref-send-enter" checked={settings.sendOnEnter} onCheckedChange={(c) => void saveSettings({ sendOnEnter: c })} />
        </div>

        <Separator className="my-4" />

        <div className="flex items-center justify-between gap-4">
          <div>
            <Label htmlFor="pref-auto-update" className="text-[13.5px] text-ink">启动时自动检查更新</Label>
            <div className="mt-1 text-xs text-ink-3">发现新版本时弹出提示，不会自动下载</div>
          </div>
          <Switch id="pref-auto-update" checked={settings.autoCheckUpdate} onCheckedChange={(c) => void saveSettings({ autoCheckUpdate: c })} />
        </div>
      </div>

      <div className="rounded-xl border border-line bg-surface p-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <Label htmlFor="pref-default-mode" className="text-[13.5px] text-ink">新会话默认模式</Label>
            <div className="mt-1 text-xs leading-5 text-ink-3">Agent 具备本机工具；纯净对话不注入提示词或工具</div>
          </div>
          <Select value={settings.defaultMode ?? 'agent'} onValueChange={(v) => void saveSettings({ defaultMode: v as 'agent' | 'chat' })}>
            <SelectTrigger id="pref-default-mode" className="h-9 w-[144px]" aria-label="新会话默认模式"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="agent">Agent（推荐）</SelectItem>
              <SelectItem value="chat">纯净对话</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Separator className="my-4" />
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <Label className="text-[13.5px] text-ink">Agent 默认工作目录</Label>
            <div className="mt-1 break-all text-xs leading-5 text-ink-3">{settings.agentWorkspace || '文档 / PureChat Workspace'}</div>
          </div>
          <Button variant="outline" size="sm" className="shrink-0" onClick={() => {
            void window.api.chooseAgentWorkspace().then(async (dir) => {
              if (dir) { await saveSettings({ agentWorkspace: dir }); toast.success('默认工作目录已保存') }
            }).catch((e) => toast.error(String((e as Error).message ?? e)))
          }}><FolderOpen /> 选择目录</Button>
        </div>
      </div>

      <div className="rounded-xl border border-line bg-surface p-4">
        <div className="text-[13px] font-semibold text-ink">键盘快捷键</div>
        <div className="mt-3 grid grid-cols-2 gap-x-8 gap-y-2.5 max-[600px]:grid-cols-1">
          {SHORTCUTS.map(([label, key]) => (
            <div key={label} className="flex items-center justify-between text-xs text-ink-2">
              <span>{label}</span>
              <kbd className="rounded border border-line bg-surface-2 px-1.5 py-0.5 text-[10.5px] text-ink-2">{key}</kbd>
            </div>
          ))}
        </div>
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
      <div className="flex items-center justify-between rounded-xl border border-line bg-surface px-4 py-3.5">
        <div>
          <div className="text-[13.5px] font-semibold text-ink">当前版本</div>
          <div className="mt-0.5 font-mono text-xs text-ink-3">v{appInfo.version}{!appInfo.packaged && '（开发模式）'}</div>
        </div>
        <Button onClick={() => void window.api.updater.check()} disabled={status.state === 'checking' || status.state === 'downloading'}>
          {status.state === 'checking' ? <Loader2 className="animate-spin" /> : <RefreshCw />} 检查更新
        </Button>
      </div>

      {status.state === 'idle' && (
        <div className="rounded-xl border border-line bg-surface-2/60 px-4 py-3 text-xs leading-5 text-ink-2">
          应用内更新直接从 GitHub Releases 获取安装包。检查到新版后点击「下载更新」，完成后一键重启安装，无需手动下载。
        </div>
      )}
      {status.state === 'available' && (
        <div className="rounded-xl border border-line-2 bg-surface px-4 py-3.5">
          <div className="text-[13.5px] font-semibold text-ink">发现新版本 v{status.version}</div>
          {status.releaseNotes && <p className="mt-1 line-clamp-4 text-xs leading-5 text-ink-2">{status.releaseNotes}</p>}
          <Button size="sm" className="mt-2.5" onClick={() => void window.api.updater.download()}>
            <Download /> 下载更新
          </Button>
        </div>
      )}
      {status.state === 'downloading' && (
        <div className="rounded-xl border border-line bg-surface px-4 py-3.5">
          <div className="mb-2.5 flex items-center justify-between text-[13px] text-ink-2">
            <span>正在下载 v{status.version}…</span>
            <span className="font-mono text-ink">{status.percent ?? 0}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-surface-3">
            <div className="h-full rounded-full bg-ink transition-[width] duration-200" style={{ width: `${status.percent ?? 0}%` }} />
          </div>
        </div>
      )}
      {status.state === 'downloaded' && (
        <div className="rounded-xl border border-mint/30 bg-surface px-4 py-3.5">
          <div className="text-[13.5px] font-semibold text-ink">v{status.version} 已下载完成</div>
          <div className="mt-1 text-xs text-ink-2">重启应用后自动完成安装（退出时也会自动安装）。</div>
          <Button size="sm" className="mt-2.5" onClick={() => void window.api.updater.install()}>
            <Check /> 立即重启安装
          </Button>
        </div>
      )}
      {status.state === 'not-available' && (
        <div className="flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-3 text-[13px] text-ink-2">
          <Check size={15} className="text-mint" /> 已是最新版本
        </div>
      )}
      {status.state === 'error' && (
        <div className="rounded-xl border border-danger/30 bg-surface px-4 py-3 text-[13px] leading-5 text-danger">
          {status.error}
        </div>
      )}

      <Separator />

      <div className="space-y-2">
        <Label htmlFor="update-feed">更新源地址</Label>
        <div className="flex flex-wrap gap-2">
          <Input id="update-feed" value={feed} onChange={(e) => setFeed(e.target.value)} className="min-w-[200px] flex-1 font-mono text-xs" placeholder="https://github.com/owner/repo" />
          <Button variant="outline" onClick={() => { void saveSettings({ updateFeedUrl: feed.trim() }); toast.success('更新地址已保存') }}>
            保存
          </Button>
          <Button variant="ghost" onClick={() => void window.api.openExternal('https://github.com/plxlaaa/purechat/releases')}>
            查看 Releases
          </Button>
        </div>
        <p className="text-[11.5px] leading-5 text-ink-3">
          支持 GitHub 仓库（自动读取 Releases）或存放 latest.yml 的自定义目录。当前默认更新源：https://github.com/plxlaaa/purechat
        </p>
      </div>
    </div>
  )
}

function AboutTab(): React.ReactElement {
  const appInfo = useApp((s) => s.appInfo)
  const promises = [
    'Agent 与纯净对话可切换，harness 指令和工具定义全部公开可核验',
    '会话之间完全隔离，互不携带其它会话上下文',
    '请求检查器提供实时预览与上次实发 JSON，随时逐字核验',
    '密钥与会话仅存本机，Windows 下密钥经 DPAPI 系统级加密'
  ]
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3.5 rounded-xl border border-line bg-surface p-4">
        <Logo size={48} />
        <div>
          <div className="text-[16px] font-semibold text-ink">
            PureChat 客户端 <span className="ml-1 font-mono text-xs font-normal text-ink-3">v{appInfo.version}</span>
          </div>
          <div className="mt-0.5 text-xs text-ink-2">为 AI 中转站与 Codex 反代模型打造的开放式本机 Agent harness</div>
        </div>
      </div>

      <div className="rounded-xl border border-line bg-surface p-4">
        <div className="mb-2.5 flex items-center gap-1.5 text-[13px] font-semibold text-ink">
          <ShieldCheck size={15} className="text-mint" /> 开放与透明
        </div>
        <div className="space-y-2">
          {promises.map((t) => (
            <div key={t} className="flex items-start gap-2 text-xs leading-5 text-ink-2">
              <Check size={14} className="mt-0.5 shrink-0 text-mint" />
              <span>{t}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-line bg-surface-2/50 p-4 text-xs leading-5 text-ink-2">
        <div>设计风格：参考 ChatGPT / Claude 对话体验 · 经 UI/UX Pro Max 与 unslop 技能校验</div>
        <div className="mt-1 text-ink-3">技术栈：Electron · React 19 · Tailwind CSS v4 · Radix UI · shadcn/ui · Lucide</div>
        <div className="mt-1 text-ink-3">unslop skill © Damir Sokolovsky，依据 CC BY 4.0 许可使用</div>
        <div className="mt-2.5 flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => void window.api.openExternal('https://github.com/Seokwoooo/lucian-uxui-prompt')}>
            lucian-uxui-prompt
          </Button>
          <Button variant="outline" size="sm" onClick={() => void window.api.openExternal('https://ui.shadcn.com')}>
            shadcn/ui
          </Button>
          <Button variant="outline" size="sm" onClick={() => void window.api.openExternal('https://github.com/nextlevelbuilder/ui-ux-pro-max-skill')}>
            UI/UX Pro Max
          </Button>
          <Button variant="outline" size="sm" onClick={() => void window.api.openExternal('https://github.com/heydamir/unslop')}>
            unslop
          </Button>
        </div>
      </div>
    </div>
  )
}

const NAV_TRIGGER_CLS =
  'h-9 justify-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink/20 gap-2.5 rounded-lg px-2.5 text-[13px] font-medium text-ink-2 shadow-none hover:bg-surface-2 hover:text-ink data-[state=active]:bg-surface-3 data-[state=active]:font-semibold data-[state=active]:text-ink data-[state=active]:shadow-none [&_svg]:size-4 [&_svg]:shrink-0'

function TabShell({
  title,
  desc,
  children
}: {
  title: string
  desc: string
  children: React.ReactNode
}): React.ReactElement {
  return (
    <>
      <div className="shrink-0 border-b border-line px-6 py-4 pr-14">
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
        <p className="mt-1 text-xs leading-5 text-ink-2">{desc}</p>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
    </>
  )
}

export function SettingsDialog(): React.ReactElement {
  const open = useApp((s) => s.settingsOpen)
  const tab = useApp((s) => s.settingsTab)
  const appInfo = useApp((s) => s.appInfo)
  const setSettingsOpen = useApp((s) => s.setSettingsOpen)
  const currentMode = useApp((s) => s.conv ? s.conv.mode ?? 'chat' : s.settings.defaultMode)

  return (
    <Dialog open={open} onOpenChange={(o) => setSettingsOpen(o)}>
      <DialogContent className="flex h-[640px] max-h-[88vh] w-[min(880px,92vw)] max-w-[880px] flex-col gap-0 overflow-hidden rounded-2xl border-line bg-surface p-0">
        <DialogDescription className="sr-only">管理中转站 API、偏好设置、应用内更新与关于信息</DialogDescription>
        <Tabs orientation="vertical" value={tab} onValueChange={(t) => setSettingsOpen(true, t)} className="flex min-h-0 flex-1">
          <div className="flex w-[188px] shrink-0 flex-col border-r border-line bg-sidebar p-3">
            <div className="px-2 pb-2 pt-1.5">
              <DialogTitle className="text-[15px] font-semibold text-ink">设置</DialogTitle>
              <div className="mt-1 font-mono text-[11px] text-ink-3">v{appInfo.version}</div>
            </div>
            <TabsList className="mt-2 flex h-auto w-full flex-col items-stretch gap-1 bg-transparent p-0">
              <TabsTrigger value="providers" className={NAV_TRIGGER_CLS}><Server /> 中转站</TabsTrigger>
              <TabsTrigger value="preferences" className={NAV_TRIGGER_CLS}><SlidersHorizontal /> 偏好设置</TabsTrigger>
              <TabsTrigger value="update" className={NAV_TRIGGER_CLS}><Download /> 应用更新</TabsTrigger>
              <TabsTrigger value="about" className={NAV_TRIGGER_CLS}><Info /> 关于</TabsTrigger>
            </TabsList>
            <div className="mt-auto rounded-xl border border-line bg-surface p-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                <ShieldCheck size={13} className="text-mint" /> {currentMode === 'agent' ? 'Agent Harness' : '纯净对话'}
              </div>
              <p className="mt-1 text-[11px] leading-4 text-ink-3">{currentMode === 'agent' ? '5 个工具 · 写操作需批准' : '0 条内置 System 提示词'}</p>
            </div>
          </div>

          <div className="flex min-w-0 flex-1 flex-col bg-surface">
            <TabsContent value="providers" className="mt-0 flex min-h-0 flex-1 flex-col outline-none">
              <TabShell title="中转站" desc="在应用内配置你的 API 中转站、密钥与可用模型，支持多个站点并存。">
                <ProvidersTab />
              </TabShell>
            </TabsContent>
            <TabsContent value="preferences" className="mt-0 flex min-h-0 flex-1 flex-col outline-none">
              <TabShell title="偏好设置" desc="外观、Agent 默认模式、工作目录与更新检查行为。">
                <PreferencesTab />
              </TabShell>
            </TabsContent>
            <TabsContent value="update" className="mt-0 flex min-h-0 flex-1 flex-col outline-none">
              <TabShell title="应用更新" desc="通过 GitHub Releases 在应用内检查、下载并安装新版本。">
                <UpdateTab />
              </TabShell>
            </TabsContent>
            <TabsContent value="about" className="mt-0 flex min-h-0 flex-1 flex-col outline-none">
              <TabShell title="关于 PureChat" desc="开放、透明、可扩展的本机 AI Agent harness。">
                <AboutTab />
              </TabShell>
            </TabsContent>
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
