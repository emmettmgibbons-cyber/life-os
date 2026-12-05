import { ArrowRight } from 'lucide-react'
import { useMemo } from 'react'
import { Ticker } from '../../components'
import { fmtMinutes } from '../../lib/actions'
import { inRange, periodRange } from '../../lib/engine'
import { useStore } from '../../lib/store'
import { useUI } from '../../lib/ui'
import { fmtHours, minutesOf } from './data'
import { bestStreak, Card, EmptyValue, PillButton, Ring, TextLink } from './kit'

const hero = 'block text-[30px] font-semibold leading-none tracking-[-0.03em] text-text tnum'
const tile = 'w-[86%] shrink-0 snap-start sm:w-[60%] md:w-auto md:col-span-2 xl:col-span-4'

/** Claude Console top row: three calm summary cards. Horizontal snap carousel on phones. */
export function SummaryRow() {
  const s = useStore()
  const { navigate, openPalette } = useUI()
  const month = useMemo(() => {
    const r = periodRange('month')
    return minutesOf(inRange(s.items, r.from, r.to))
  }, [s.items])
  const best = useMemo(() => bestStreak(s.days), [s.days])
  const goal = s.settings.monthlyGoalHours * 60
  const now = new Date()
  const reset = new Date(now.getFullYear(), now.getMonth() + 1, 1).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const pct = Math.min(100, Math.round((month / Math.max(1, goal)) * 100))

  return (
    <div className="-mx-4 -my-1 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 py-1 sm:-mx-6 sm:px-6 md:mx-0 md:grid md:grid-cols-6 md:overflow-visible md:px-0 xl:grid-cols-12 [scrollbar-width:none]">
      <Card title="This month" meta={<PillButton size="sm" onClick={() => openPalette('log ')}>Log time</PillButton>} className={tile}>
        {month ? <Ticker value={month} format={(v) => fmtHours(v)} className={hero} /> : <EmptyValue hint="No time logged this month" />}
        <TextLink className="mt-3 !text-accent" onClick={() => navigate('settings')}>
          Edit monthly goal <ArrowRight className="size-3.5" />
        </TextLink>
      </Card>

      <Card title="Monthly goal" className={tile}>
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            {month ? <Ticker value={month} format={(v) => fmtMinutes(Math.round(v))} className={hero} /> : <span className={`${hero} text-text/40`}>—</span>}
            <p className="mt-2 truncate text-[13px] text-muted">
              of {s.settings.monthlyGoalHours}h · resets {reset}
            </p>
          </div>
          <Ring value={month / Math.max(1, goal)} label={`${pct}% of your ${s.settings.monthlyGoalHours}h goal`} />
        </div>
      </Card>

      <Card title="Streak" className={tile}>
        {s.streak ? (
          <>
            <span className="flex items-baseline gap-2">
              <Ticker value={s.streak} format={(v) => `${Math.round(v)}`} className={hero} />
              <span className="text-[15px] text-text/80">{s.streak === 1 ? 'day' : 'days'}</span>
            </span>
            <p className="mt-2 text-[13px] text-muted">best {Math.max(best, s.streak)}</p>
          </>
        ) : (
          <EmptyValue hint="Log today to start one" />
        )}
      </Card>
    </div>
  )
}
