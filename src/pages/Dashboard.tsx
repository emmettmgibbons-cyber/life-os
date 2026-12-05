import { AnimatePresence, motion } from 'framer-motion'
import { Command, Plus, Trophy } from 'lucide-react'
import { Button, GlassCard, PageHeader, ProgressBar, StatNumber } from '../components'
import { useActions } from '../lib/actions'
import { cn } from '../lib/cn'
import { DAILY_TARGET_XP, useStore, VERSION_PREFIX, XP_PER_LEVEL } from '../lib/store'
import { formatClock, formatDuration, timeAgo } from '../lib/time'
import { useUI } from '../lib/ui'
import { CommitRow, EmptyState } from './shared'

const PRESETS: [string, number][] = [
  ['deep-work', 60],
  ['workout', 45],
  ['sales', 60],
  ['reading', 30],
]
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

function headline(todayCount: number) {
  if (todayCount === 0) return 'Back to work.'
  if (todayCount < 3) return 'Shipping.'
  return 'Heads down. Shipping.'
}

export function Dashboard() {
  const s = useStore()
  const actions = useActions()
  const { openPalette, navigate } = useUI()

  const into = s.totalXp % XP_PER_LEVEL
  const todayIdx = (new Date().getDay() + 6) % 7
  const weekMax = Math.max(DAILY_TARGET_XP, ...s.weekByDay)
  const last = s.logs[0]

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <PageHeader
        eyebrow="DASHBOARD"
        title={headline(s.todayLogs.length)}
        sub={
          <>
            It’s <span className="font-mono text-text/80">{formatClock(new Date(), false)}</span>.{' '}
            {s.todayLogs.length} {s.todayLogs.length === 1 ? 'commit' : 'commits'} today · {s.streak}d streak.
          </>
        }
        actions={
          <>
            <Button variant="ghost" icon={<Command />} onClick={() => openPalette()}>
              Command
            </Button>
            <Button variant="primary" icon={<Plus />} onClick={() => openPalette('log ')}>
              Ship it
            </Button>
          </>
        }
      />

      {/* ── Stat row ── */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <GlassCard title="level" padding="sm" bodyClassName="sm:p-5">
          <StatNumber value={s.level} accent showDelta={false} />
        </GlassCard>
        <GlassCard title="total.xp" padding="sm" bodyClassName="sm:p-5">
          <StatNumber value={s.totalXp} accent />
        </GlassCard>
        <GlassCard title="streak" padding="sm" bodyClassName="sm:p-5">
          <StatNumber value={s.streak} suffix="d" />
        </GlassCard>
        <GlassCard title="grind.wk" padding="sm" bodyClassName="sm:p-5">
          <StatNumber value={s.weekMinutes / 60} decimals={1} suffix="h" />
        </GlassCard>
      </section>

      {/* ── Level + shipped today ── */}
      <section className="grid gap-3 sm:gap-4 lg:grid-cols-5">
        <GlassCard title="level.progress" meta={`lvl ${s.level} → ${s.level + 1}`} className="lg:col-span-3" padding="lg">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="label">// XP THIS LEVEL</p>
              <div className="mt-3 flex items-baseline gap-3">
                <StatNumber value={into} accent size="xl" />
                <span className="font-mono text-sm text-muted">/ {XP_PER_LEVEL}</span>
              </div>
            </div>
            <div className="grid size-11 place-items-center rounded-2xl border border-white/10 bg-white/[0.03]">
              <Trophy className="size-[18px] text-accent" />
            </div>
          </div>

          <ProgressBar
            className="mt-6"
            value={into}
            max={XP_PER_LEVEL}
            size="lg"
            label={`${XP_PER_LEVEL - into} xp to next release`}
            valueText={`${Math.round((into / XP_PER_LEVEL) * 100)}%`}
          />

          <p className="label mt-7">// QUICK SHIP</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {PRESETS.map(([k, m]) => (
              <Button key={k} size="sm" icon={<Plus />} onClick={() => actions.log(k, m)}>
                <span className="font-mono">
                  {k} <span className="text-muted">{m}</span>
                </span>
              </Button>
            ))}
          </div>
        </GlassCard>

        <GlassCard title="shipped.today" meta={`${s.todayLogs.length} commits`} className="lg:col-span-2" padding="sm" tilt={3}>
          {s.todayLogs.length === 0 ? (
            <EmptyState />
          ) : (
            <ul className="no-scrollbar -mx-1 flex max-h-[260px] flex-col overflow-y-auto">
              <AnimatePresence initial={false}>
                {s.todayLogs.map((e) => (
                  <CommitRow key={e.id} entry={e} />
                ))}
              </AnimatePresence>
            </ul>
          )}
          <div className="mt-2 flex items-center justify-between border-t border-white/[0.05] px-2 pt-3">
            <span className="font-mono text-xs text-muted">
              today <span className="text-accent">+{s.todayXp}xp</span>
            </span>
            <button type="button" onClick={() => navigate('log')} className="label transition-colors hover:!text-text">
              full log →
            </button>
          </div>
        </GlassCard>
      </section>

      {/* ── Week + status ── */}
      <section className="grid gap-3 sm:gap-4 lg:grid-cols-5">
        <GlassCard title="this.week" meta={`${formatDuration(s.weekMinutes)} logged`} className="lg:col-span-3" padding="lg" tilt={3}>
          <div className="flex h-40 items-end gap-2 sm:gap-3">
            {s.weekByDay.map((xp, i) => {
              const h = (xp / weekMax) * 100
              const isToday = i === todayIdx
              return (
                <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                  <span className={cn('font-mono text-[10px]', xp ? 'text-text/70' : 'text-muted/40')}>{xp || '·'}</span>
                  <div className="relative w-full flex-1 overflow-hidden rounded-lg bg-white/[0.03]">
                    <motion.div
                      className={cn(
                        'absolute inset-x-0 bottom-0 rounded-lg',
                        isToday ? 'bg-accent shadow-[0_0_16px_rgb(var(--accent-rgb)/0.5)]' : 'bg-accent/35',
                      )}
                      initial={{ height: 0 }}
                      animate={{ height: `${h}%` }}
                      transition={{ type: 'spring', stiffness: 90, damping: 18, delay: i * 0.03 }}
                    />
                    {/* daily target line */}
                    <div className="absolute inset-x-0 border-t border-dashed border-white/10" style={{ bottom: `${(DAILY_TARGET_XP / weekMax) * 100}%` }} />
                  </div>
                  <span className={cn('label !text-[10px]', isToday && '!text-accent')}>{DAYS[i]}</span>
                </div>
              )
            })}
          </div>
        </GlassCard>

        <GlassCard title="// status" meta={<span className="blink text-accent">●</span>} className="lg:col-span-2" padding="lg" tilt={3}>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 font-mono text-[12.5px]">
            {[
              ['status', <span className="text-accent">online</span>],
              ['build', `${VERSION_PREFIX}${s.build}`],
              ['last_deploy', last ? `${last.kind} · ${timeAgo(last.ts)}` : '—'],
              ['energy', `${Math.min(100, Math.round((s.todayXp / DAILY_TARGET_XP) * 100))}%`],
              ['streak', `${s.streak}d`],
              ['night_shift', s.settings.nightShift ? 'on' : 'off'],
              ['sound', s.settings.sound ? 'on' : 'muted'],
            ].map(([k, v]) => (
              <div key={k as string} className="contents">
                <dt className="text-muted">{k}</dt>
                <dd className="truncate text-right text-text/90">{v}</dd>
              </div>
            ))}
          </dl>
        </GlassCard>
      </section>
    </div>
  )
}
