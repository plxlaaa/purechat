import { useCallback, useEffect, useState } from 'react'
import { useApp } from '@/state/store'
import { Sidebar } from '@/features/sidebar/Sidebar'
import { ChatView } from '@/features/chat/ChatView'
import { Onboarding } from '@/features/onboarding/Onboarding'
import { SettingsDialog } from '@/features/settings/SettingsDialog'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Logo } from '@/components/Logo'

function readSidebarPref(): boolean {
  try {
    return localStorage.getItem('purechat.sidebarOpen') !== '0'
  } catch {
    return true
  }
}

export default function App(): React.ReactElement {
  const ready = useApp((s) => s.ready)
  const settings = useApp((s) => s.settings)
  const providers = useApp((s) => s.providers)
  const init = useApp((s) => s.init)
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia('(prefers-color-scheme: dark)').matches
  )
  const [sidebarOpen, setSidebarOpen] = useState(readSidebarPref)

  const toggleSidebar = useCallback(() => setSidebarOpen((v) => !v), [])

  useEffect(() => {
    try {
      localStorage.setItem('purechat.sidebarOpen', sidebarOpen ? '1' : '0')
    } catch {
      /* storage unavailable */
    }
  }, [sidebarOpen])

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
      color: dark ? '#0F172A' : '#FFFFFF',
      symbolColor: dark ? '#E2E8F0' : '#1E293B'
    })
  }, [dark])

  useEffect(() => {
    const focusSearch = (): void => {
      setSidebarOpen(true)
      setTimeout(() => window.dispatchEvent(new Event('purechat:focus-search')), 30)
    }
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.defaultPrevented || e.altKey) return
      const mod = e.ctrlKey || e.metaKey
      const key = e.key.toLowerCase()
      const st = useApp.getState()

      if (mod && key === ',') {
        e.preventDefault()
        st.setSettingsOpen(true)
        return
      }
      if (st.settingsOpen) return

      if (mod && key === 'n') {
        e.preventDefault()
        void st.newConversation()
      } else if (mod && key === 'k') {
        e.preventDefault()
        focusSearch()
      } else if (mod && key === 'b') {
        e.preventDefault()
        setSidebarOpen((v) => !v)
      } else if (mod && key === 'j') {
        e.preventDefault()
        st.toggleInspector()
      } else if (!mod && !e.shiftKey && e.key === '/') {
        const el = e.target as HTMLElement | null
        const tag = el?.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return
        e.preventDefault()
        document.querySelector<HTMLTextAreaElement>('.u452-ta')?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  if (!ready) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 bg-page">
        <Logo size={44} />
        <div className="text-[13px] font-medium text-ink-2">PureChat 加载中…</div>
      </div>
    )
  }

  return (
    <TooltipProvider delayDuration={300}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-accent focus:px-3 focus:py-2 focus:text-sm focus:text-accent-ink"
      >
        跳到主内容
      </a>
      <div className="flex h-full bg-page text-ink">
        {sidebarOpen && <Sidebar dark={dark} />}
        <main id="main-content" className="flex min-w-0 flex-1 flex-col">
          {providers.length === 0 ? (
            <Onboarding onToggleSidebar={toggleSidebar} sidebarOpen={sidebarOpen} />
          ) : (
            <ChatView onToggleSidebar={toggleSidebar} sidebarOpen={sidebarOpen} />
          )}
        </main>
      </div>
      <SettingsDialog />
      <Toaster />
    </TooltipProvider>
  )
}
