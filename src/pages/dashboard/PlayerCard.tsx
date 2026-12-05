import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Lock } from 'lucide-react'
import { useState } from 'react'
import { GlassCard, Ticker } from '../../components'
import { cn } from '../../lib/cn'
import { RANKS, rankFor } from '../../lib/progress'
import { useStore, XP_PER_LEVEL } from '../../lib/store'

const SIZE = 208
const STROKE = 10
const R = (SIZE - STROKE) / 2 - 8
const TICKS = 60

/** Animated ring showing progress to the next level. Hover shows the percentage. */
function XpRing({ level, pct, title }: { level: number; pct: number; title: string }) {
  const reduce = useReducedMotion()
  const [hover, setHover] = useState(false)
  return (
    <div
      className="relative mx-auto transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-[1.03]"
      style={{ width: SIZE, height: SIZE }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} className="-rotate-90">
        {/* tick marks */}
        {Array.from({ length: TICKS }, (_, i) => {
          const a = (i / TICKS) * Math.PI * 2
          const r1 = SIZE / 2 - 2
          const r2 = SIZE / 2 - (i % 5 === 0 ? 7 : 5)
          const on = i / TICKS < pct
          return (
            <line
              key={i}
              x1={SIZE / 2 + Math.cos(a) * r1}
              y1={SIZE / 2 + Math.sin(a) * r1}
              x2={SIZE / 2 + Math.cos(a) * r2}
              y2={SIZE / 2 + Math.sin(a) * r2}
              strokeWidth={1}
              style={{ stroke: on ? 'rgb(var(--accent-rgb) / 0.55)' : 'rgba(255,255,255,0.1)', transition: 'stroke 600ms' }}
            />
          )
        })}
        <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" strokeWidth={STROKE} style={{ stroke: 'rgba(255,255,255,0.06)' }} />
        <motion.circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          fill="none"
          strokeWidth={STROKE}
          strokeLinecap="round"
          style={{ stroke: 'var(--color-accent)', filter: 'drop-shadow(0 0 6px rgb(var(--accent-rgb) / 0.6))' }}
          initial={{ pathLength: reduce ? pct : 0 }}
          animate={{ pathLength: Math.max(0.001, pct) }}
          transition={{ type: 'spring', stiffness: 40, damping: 14, mass: 1 }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="label !text-[9.5px]">{hover ? 'progress' : 'level'}</span>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={hover ? 'pct' : 'lvl'}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="font-mono text-5xl font-semibold leading-none tracking-tight text-text"
          >
            {hover ? `${Math.round(pct * 100)}%` : <Ticker value={level} />}
          </motion.span>
        </AnimatePresence>
        <span className="mt-2 rounded-full border border-accent/30 bg-accent/10 px-2.5 py-0.5 text-[11px] font-medium text-accent">{title}</span>
      </div>
    </div>
  )
}

export function PlayerCard({ className }: { className?: string }) {
  const { level, totalXp, settings } = useStore()
  const [ranks, setRanks] = useState(false)
  const rank = rankFor(level)
  const into = totalXp % XP_PER_LEVEL
  const pct = into / XP_PER_LEVEL

  return (
    <GlassCard
      title="Player"
      meta={
        <span className="label !text-[9.5px] transition-colors group-hover:!text-text">{ranks ? '← back' : 'ranks →'}</span>
      }
      padding="lg"
      className={cn('flex h-full cursor-pointer flex-col', className)}
      bodyClassName="flex flex-1 flex-col"
      onClick={() => setRanks((r) => !r)}
      role="button"
      aria-pressed={ranks}
      aria-label="Player card. Click to toggle the rank ladder."
    >
      <AnimatePresence mode="wait" initial={false}>
        {!ranks ? (
          <motion.div key="ring" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.22 }} className="flex flex-1 flex-col">
            <p className="text-[13px] text-muted">
              <span className="font-medium text-text">{settings.name}</span> · {rank.title}
            </p>
            <div className="flex flex-1 items-center py-5">
              <XpRing level={level} pct={pct} title={rank.title} />
            </div>
            <div className="grid grid-cols-2 gap-3 border-t border-white/[0.06] pt-4">
              <div>
                <p className="label !text-[9.5px]">total xp</p>
                <Ticker value={totalXp} className="mt-1 block font-mono text-xl font-semibold text-accent" />
              </div>
              <div className="text-right">
                <p className="label !text-[9.5px]">to lvl {level + 1}</p>
                <Ticker value={XP_PER_LEVEL - into} format={(v) => `${Math.round(v).toLocaleString('en-US')} xp`} className="mt-1 block font-mono text-xl font-semibold" />
              </div>
            </div>
            {rank.next && (
              <p className="mt-3 text-[12px] text-muted">
                {rank.next.title} unlocks at <span className="font-mono text-text/80">lvl {rank.next.from}</span>
              </p>
            )}
          </motion.div>
        ) : (
          <motion.ol key="ranks" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.22 }} className="flex flex-1 flex-col gap-2 pt-1">
            {RANKS.map((r, i) => {
              const done = i < rank.index
              const current = i === rank.index
              const to = RANKS[i + 1]?.from
              return (
                <motion.li
                  key={r.title}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className={cn(
                    'flex items-center gap-3 rounded-xl border px-3 py-3',
                    current ? 'border-accent/40 bg-accent/[0.08]' : 'border-white/[0.06] bg-white/[0.02]',
                  )}
                >
                  <span className={cn('grid size-7 place-items-center rounded-lg font-mono text-[11px]', current ? 'bg-accent text-black' : done ? 'bg-white/10 text-text' : 'bg-white/[0.04] text-muted')}>
                    {i < rank.index || current ? i + 1 : <Lock className="size-3" />}
                  </span>
                  <span className={cn('text-[14px]', current ? 'font-medium text-text' : done ? 'text-text/80' : 'text-muted')}>{r.title}</span>
                  <span className="ml-auto font-mono text-[11px] text-muted">
                    lvl {r.from}
                    {to ? `–${to - 1}` : '+'}
                  </span>
                </motion.li>
              )
            })}
          </motion.ol>
        )}
      </AnimatePresence>
    </GlassCard>
  )
}
