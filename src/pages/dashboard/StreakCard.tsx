import { AnimatePresence, motion } from 'framer-motion'
import { Flame } from 'lucide-react'
import { useState } from 'react'
import { GlassCard, Ticker } from '../../components'
import { cn } from '../../lib/cn'
import { fmtX, MULTIPLIERS, multiplierFor } from '../../lib/progress'
import { useStore } from '../../lib/store'

/** Flame counter + current multiplier. Click to see the multiplier tiers. */
export function StreakCard({ className }: { className?: string }) {
  const { streak, todayItems, rules } = useStore()
  const on = rules.streakMultiplier
  const [tiers, setTiers] = useState(false)
  const m = multiplierFor(streak)
  const prevDays = MULTIPLIERS[m.index].days
  const toNext = m.next ? m.next.days - streak : 0
  const pct = m.next ? (streak - prevDays) / (m.next.days - prevDays) : 1
  const live = todayItems.length > 0

  return (
    <GlassCard
      title="Streak"
      meta={<span className="label !text-[9.5px] transition-colors group-hover:!text-text">{tiers ? '← back' : 'tiers →'}</span>}
      padding="lg"
      className={cn('h-full cursor-pointer', className)}
      onClick={() => setTiers((t) => !t)}
      role="button"
      aria-pressed={tiers}
    >
      <AnimatePresence mode="wait" initial={false}>
        {!tiers ? (
          <motion.div key="flame" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
            <div className="flex items-center gap-4">
              <div className="relative grid size-16 shrink-0 place-items-center">
                <span className="absolute inset-0 rounded-full transition-opacity duration-500 group-hover:opacity-100" style={{ background: 'radial-gradient(closest-side, rgb(var(--accent-rgb) / 0.35), transparent)', opacity: live ? 0.8 : 0.3 }} />
                <Flame className={cn('flicker relative size-10', live ? 'text-accent' : 'text-muted')} strokeWidth={1.6} fill={live ? 'rgb(var(--accent-rgb) / 0.25)' : 'transparent'} />
              </div>
              <div>
                <div className="flex items-baseline gap-1.5">
                  <Ticker value={streak} className="font-mono text-4xl font-semibold leading-none" />
                  <span className="text-sm text-muted">day{streak === 1 ? '' : 's'}</span>
                </div>
                {on ? (
                  <span className="mt-2 inline-flex rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 font-mono text-[11px] font-medium text-accent">{fmtX(m.x)} XP</span>
                ) : (
                  <span className="mt-2 inline-flex rounded-full border border-white/10 px-2 py-0.5 font-mono text-[11px] text-muted">multiplier off</span>
                )}
              </div>
            </div>
            <div className="mt-4">
              <div className="flex justify-between text-[12px] text-muted">
                <span>{live ? 'Lit today' : 'Not lit today'}</span>
                <span>{!on ? 'Flat XP' : m.next ? <>
                  <span className="font-mono text-text/85">{toNext}d</span> to {fmtX(m.next.x)}
                </> : 'Max multiplier'}</span>
              </div>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/[0.06]">
                <motion.div className="h-full rounded-full bg-accent" initial={{ width: 0 }} animate={{ width: `${pct * 100}%` }} transition={{ type: 'spring', stiffness: 80, damping: 18 }} />
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.ul key="tiers" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="flex flex-col gap-1">
            {MULTIPLIERS.map((t, i) => (
              <li key={t.days} className={cn('flex items-center justify-between rounded-lg px-2.5 py-1.5 font-mono text-[12px]', i === m.index ? 'bg-accent/10 text-accent' : i < m.index ? 'text-text/70' : 'text-muted')}>
                <span>{t.days === 0 ? 'base' : `${t.days}d+`}</span>
                <span className="font-semibold">{fmtX(t.x)}</span>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </GlassCard>
  )
}
