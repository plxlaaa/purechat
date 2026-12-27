/* Adapted from lucian-uxui-prompt 440-empty-onboarding (MIT) © 2026 Seokwoooo */
import { MessageCircle } from 'lucide-react'

interface Props {
  title: string
  desc?: string
  children?: React.ReactNode
}

const SPARK = 'M12 1.6c.8 5.3 5.1 9.6 10.4 10.4-5.3.8-9.6 5.1-10.4 10.4C11.2 17.1 6.9 12.8 1.6 12 6.9 11.2 11.2 6.9 12 1.6Z'

export function EmptyState({ title, desc, children }: Props): React.ReactElement {
  return (
    <div className="flex w-full flex-col items-center px-6 text-center">
      <div className="u440-orb" aria-hidden="true">
        <MessageCircle className="u440-icon" strokeWidth={1.8} />
        <svg className="u440-spark s1" viewBox="0 0 24 24" fill="currentColor"><path d={SPARK} /></svg>
        <svg className="u440-spark s2" viewBox="0 0 24 24" fill="currentColor"><path d={SPARK} /></svg>
      </div>
      <h2 className="mt-6 text-[24px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
      {desc && <p className="mt-2.5 max-w-[470px] text-[14px] leading-6 text-ink-2">{desc}</p>}
      {children && <div className="mt-7 flex w-full flex-col items-center">{children}</div>}
    </div>
  )
}
