import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
type Size = 'md' | 'lg' | 'xl'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  /** Stretch to the full width. */
  full?: boolean
  icon?: ReactNode
}

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand text-on-brand',
  secondary: 'bg-raised text-ink border border-line',
  ghost: 'bg-transparent text-ink',
  danger: 'bg-transparent text-stop border-2 border-stop',
}

/** Big buttons everywhere: the smallest is 48px tall, most are 56px or more. */
const SIZES: Record<Size, string> = {
  md: 'min-h-12 px-4 text-base',
  lg: 'min-h-14 px-5 text-lg',
  xl: 'min-h-[4.5rem] px-6 text-xl',
}

export function Button({ variant = 'primary', size = 'lg', full, icon, className = '', children, type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-3 rounded-2xl font-bold transition-transform active:scale-[0.98] disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]} ${full ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {icon}
      <span>{children}</span>
    </button>
  )
}
