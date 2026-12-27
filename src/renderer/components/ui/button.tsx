/* Adapted from shadcn/ui (MIT) — https://ui.shadcn.com */
import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 cursor-pointer select-none',
  {
    variants: {
      variant: {
        default: 'bg-accent text-accent-ink shadow-sm hover:opacity-90 active:scale-[.97]',
        gradient: 'text-white shadow-md hover:opacity-90 active:scale-[.97] bg-[image:var(--ux-grad)]',
        outline: 'border border-line-2 bg-surface hover:bg-surface-2 text-ink active:scale-[.97]',
        secondary: 'bg-surface-2 text-ink hover:bg-surface-3 active:scale-[.97]',
        ghost: 'text-ink-2 hover:bg-surface-2 hover:text-ink',
        destructive: 'bg-danger text-white hover:opacity-90 active:scale-[.97]',
        link: 'text-accent-2 underline-offset-4 hover:underline'
      },
      size: {
        default: 'h-9 px-4',
        sm: 'h-8 px-3 text-[13px] rounded-lg',
        lg: 'h-11 px-6 text-[15px]',
        icon: 'h-9 w-9',
        iconSm: 'h-7 w-7 rounded-lg'
      }
    },
    defaultVariants: { variant: 'default', size: 'default' }
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
  }
)
Button.displayName = 'Button'

export { Button, buttonVariants }
