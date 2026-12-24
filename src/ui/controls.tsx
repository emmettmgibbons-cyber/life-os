import { motion } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react'
import { cn } from '../lib/cn'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'quiet' | 'ghost' | 'danger'; size?: 'sm' | 'md' }

export function Button({ variant = 'quiet', size = 'md', className, type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      {...rest}
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-control)] font-medium transition-colors duration-200 disabled:opacity-40',
        size === 'md' ? 'h-9 px-3.5 text-[13px]' : 'h-7 px-2.5 text-[12px]',
        variant === 'primary' && 'bg-text text-bg hover:bg-white',
        variant === 'quiet' && 'border border-line bg-white/[0.03] text-text hover:border-line-2 hover:bg-white/[0.06]',
        variant === 'ghost' && 'text-text-2 hover:bg-white/[0.05] hover:text-text',
        variant === 'danger' && 'border border-line text-neg hover:border-neg/40 hover:bg-neg/10',
        className,
      )}
    />
  )
}

const FIELD = 'h-9 w-full rounded-[var(--radius-control)] border border-line bg-white/[0.03] px-3 text-[13px] text-text outline-none transition-colors placeholder:text-muted hover:border-line-2 focus:border-white/25'

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="label">{label}</span>
      {children}
      {(error || hint) && <span className={cn('text-[12px]', error ? 'text-neg' : 'text-muted')}>{error || hint}</span>}
    </label>
  )
}

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement> & { 'data-first'?: boolean }) {
  return <input {...rest} className={cn(FIELD, className)} />
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="relative block">
      <select {...rest} className={cn(FIELD, 'appearance-none pr-9', className)}>
        {children}
      </select>
      <ChevronDown aria-hidden size={14} strokeWidth={1.5} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
    </span>
  )
}

/** Pill switch for a small set of options (chart ranges, tabs). */
export function Segmented<T extends string>({ id, options, value, onChange, label, big }: { big?: boolean; id: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn('inline-flex max-w-full rounded-full border border-line bg-white/[0.02] p-0.5', big && 'justify-self-start max-sm:flex max-sm:w-full')}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
        e.preventDefault()
        const i = options.findIndex((o) => o.value === value)
        const n = options[(i + (e.key === 'ArrowRight' ? 1 : options.length - 1)) % options.length]
        onChange(n.value)
        e.currentTarget.querySelectorAll<HTMLButtonElement>('[role=tab]')[options.indexOf(n)]?.focus()
      }}
    >
      {options.map((o) => {
        const active = o.value === value
        return (
          <button key={o.value} type="button" role="tab" aria-selected={active} tabIndex={active ? 0 : -1} onClick={() => onChange(o.value)} className={cn('relative whitespace-nowrap rounded-full', big ? 'h-11 px-5 text-[14px] max-sm:flex-1 max-sm:px-2 max-sm:text-[13px]' : 'px-3 py-1 text-[12px] pointer-coarse:h-11 max-sm:px-2')}>
            {active && <motion.span layoutId={`seg-${id}`} transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }} className="absolute inset-0 rounded-full bg-white/[0.09]" />}
            <span className={cn('relative transition-colors', active ? 'text-text' : 'text-muted hover:text-text-2')}>{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('skeleton', className)} />
}

/** Calm empty or error state: one line, optional second line. */
export function Quiet({ title, children, className }: { title: string; children?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-1.5 py-10 text-center', className)}>
      <p className="text-[13px] text-text-2">{title}</p>
      {children && <p className="max-w-[36ch] text-[12px] leading-relaxed text-muted">{children}</p>}
    </div>
  )
}
