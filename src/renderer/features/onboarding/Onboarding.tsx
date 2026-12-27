import { Braces, KeyRound, MessageSquare, PanelLeft, Server, ShieldCheck } from 'lucide-react'
import { useApp } from '@/state/store'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/lucian/EmptyState'

const STEPS = [
  { icon: Server, step: '01', title: '配置中转站', desc: '填写 Base URL 与 API Key，支持多个中转站并存，密钥经系统加密保存。' },
  { icon: MessageSquare, step: '02', title: '选择 GPT 模型', desc: '一键拉取可用模型，兼容 Chat Completions 与 Codex 反代 Responses 接口。' },
  { icon: Braces, step: '03', title: '核验纯净请求', desc: '实时预览与上次实发 JSON 并排可查，System 数量和上下文一目了然。' }
]

export function Onboarding({
  onToggleSidebar,
  sidebarOpen
}: {
  onToggleSidebar: () => void
  sidebarOpen: boolean
}): React.ReactElement {
  const setSettingsOpen = useApp((s) => s.setSettingsOpen)
  const appInfo = useApp((s) => s.appInfo)
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-page">
      <header className={cn(
        'drag flex h-11 shrink-0 items-center gap-2 border-b border-line px-3',
        appInfo.platform === 'win32' && 'pr-[142px]'
      )}>
        <Button
          variant="ghost"
          size="icon"
          className="no-drag h-8 w-8"
          onClick={onToggleSidebar}
          aria-label={sidebarOpen ? '收起侧边栏' : '展开侧边栏'}
          title="切换侧边栏 (Ctrl+B)"
        >
          <PanelLeft size={16} />
        </Button>
        <span className="text-[12px] text-ink-3">本地纯净客户端</span>
      </header>

      <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-10">
        <EmptyState
          title="欢迎使用 PureChat"
          desc="为 AI 中转站与 Codex 反代模型打造的纯净对话工作台。不注入隐藏提示词，不跨会话串上下文，每一次请求都能逐字核验。"
        >
          <Button size="lg" onClick={() => setSettingsOpen(true, 'providers')}>
            <KeyRound /> 添加中转站
          </Button>
        </EmptyState>

        <div className="mt-10 grid w-full max-w-[720px] grid-cols-3 gap-3 max-[680px]:grid-cols-1">
          {STEPS.map((s) => (
            <div key={s.step} className="rounded-xl border border-line bg-surface p-4 text-left">
              <div className="flex items-center justify-between">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent-2">
                  <s.icon size={16} />
                </span>
                <span className="font-mono text-[11px] font-medium text-ink-3">{s.step}</span>
              </div>
              <div className="mt-3 text-[13.5px] font-semibold text-ink">{s.title}</div>
              <div className="mt-1.5 text-[12px] leading-5 text-ink-2">{s.desc}</div>
            </div>
          ))}
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11.5px] text-ink-3">
          <span className="inline-flex items-center gap-1.5"><ShieldCheck size={13} className="text-mint" /> 0 条内置提示词</span>
          <span>Chat Completions</span>
          <span>Responses API / Codex 反代</span>
          <span>API 由你在应用内自行配置</span>
        </div>
      </div>
    </div>
  )
}
