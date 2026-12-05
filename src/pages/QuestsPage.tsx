import { motion } from 'framer-motion'
import { Lock } from 'lucide-react'
import { useState } from 'react'
import { GlassCard, PageHeader, Ticker } from '../components'
import type { Achievement } from '../lib/achievements'
import { cn } from '../lib/cn'
import { fmtX, MULTIPLIERS, multiplierFor } from '../lib/progress'
import { useStore } from '../lib/store'
import { Quests } from './dashboard/Quests'
import { StreakCard } from './dashboard/StreakCard'

type Filter = 'all' | 'earned' | 'locked'

function Badge({ a, index }: { a: Achievement; index: number }) {
  const Icon = a.icon
  const pct = a.target ? a.value / a.target : 0
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index, 14) * 0.03, duration: 0.35, ease: [0.22, 1, 0.36, 1] }} className="h-full">
      <GlassCard
        padding="md"
        tilt={a.earned ? 5 : 2}
        lift={a.earned ? 4 : 1}
        className={cn('h-full', !a.earned && 'opacity-[0.55] grayscale hover:opacity-80')}
        aria-label={`${a.title}: ${a.earned ? 'earned' : `locked, ${a.value} of ${a.target}`}`}
      >
        <div className="flex items-start gap-3.5">
          {/* badge medallion */}
          <span className="relative grid size-14 shrink-0 place-items-center">
            <span
              className={cn(
                'absolute inset-0 rounded-2xl border transition-shadow duration-500',
                a.earned
                  ? 'border-accent/50 bg-accent/[0.12] shadow-[0_0_24px_-4px_rgb(var(--accent-rgb)/0.6),inset_0_1px_0_rgba(255,255,255,0.25)]'
                  : 'border-white/[0.08] bg-white/[0.03] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]',
              )}
            />
            {a.earned && <span aria-hidden className="absolute inset-0 rounded-2xl bg-[linear-gradient(135deg,rgba(255,255,255,0.22),transparent_45%)]" />}
            <Icon className={cn('relative size-6', a.earned ? 'text-accent drop-shadow-[0_0_8px_rgb(var(--accent-rgb)/0.8)]' : 'text-muted')} strokeWidth={1.7} />
            {!a.earned && (
              <span className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full border border-white/10 bg-surface-2">
                <Lock className="size-2.5 text-muted" />
              </span>
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className={cn('block text-[14px] font-semibold tracking-[-0.01em]', a.earned ? 'text-text' : 'text-text/70')}>{a.title}</span>
            <span className="mt-0.5 block text-[12px] leading-snug text-muted">{a.desc}</span>
          </span>
        </div>
        <div className="mt-4">
          {a.earned ? (
            <p className="flex justify-between font-mono text-[10.5px] uppercase tracking-[0.12em]">
              <span className="text-accent">✓ earned</span>
              <span className="text-muted">{a.earnedAt ? new Date(a.earnedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''}</span>
            </p>
          ) : (
            <>
              <div className="h-1 overflow-hidden rounded-full bg-white/[0.06]">
                <div className="h-full rounded-full bg-white/30" style={{ width: `${pct * 100}%` }} />
              </div>
              <p className="mt-1.5 flex justify-between font-mono text-[10.5px] text-muted">
                <span>locked</span>
                <span>
                  {a.value.toLocaleString('en-US')}/{a.target.toLocaleString('en-US')}
                </span>
              </p>
            </>
          )}
        </div>
      </GlassCard>
    </motion.div>
  )
}

export function QuestsPage() {
  const s = useStore()
  const [filter, setFilter] = useState<Filter>('all')
  const earned = s.achievements.filter((a) => a.earned).length
  const list = s.achievements
    .filter((a) => (filter === 'all' ? true : filter === 'earned' ? a.earned : !a.earned))
    // earned first (newest first), then locked by closeness
    .sort((x, y) => Number(y.earned) - Number(x.earned) || (y.earnedAt ?? 0) - (x.earnedAt ?? 0) || y.value / y.target - x.value / x.target)
  const m = multiplierFor(s.streak)

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <PageHeader
        eyebrow="QUESTS"
        title="Side quests."
        sub={`Three new quests every day, built from your activity types. Any log counts toward your streak${s.rules.streakMultiplier ? `: ${fmtX(m.x)} XP right now` : ''}.`}
      />

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-12">
        <Quests className="md:col-span-2 lg:col-span-7" />
        <div className="flex flex-col gap-4 lg:col-span-5">
          <div>
            <StreakCard />
          </div>
          <GlassCard title="Record" padding="lg" tilt={2} className="flex-1">
            <div className="grid grid-cols-3 gap-3">
              {[
                ['best streak', s.bestStreak, 'd'],
                ['quests done', s.questsDone, ''],
                ['full clears', s.fullClears, ''],
              ].map(([label, v, unit]) => (
                <div key={label as string}>
                  <p className="label !text-[9.5px]">{label}</p>
                  <p className="mt-1 font-mono text-2xl font-semibold">
                    <Ticker value={v as number} />
                    <span className="text-sm text-muted">{unit}</span>
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-4 font-mono text-[11px] text-muted">
              tiers: {MULTIPLIERS.map((t) => `${t.days ? `${t.days}d ` : ''}${fmtX(t.x)}`).join(' · ')}
            </p>
          </GlassCard>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="label">// ACHIEVEMENTS</p>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-[-0.03em]">
              <span className="font-mono text-accent">{earned}</span>
              <span className="text-muted">/{s.achievements.length}</span> unlocked
            </h2>
          </div>
          <div className="inline-flex rounded-full border border-white/[0.07] bg-white/[0.025] p-0.5">
            {(['all', 'earned', 'locked'] as Filter[]).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
                className={cn('rounded-full px-3 py-1 text-[12px] font-medium capitalize transition-colors', filter === f ? 'bg-white/[0.08] text-text' : 'text-muted hover:text-text')}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-white/[0.06]">
          <motion.div className="h-full rounded-full bg-accent shadow-[0_0_10px_rgb(var(--accent-rgb)/0.6)]" initial={{ width: 0 }} animate={{ width: `${(earned / s.achievements.length) * 100}%` }} transition={{ type: 'spring', stiffness: 70, damping: 18 }} />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {list.map((a, i) => (
            <Badge key={a.id} a={a} index={i} />
          ))}
          {list.length === 0 && <p className="col-span-full py-8 text-center font-mono text-[12.5px] text-muted">{filter === 'earned' ? 'No badges yet. Get to work.' : 'All unlocked. Legend.'}</p>}
        </div>
      </section>
    </div>
  )
}
