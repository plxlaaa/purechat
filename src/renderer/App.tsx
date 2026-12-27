import { useEffect, useState } from 'react'
import { useApp } from '@/state/store'
import { Sidebar } from '@/features/sidebar/Sidebar'
import { ChatView } from '@/features/chat/ChatView'
import { Onboarding } from '@/features/onboarding/Onboarding'
import { SettingsDialog } from '@/features/settings/SettingsDialog'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Logo } from '@/components/Logo'

export default function App(): React.ReactElement {
  const ready = useApp((s) => s.ready)
  const settings = useApp((s) => s.settings)
  const providers = useApp((s) => s.providers)
  const init = useApp((s) => s.init)
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia('(prefers-color-scheme: dark)').matches
  )

  useEffect(() => {
    void init()
  }, [init])

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const listener = (e: MediaQueryListEvent): void => setSystemDark(e.matches)
    mq.addEventListener('change', listener)
    return () => mq.removeEventListener('change', listener)
  }, [])

  const dark = settings.theme === 'dark' || (settings.theme === 'system' && systemDark)

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    window.api?.window.setOverlay({
      color: dark ? '#07080D' : '#F4F2EE',
      symbolColor: dark ? '#F4F0E8' : '#16151B'
    })
  }, [dark])

  if (!ready) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4">
        <div className="animate-pulse"><Logo size={56} /></div>
        <div className="text-sm font-semibold text-ink-2">PureChat 加载中…</div>
      </div>
    )
  }

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex h-full">
        <Sidebar dark={dark} />
        <main className="flex min-w-0 flex-1 flex-col">
          {providers.length === 0 ? <Onboarding /> : <ChatView />}
        </main>
      </div>
      <SettingsDialog />
      <Toaster />
    </TooltipProvider>
  )
}
