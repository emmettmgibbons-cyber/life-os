import { motion } from 'framer-motion'
import { useMemo } from 'react'
import { GlassCard } from '../../components'
import { cn } from '../../lib/cn'
import { SKILL_LABEL, SKILL_XP_PER_LEVEL, skillStats, type Skill } from '../../lib/progress'
import { useStore } from '../../lib/store'
import { SKILL_ICON } from './skillIcons'

/** Four skills, each with its own level. Click one to filter the chart and the feed. */
export function Skills({ selected, onSelect, className }: { selected: Skill | null; onSelect: (s: Skill | null) => void; className?: string }) {
  const { logs } = useStore()
  const stats = useMemo(() => skillStats(logs), [logs])

  return (
    <GlassCard
      title="Skills"
      meta={selected ? <button type="button" onClick={() => onSelect(null)} className="label !text-[9.5px] hover:!text-text">clear ×</button> : <span className="label !text-[9.5px]">click to focus</span>}
      padding="lg"
      tilt={2}
      className={cn('h-full', className)}
    >
      <ul className="flex flex-col gap-1.5">
        {stats.map((s) => {
          const Icon = SKILL_ICON[s.id]
          const on = selected === s.id
          const dim = selected !== null && !on
          return (
            <li key={s.id}>
              <motion.button
                type="button"
                onClick={() => onSelect(on ? null : s.id)}
                aria-pressed={on}
                whileTap={{ scaleX: 1.02, scaleY: 0.95 }}
                className={cn(
                  'group/skill w-full rounded-xl border px-3 py-2.5 text-left transition-[background-color,border-color,opacity] duration-300',
                  on ? 'border-accent/35 bg-accent/[0.07]' : 'border-transparent hover:border-white/[0.07] hover:bg-white/[0.03]',
                  dim && 'opacity-45 hover:opacity-100',
                )}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className={cn('size-4 shrink-0 transition-colors', on ? 'text-accent' : 'text-muted group-hover/skill:text-text')} />
                  <span className="text-[13.5px] text-text">{SKILL_LABEL[s.id]}</span>
                  <span className="ml-auto font-mono text-[11px] text-muted">
                    <span className="hidden group-hover/skill:inline">
                      {s.into}/{SKILL_XP_PER_LEVEL} ·{' '}
                    </span>
                    <span className={cn('font-semibold', on ? 'text-accent' : 'text-text')}>Lv {s.level}</span>
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                  <motion.div
                    className="h-full rounded-full bg-accent shadow-[0_0_8px_rgb(var(--accent-rgb)/0.5)]"
                    initial={{ width: 0 }}
                    animate={{ width: `${(s.into / SKILL_XP_PER_LEVEL) * 100}%` }}
                    transition={{ type: 'spring', stiffness: 80, damping: 18 }}
                  />
                </div>
              </motion.button>
            </li>
          )
        })}
      </ul>
    </GlassCard>
  )
}
