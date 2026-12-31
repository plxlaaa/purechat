import { useCallback, useEffect, useState } from 'react'
import { useApp } from '@/state/store'
import { Sidebar } from '@/features/sidebar/Sidebar'
import { SearchDialog } from '@/features/sidebar/SearchDialog'
import { ChatView } from '@/features/chat/ChatView'
import { AgentApprovalDialog } from '@/features/chat/AgentApprovalDialog'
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
  const [searchOpen, setSearchOpen] = useState(false)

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
    window.api?.window?.setOverlay?.({
      color: dark ? '#212121' : '#FFFFFF',
      symbolColor: dark ? '#C4C4C4' : '#5D5D5D'
    })
  }, [dark])

  useEffect(() => {
    document.documentElement.style.setProperty(
      '--ux-chat-font-size',
      `${settings.chatFontSize || 15.5}px`
    )
  }, [settings.chatFontSize])

  useEffect(() => {
    const openSearch = (): void => setSearchOpen(true)
    window.addEventListener('purechat:focus-search', openSearch)

    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.defaultPrevented || e.altKey) return
      const mod = e.ctrlKey || e.metaKey
      const key = e.key.toLowerCase()
      const st = useApp.getState()

      if (mod && key === 'k') {
        e.preventDefault()
        setSearchOpen((v) => !v)
        return
      }
      if (mod && key === ',') {
        e.preventDefault()
        setSearchOpen(false)
        st.setSettingsOpen(true)
        return
      }
      if (st.settingsOpen) return

      if (mod && key === 'n') {
        e.preventDefault()
        setSearchOpen(false)
        void st.newConversation()
      } else if (mod && key === 'b') {
        e.preventDefault()
        setSidebarOpen((v) => !v)
      } else if (mod && key === 'j') {
        e.preventDefault()
        st.toggleInspector()
      } else if (!mod && !e.shiftKey && e.key === '/') {
        if (st.settingsOpen || searchOpen) return
        const el = e.target as HTMLElement | null
        const tag = el?.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return
        e.preventDefault()
        document.querySelector<HTMLTextAreaElement>('.u452-ta')?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('purechat:focus-search', openSearch)
    }
  }, [searchOpen])

  if (!ready) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 bg-page">
        <Logo size={40} />
        <div className="text-[13px] font-medium text-ink-3">PureChat 加载中…</div>
      </div>
    )
  }

  return (
    <TooltipProvider delayDuration={300}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-ink focus:px-3 focus:py-2 focus:text-sm focus:text-page"
      >
        跳到主内容
      </a>
      <div className="flex h-full bg-page text-ink">
        {sidebarOpen && (
          <Sidebar dark={dark} onToggleSidebar={toggleSidebar} onOpenSearch={() => setSearchOpen(true)} />
        )}
        <main id="main-content" className="flex min-w-0 flex-1 flex-col bg-page">
          {providers.length === 0 ? (
            <Onboarding onToggleSidebar={toggleSidebar} sidebarOpen={sidebarOpen} />
          ) : (
            <ChatView onToggleSidebar={toggleSidebar} sidebarOpen={sidebarOpen} />
          )}
        </main>
      </div>
      <AgentApprovalDialog />
      <SettingsDialog />
      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
      <Toaster />
    </TooltipProvider>
  )
}
