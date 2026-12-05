import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, ChevronDown, RotateCcw, Target, X } from 'lucide-react'
import { useState } from 'react'
import { GlassCard, HeadLink } from '../../components'
import { fmtAmount, useActions } from '../../lib/actions'
import { cn } from '../../lib/cn'
import { fmtX, SKILL_LABEL, type Skill } from '../../lib/progress'
import { useStore, VERSION_PREFIX } from '../../lib/store'
import { formatClock, timeAgo } from '../../lib/time'
import { useUI } from '../../lib/ui'
import { EMPTY_COPY } from '../shared'
import { SKILL_ICON } from './skillIcons'

function Chip({ children, onClear }: { children: React.ReactNode; onClear: () => void }) {
  return (
    <button type="button" onClick={onClear} className="flex items-center gap-1 rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 text-[11px] text-accent">
      {children}
      <X className="size-3" />
    </button>
  )
}

/** Recent commits; filtered by the selected skill/day. Click a row for details. */
export function Activity({
  skill,
  day,
  onClearSkill,
  onClearDay,
  className,
}: {
  skill: Skill | null
  day: string | null
  onClearSkill: () => void
  onClearDay: () => void
  className?: string
}) {
  const { items } = useStore()
  const actions = useActions()
  const { navigate } = useUI()
  const [open, setOpen] = useState<string | null>(null)

  const rows = items.filter((l) => (!skill || l.skill === skill) && (!day || l.date === day)).slice(0, 7)
  const dayLabel = day ? new Date(`${day}T12:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : ''

  return (
    <GlassCard
      title="Recent activity"
      meta={<HeadLink onClick={() => navigate('log')}>View all <ArrowRight className="size-3" /></HeadLink>}
      padding="lg"
      static
      className={cn('h-full', className)}
    >
      {(skill || day) && (
        <div className="-mt-1 mb-3 flex flex-wrap gap-1.5">
          {skill && <Chip onClear={onClearSkill}>{SKILL_LABEL[skill]}</Chip>}
          {day && <Chip onClear={onClearDay}>{dayLabel}</Chip>}
        </div>
      )}
      {rows.length === 0 ? (
        <p className="py-6 text-center font-mono text-[12.5px] text-muted">{skill || day ? 'Nothing logged here. Get to work.' : EMPTY_COPY}</p>
      ) : (
        <ul className="flex flex-col">
          <AnimatePresence initial={false}>
            {rows.map((l) => {
              const s = l.skill
              const Icon = l.quest ? Target : SKILL_ICON[s]
              const isOpen = open === l.id
              return (
                <motion.li key={l.id} layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 36 }}>
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? null : l.id)}
                    aria-expanded={isOpen}
                    className={cn('group/row flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors', isOpen ? 'bg-white/[0.04]' : 'hover:bg-white/[0.03]')}
                  >
                    <span className={cn('grid size-9 shrink-0 place-items-center rounded-full border transition-colors', l.quest ? 'border-accent/35 bg-accent/10 text-accent' : 'border-white/[0.08] bg-surface-3 text-text/80 group-hover/row:text-accent')}>
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] text-text">
                        {l.quest ? <>Quest complete <span className="text-muted">· {l.quest.title}</span></> : <>
                          {l.label} <span className="font-mono text-[12px] text-text/60">{fmtAmount(l.amount, l.unit)}</span>
                          {l.note && <span className="text-muted"> · {l.note}</span>}
                        </>}
                      </span>
                      <span className="text-[11.5px] text-muted/80">
                        {SKILL_LABEL[s]} · {timeAgo(l.ts)}
                      </span>
                    </span>
                    <span className="font-mono text-[12.5px] font-medium text-accent">+{l.xp}</span>
                    <ChevronDown className={cn('size-3.5 shrink-0 text-muted transition-transform', isOpen && 'rotate-180')} />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                        <div className="mx-2 mb-2 flex flex-wrap items-center gap-x-5 gap-y-1 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 font-mono text-[11.5px] text-muted">
                          <span>{l.quest ? 'bonus' : `${fmtAmount(l.amount, l.unit)} × ${l.rate}`}</span>
                          <span>{fmtX(l.mult)}</span>
                          <span>{formatClock(new Date(l.ts), false)}</span>
                          <span>{VERSION_PREFIX}{l.build}</span>
                          <span>{l.hash}</span>
                          {l.synthetic ? (
                            <span className="ml-auto text-muted/70">auto · daily quest</span>
                          ) : (
                            <button type="button" onClick={() => actions.remove(l)} className="ml-auto flex items-center gap-1 rounded-md px-1.5 py-0.5 text-text/80 transition-colors hover:bg-white/[0.06] hover:text-text">
                              <RotateCcw className="size-3" /> Revert
                            </button>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.li>
              )
            })}
          </AnimatePresence>
        </ul>
      )}
    </GlassCard>
  )
}
