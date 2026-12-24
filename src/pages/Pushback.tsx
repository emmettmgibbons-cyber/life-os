import { ChevronDown } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { go } from '../hooks/useHashRoute'
import { cn } from '../lib/cn'
import { kindFor } from '../lib/deck'
import { startDrill } from '../lib/drill'
import { useLog } from '../lib/log'
import { ANYTHING, help, KINDS, MOVE, ORDER, RETURN_TO, type KindKey } from '../lib/pushback'
import { useBook } from '../lib/store'
import { Button } from '../ui'
import { curl, Dot, kindColor } from './kinds'
import { Back } from './parts'

/** The question for a line, from its kind. Null when it isn't pushback. */
export function useQuestion(they: string) {
  const { side } = useBook()
  const { lines } = useLog()
  const kind = kindFor(lines, they.replace(/\s*\(.*\)\s*$/, ''))
  return kind === undefined ? null : help(they, side, kind)
}

/** Opens to the kind's question first. What is written on it stays one tap further. */
export function ReplyRow({ they, you }: { they: string; you: string }) {
  const q = useQuestion(they)
  return (
    <details name="reply" className="group rounded-[12px] bg-white/[0.05]">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2.5 px-3.5 py-2 text-[14px] text-text">
        {q && <Dot kind={q.kind} />}
        <span className="min-w-0 flex-1">{they}</span>
        <ChevronDown aria-hidden size={14} className="shrink-0 text-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="px-3.5 pb-3">
        {q ? (
          <>
            <p className="text-[13px] text-text-2">{q.name}</p>
            {q.start && <p className="mt-1 text-[15px] text-text-2">{curl(q.start)}</p>}
            <p className="mt-0.5 text-[18px] font-medium leading-snug text-text">{q.ask ? curl(q.ask) : 'Thank them and go.'}</p>
            {you && (
              <Reveal label="What’s written here">
                <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-text-2">{you}</p>
              </Reveal>
            )}
          </>
        ) : (
          <p className="whitespace-pre-wrap text-[16px] leading-relaxed text-text">{you || 'Nothing written yet.'}</p>
        )}
      </div>
    </details>
  )
}

/** Something kept out of the way until you want it. */
export function Reveal({ label, children, className, paper }: { label: string; children: ReactNode; className?: string; paper?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <div className={className}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={cn('flex min-h-9 items-center gap-1.5 text-[13px] pointer-coarse:min-h-11', paper ? 'text-ink/75 hover:text-ink' : 'text-text-2 hover:text-text')}>
        {label} <ChevronDown aria-hidden size={13} className={cn('transition-transform', open && 'rotate-180')} />
      </button>
      {open && children}
    </div>
  )
}

/** The whole framework for pushback: three words and five questions, on one screen. */
export function PushbackPage() {
  const { side } = useBook()
  const drill = (k: KindKey) => {
    startDrill(side, { only: [k], left: 5 })
    go({ page: 'cards' })
  }
  return (
    <div className="flex flex-col gap-5 max-sm:gap-3">
      <header>
        <Back to={{ page: 'frameworks' }}>All frameworks</Back>
        <h1 className="mt-1 text-[28px] leading-tight tracking-[-0.025em] text-text">When they push back</h1>
      </header>
      <ol className="grid gap-3 rounded-[22px] bg-paper p-5 text-ink max-sm:gap-2 max-sm:px-4 max-sm:py-3.5 sm:grid-cols-3">
        {MOVE.map((m) => (
          <li key={m.key} className="max-sm:grid max-sm:grid-cols-[72px_1fr] max-sm:items-baseline">
            <p className="text-[20px] font-medium max-sm:text-[17px]">{m.name}</p>
            <p className="mt-0.5 text-[14px] leading-snug text-ink/75">{m.key === 'return' ? `Once they answer, back to ${RETURN_TO[side]}.` : curl(m.how)}</p>
          </li>
        ))}
      </ol>
      <ul className="panel px-5 py-1.5 max-sm:px-4">
        {ORDER.map((k) => (
          <li key={k} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 border-b border-line py-3 last:border-0 max-sm:py-2 sm:grid-cols-[150px_minmax(0,1fr)_auto]" style={kindColor(k)}>
            <p className="flex items-center gap-2.5 text-[15px] text-text-2">
              <Dot kind={k} /> {KINDS[k].name}
            </p>
            <div className="max-sm:col-start-1">
              <p className="text-[19px] font-medium leading-snug text-text max-sm:text-[17px]">{curl(KINDS[k].ask!)}</p>
              <p className="mt-0.5 text-[13px] text-text-2 max-sm:sr-only">{curl(KINDS[k].under)}</p>
            </div>
            <Button size="sm" aria-label={`Do five ${KINDS[k].name} cards`} onClick={() => drill(k)} className="pointer-coarse:h-11 max-sm:col-start-2 max-sm:row-span-2 max-sm:row-start-1">
              Do five
            </Button>
          </li>
        ))}
      </ul>
      <p className="text-[14px] leading-relaxed text-text-2">
        A real no, or a bad fit: thank them and go. Something new: {curl(ANYTHING.agree.charAt(0).toLowerCase() + ANYTHING.agree.slice(1))} {curl(ANYTHING.how)}
      </p>
    </div>
  )
}
