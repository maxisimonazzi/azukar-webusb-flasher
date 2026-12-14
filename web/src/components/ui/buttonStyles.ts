export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

export interface ButtonStyleOptions {
  variant?: ButtonVariant
  size?: ButtonSize
  extra?: string
}

const BASE = [
  'inline-flex cursor-pointer select-none items-center justify-center gap-2 rounded-md border font-semibold no-underline hover:no-underline',
  'transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-out',
  'active:scale-[0.98] motion-reduce:transition-colors motion-reduce:active:scale-100',
  'disabled:pointer-events-none disabled:opacity-55',
].join(' ')

const SIZES: Record<ButtonSize, string> = {
  sm: 'min-h-8 px-3 py-1 text-xs',
  md: 'min-h-9 px-4 py-1.5 text-sm',
  lg: 'min-h-11 px-5 py-2.5 text-sm',
}

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'border-primary bg-primary text-primary-fg hover:border-primary-bright hover:bg-primary-bright hover:shadow-sm active:shadow-none',
  secondary:
    'border-border-strong bg-surface-2 text-fg hover:border-primary/60 hover:bg-surface-3',
  outline:
    'border-border-strong bg-surface text-fg hover:border-primary/60 hover:bg-surface-2',
  ghost:
    'border-transparent bg-transparent text-muted hover:bg-surface-2 hover:text-fg',
  danger:
    'border-error/45 bg-error/10 text-error hover:border-error hover:bg-error hover:text-primary-fg',
}

/** Shared button class builder used across both main app and programmer UIs. */
export function buttonClasses({
  variant = 'primary',
  size = 'md',
  extra,
}: ButtonStyleOptions = {}): string {
  return [BASE, SIZES[size], VARIANTS[variant], extra].filter(Boolean).join(' ')
}

/** Shared segmented/toggle button class builder (e.g. tool mode tabs). */
export function toggleButtonClasses(active: boolean, extra?: string): string {
  return [
    'inline-flex min-h-8 cursor-pointer select-none items-center justify-center rounded-md border px-3 py-1 text-sm font-semibold no-underline hover:no-underline',
    'transition-[background-color,border-color,color,transform] duration-150 ease-out',
    'active:scale-[0.98] motion-reduce:transition-colors motion-reduce:active:scale-100',
    active
      ? 'border-primary bg-primary text-primary-fg'
      : 'border-border bg-surface-2 text-fg hover:border-primary/50 hover:bg-surface-3',
    extra,
  ]
    .filter(Boolean)
    .join(' ')
}
