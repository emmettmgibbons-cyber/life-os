import type { CSSProperties } from 'react'
import { cn } from '../lib/cn'
import { KINDS, ORDER, type KindKey } from '../lib/pushback'

export const ALL_KINDS: KindKey[] = [...ORDER, 'letgo']
export const kindName = (k: KindKey | null) => (k ? KINDS[k].name : 'A new one')
/** Sets the colour of everything inside to this kind's. */
export const kindColor = (k: KindKey | null | undefined) => ({ '--k': `var(--k-${k ?? 'new'})` }) as CSSProperties
/** Typed quotes the way the rest of the app shows them. */
export const curl = (s: string) => s.replace(/(\w)'(?=\w|\s|$)/g, '$1’').replace(/(^|\s)'(\w)/g, '$1‘$2').replace(/'/g, '’')

export function Dot({ kind, className }: { kind: KindKey | null; className?: string }) {
  return <span aria-hidden className={cn('size-2.5 shrink-0 rounded-[3px] bg-(--k)', className)} style={kindColor(kind)} />
}

/** The kinds as buttons, for the box, the log and the cards. `value` undefined means nobody has said. */
export function KindPick({ value, onPick, label, fresh = true, only = ALL_KINDS }: { value?: KindKey | null; onPick: (k: KindKey | null) => void; label: string; fresh?: boolean; only?: KindKey[] }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {[...only, ...(fresh ? [null] : [])].map((k) => (
        <button
          key={k ?? 'new'}
          type="button"
          aria-pressed={value === k}
          onClick={() => onPick(k)}
          className={cn('flex h-9 items-center gap-2 rounded-full border px-3.5 text-[13px] transition-colors pointer-coarse:h-11 pointer-coarse:text-[14px]', value === k ? 'border-text bg-text text-bg' : 'border-line-2 text-text hover:bg-white/[0.06]')}
        >
          <Dot kind={k} /> {k ? KINDS[k].name : 'None of these'}
        </button>
      ))}
    </div>
  )
}
