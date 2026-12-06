import { motion, useReducedMotion } from 'framer-motion'
import { Minus, Plus, Scan } from 'lucide-react'
import { Fragment, useMemo, useState, type KeyboardEvent } from 'react'
import { cn } from '../../lib/cn'
import { average, pathOf, skillsIn, sortedStages, stagePath, weakest, type Funnel as FunnelData, type Skill } from '../../lib/funnel'

/** Level as five small dots, filled with the accent. */
export function Dots({ level, size = 6 }: { level: number; size?: number }) {
  return (
    <span className="flex items-center gap-1" role="img" aria-label={`Level ${level} of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={cn('rounded-full', i <= level ? 'bg-accent' : 'bg-white/[0.12]')} style={{ width: size, height: size }} />
      ))}
    </span>
  )
}

const STEP = 36
const WIDEST = 1040
const clampK = (k: number) => Math.min(1.5, Math.max(0.5, Math.round(k * 20) / 20))

/** Move focus between skill cards with the arrow keys. */
function onCardKey(e: KeyboardEvent<HTMLButtonElement>) {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
  const cards = [...document.querySelectorAll<HTMLButtonElement>('[data-skill-card]')]
  const i = cards.indexOf(e.currentTarget)
  let to: HTMLButtonElement | undefined
  if (e.key === 'ArrowLeft') to = cards[i - 1]
  else if (e.key === 'ArrowRight') to = cards[i + 1]
  else {
    // nearest card in the row above or below
    const r = e.currentTarget.getBoundingClientRect()
    const dir = e.key === 'ArrowUp' ? -1 : 1
    let best = Infinity
    for (const c of cards) {
      const b = c.getBoundingClientRect()
      const dy = (b.top - r.top) * dir
      if (dy < 8) continue
      const d = dy * 4 + Math.abs(b.left - r.left)
      if (d < best) ((best = d), (to = c))
    }
  }
  if (to) {
    e.preventDefault()
    to.focus()
    to.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }
}

function AddSkill({ onAdd }: { onAdd: (name: string) => void }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-[12px] text-muted transition-colors hover:text-text-2">
        + Add skill
      </button>
    )
  const done = () => {
    setOpen(false)
    setName('')
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (name.trim()) onAdd(name)
        done()
      }}
    >
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={done}
        onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), done())}
        maxLength={80}
        placeholder="Skill name, then Enter"
        aria-label="New skill name"
        className="h-7 w-56 rounded-[8px] border border-line bg-white/[0.03] px-2.5 text-[12px] text-text outline-none placeholder:text-muted focus:border-line-2"
      />
    </form>
  )
}

type Props = { funnel: FunnelData; openId: string | null; onOpen: (id: string) => void; onAdd: (stageId: string, name: string) => void }

/** The stages of a face-to-face sale, top to bottom, each a panel of skill cards. */
export function Funnel({ funnel, openId, onOpen, onAdd }: Props) {
  const reduce = useReducedMotion()
  const [k, setK] = useState(1)
  const stages = useMemo(() => sortedStages(funnel), [funnel])
  const weak = useMemo(() => new Set(weakest(funnel).map((s) => s.id)), [funnel])
  const ctl = 'grid size-8 place-items-center text-text-2 transition-colors hover:bg-white/[0.06] hover:text-text'

  const card = (s: Skill) => {
    const on = openId === s.id
    return (
      <li key={s.id}>
        <button
          type="button"
          id={`skill-${s.id}`}
          data-skill-card
          onClick={() => onOpen(s.id)}
          onKeyDown={onCardKey}
          aria-expanded={on}
          title={weak.has(s.id) ? 'One of your weakest started skills: worth a drill' : undefined}
          className={cn(
            'flex h-[92px] w-full flex-col justify-between rounded-[14px] border px-4 py-3 text-left transition-colors',
            on ? 'border-line-2 bg-surface-3' : weak.has(s.id) ? 'border-accent/35 bg-surface-2 hover:border-accent/60' : 'border-line bg-surface-2 hover:border-line-2',
          )}
        >
          <span className="min-w-0">
            <span className="block truncate text-[13px] text-text">{s.name}</span>
            <span className="num mt-0.5 block truncate text-[10.5px] text-muted">{pathOf(funnel, s)}</span>
          </span>
          <span className="flex items-center justify-between gap-2">
            <Dots level={s.level} />
            <span className="num truncate text-[10.5px] text-muted">
              {s.lines.length} line{s.lines.length === 1 ? '' : 's'} · {s.notes.length} note{s.notes.length === 1 ? '' : 's'}
            </span>
          </span>
        </button>
      </li>
    )
  }

  return (
    <div className="relative h-full overflow-hidden">
      <div
        id="funnel-scroll"
        className="thin-scroll absolute inset-0 overflow-auto"
        style={{ backgroundImage: 'radial-gradient(rgb(255 255 255 / 0.05) 1px, transparent 1px)', backgroundSize: `${24 * k}px ${24 * k}px` }}
      >
        <p className="num px-4 pt-3 text-[12px] text-muted">
          {funnel.skills.length} skill{funnel.skills.length === 1 ? '' : 's'} · avg level {average(funnel.skills).toFixed(1)}
        </p>
        <div className="flex flex-col items-center px-4 pb-24 pt-5 sm:px-8" style={{ zoom: k }}>
          {stages.map((st, i) => {
            const skills = skillsIn(funnel, st.id)
            return (
              <Fragment key={st.id}>
                {i > 0 && (
                  <svg width={40} height={28} aria-hidden className="shrink-0 overflow-visible">
                    <motion.path
                      d="M20,0 C20,10 20,18 20,28"
                      fill="none"
                      stroke="rgb(255 199 153 / 0.45)"
                      strokeWidth={1.25}
                      initial={{ pathLength: reduce ? 1 : 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: reduce ? 0 : 0.5, delay: reduce ? 0 : i * 0.06, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </svg>
                )}
                <motion.section
                  id={`stage-${st.slug}`}
                  aria-label={`Stage ${st.position}: ${st.name}`}
                  className="panel w-full scroll-mt-12"
                  style={{ maxWidth: WIDEST - i * STEP }}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: reduce ? 0 : 0.45, delay: reduce ? 0 : i * 0.06, ease: [0.22, 1, 0.36, 1] }}
                >
                  <header className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-5 pt-4">
                    <span className="num text-[11.5px] text-muted">{stagePath(st)}</span>
                    <h3 className="text-[13px] font-normal text-text">{st.name}</h3>
                    <p className="text-[12px] text-muted">{st.purpose}</p>
                    <span className="num ml-auto text-[11px] text-muted">avg {average(skills).toFixed(1)}</span>
                  </header>
                  <ul className="grid grid-cols-[repeat(auto-fill,minmax(212px,1fr))] gap-3 px-4 pt-3">{skills.map(card)}</ul>
                  <div className="flex min-h-7 items-center px-5 pb-3 pt-2.5">
                    <AddSkill onAdd={(name) => onAdd(st.id, name)} />
                  </div>
                </motion.section>
              </Fragment>
            )
          })}
        </div>
      </div>

      <div className="glass-bar absolute bottom-4 right-4 flex overflow-hidden rounded-[10px] border border-line">
        <button type="button" className={ctl} aria-label="Zoom out" onClick={() => setK((v) => clampK(v - 0.1))}>
          <Minus size={14} strokeWidth={1.5} />
        </button>
        <span className="num grid w-12 place-items-center border-x border-line text-[11px] text-muted" aria-live="off">
          {Math.round(k * 100)}%
        </span>
        <button type="button" className={ctl} aria-label="Zoom in" onClick={() => setK((v) => clampK(v + 0.1))}>
          <Plus size={14} strokeWidth={1.5} />
        </button>
        <button type="button" className={cn(ctl, 'border-l border-line')} aria-label="Reset zoom" onClick={() => setK(1)}>
          <Scan size={14} strokeWidth={1.5} />
        </button>
      </div>
    </div>
  )
}
