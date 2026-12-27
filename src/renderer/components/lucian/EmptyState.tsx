/* Adapted from lucian-uxui-prompt 440-empty-onboarding (MIT) © 2026 Seokwoooo */
import { Logo } from '@/components/Logo'

interface Props {
  title: string
  desc?: string
  children?: React.ReactNode
  showIcon?: boolean
}

export function EmptyState({ title, desc, children, showIcon = false }: Props): React.ReactElement {
  return (
    <div className="flex w-full flex-col items-center text-center">
      {showIcon && <Logo size={44} className="mb-5" />}
      <h2 className="text-center text-[26px] font-semibold tracking-[-0.02em] text-ink sm:text-[28px]">{title}</h2>
      {desc && <p className="mt-2.5 text-center text-[13px] leading-6 text-ink-3">{desc}</p>}
      {children && <div className="mt-7 flex w-full flex-col items-center">{children}</div>}
    </div>
  )
}
