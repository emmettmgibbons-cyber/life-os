import { ArrowRight, Lightbulb } from 'lucide-react'
import { useMemo } from 'react'
import { Avatar, Button, GlassCard, HeadLink } from '../../components'
import { comparePeriod, hourHistogram, kindBreakdown } from '../../lib/stats'
import { useStore } from '../../lib/store'
import { startOfWeek, timeAgo } from '../../lib/time'
import { useUI } from '../../lib/ui'
import { EMPTY_COPY } from '../shared'

/** Data-driven tip (the "Shop Advisor" panel). */
export function Advisor() {
  const { logs, todayLogs, streak } = useStore()
  const { openPalette, navigate } = useUI()

  const tip = useMemo(() => {
    if (!logs.length) return { title: 'Advice needs data.', body: 'Log a few sessions and this panel starts telling you where your hours go.', cta: 'Ship it', go: () => openPalette('log ') }
    if (!todayLogs.length && streak > 0)
      return { title: `${streak}d streak on the line.`, body: 'Nothing shipped today yet. One short session keeps it alive.', cta: 'Ship it', go: () => openPalette('log ') }
    const hist = hourHistogram(logs, Date.now() - 30 * 86_400_000)
    const peak = hist.indexOf(Math.max(...hist))
    const { current, previous } = comparePeriod(logs, 'week')
    if (current.xp < previous.xp)
      return { title: 'Behind last week’s pace.', body: `${previous.xp - current.xp} XP behind where you were this time last week. Close the gap tonight.`, cta: 'Open log', go: () => navigate('log') }
    return {
      title: `Your peak hour is ${String(peak).padStart(2, '0')}:00.`,
      body: 'Most of your XP lands in that window. Protect it: no meetings, no feeds.',
      cta: 'See the log',
      go: () => navigate('log'),
    }
  }, [logs, todayLogs.length, streak, openPalette, navigate])

  return (
    <GlassCard title="Advisor" padding="lg" tilt={2}>
      <div className="flex gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04]">
          <Lightbulb className="size-4 text-accent" />
        </span>
        <div className="min-w-0">
          <p className="text-[14px] font-medium leading-snug">{tip.title}</p>
          <p className="mt-1 text-[13px] leading-relaxed text-muted">{tip.body}</p>
        </div>
      </div>
      <Button size="sm" className="mt-4" onClick={tip.go}>
        {tip.cta}
      </Button>
    </GlassCard>
  )
}

/** Top streams this week (the "Products" panel). */
export function Breakdown() {
  const { logs } = useStore()
  const { navigate } = useUI()
  const rows = useMemo(() => kindBreakdown(logs, startOfWeek().getTime()).slice(0, 4), [logs])

  return (
    <GlassCard title="This week" meta={<HeadLink onClick={() => navigate('log')}>See all <ArrowRight className="size-3" /></HeadLink>} padding="lg" tilt={2}>
      {rows.length === 0 ? (
        <p className="py-3 font-mono text-[12.5px] text-muted">{EMPTY_COPY}</p>
      ) : (
        <ul className="divide-y divide-white/[0.06]">
          {rows.map((r) => (
            <li key={r.kind} className="flex items-center justify-between py-2.5">
              <span className="text-[13.5px] text-text/90">{r.kind}</span>
              <span className="font-mono text-[17px] font-semibold tabular-nums">{r.xp.toLocaleString('en-US')}</span>
            </li>
          ))}
        </ul>
      )}
    </GlassCard>
  )
}

/** Activity feed (the "Recent activities" panel). */
export function Recent() {
  const { logs, settings } = useStore()
  const { navigate } = useUI()
  const rows = logs.slice(0, 5)

  return (
    <GlassCard title="Recent activity" meta={<HeadLink onClick={() => navigate('log')}>See all <ArrowRight className="size-3" /></HeadLink>} padding="lg" tilt={2}>
      {rows.length === 0 ? (
        <p className="py-3 font-mono text-[12.5px] text-muted">{EMPTY_COPY}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {rows.map((l) => (
            <li key={l.id} className="flex items-center gap-3 rounded-xl py-1.5">
              <Avatar label={l.kind} size={34} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px]">
                  <span className="font-medium text-text">{settings.name}</span> <span className="text-muted">shipped</span>{' '}
                  <span className="text-text">{l.kind}</span>
                </p>
                <p className="text-[11.5px] text-muted/80">{timeAgo(l.ts)}</p>
              </div>
              <span className="font-mono text-[12px] text-accent">+{l.xp}</span>
            </li>
          ))}
        </ul>
      )}
    </GlassCard>
  )
}
