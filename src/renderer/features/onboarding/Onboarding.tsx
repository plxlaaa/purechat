import { KeyRound, MessageCircle, Sparkles } from 'lucide-react'
import { useApp } from '@/state/store'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/lucian/EmptyState'

const STEPS = [
  { icon: KeyRound, title: '1 · 添加中转站', desc: '填入 Base URL 和 API Key，支持多个中转站' },
  { icon: Sparkles, title: '2 · 选择模型', desc: '自动拉取模型列表，也可手动填写模型名' },
  { icon: MessageCircle, title: '3 · 纯净对话', desc: '只发送你写的内容，无任何隐藏提示词' }
]

export function Onboarding(): React.ReactElement {
  const setSettingsOpen = useApp((s) => s.setSettingsOpen)
  const appInfo = useApp((s) => s.appInfo)
  return (
    <div className="flex flex-1 flex-col">
      <header className={cn('drag h-11 shrink-0', appInfo.platform === 'win32' && 'pr-[150px]')} />
      <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto pb-10">
        <EmptyState
          title="欢迎使用 PureChat"
          desc="一个不串提示词的 AI 聊天客户端。先添加你的中转站，即可开始纯净对话。"
        >
          <Button variant="gradient" size="lg" onClick={() => setSettingsOpen(true, 'providers')}>
            <KeyRound /> 添加中转站
          </Button>
        </EmptyState>
        <div className="mt-10 grid max-w-xl grid-cols-3 gap-3 px-6">
          {STEPS.map((s) => (
            <div key={s.title} className="rounded-2xl border border-line bg-surface p-4 text-left shadow-sm">
              <s.icon size={18} className="text-accent" />
              <div className="mt-2.5 text-[13px] font-semibold text-ink">{s.title}</div>
              <div className="mt-1 text-[12px] leading-relaxed text-ink-2">{s.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
