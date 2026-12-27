import { cn } from '@/lib/utils'

export function Logo({ size = 24, className }: { size?: number; className?: string }): React.ReactElement {
  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center rounded-[26%] bg-ink text-page', className)}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        width={Math.max(12, Math.round(size * 0.62))}
        height={Math.max(12, Math.round(size * 0.62))}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.1}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.5 0-2.9-.35-4.1-1L3 20l1.1-5.1A8.5 8.5 0 1 1 21 11.5Z" />
      </svg>
    </span>
  )
}
