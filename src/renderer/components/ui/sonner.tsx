/* Adapted from shadcn/ui (MIT) */
import { Toaster as Sonner, type ToasterProps } from 'sonner'
import { useApp } from '@/state/store'

const Toaster = (props: ToasterProps) => {
  const theme = useApp((s) => s.settings.theme)
  return (
    <Sonner
      theme={theme === 'system' ? 'system' : theme}
      position="top-center"
      className="toaster group"
      style={
        {
          '--normal-bg': 'var(--ux-surface)',
          '--normal-text': 'var(--ux-ink)',
          '--normal-border': 'var(--ux-line-2)',
          '--border-radius': '14px'
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
