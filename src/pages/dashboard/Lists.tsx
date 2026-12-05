import { ArrowRight, Lightbulb, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { fmtAmount, fmtMinutes } from '../../lib/actions'
import { cn } from '../../lib/cn'
import { inRange, periodRange, type Item } from '../../lib/engine'
import { useStore, VERSION_PREFIX } from '../../lib/store'
import { addDays, dayKey, fromKey, timeAgo } from '../../lib/time'
import { typeIcon } from '../../lib/typeMeta'
import { useUI } from '../../lib/ui'
import { minutesOf, shortDay } from './data'
import { Card, PillButton, TextLink } from './kit'

/** Wix "Shop Advisor": one headline, one sentence, one action, from real data. */
export function Advisor({ className }: { className?: string }) {
  const s = useStore()
  const { navigate, openPalette } = useUI()
  const tip = useMemo(() => {
    const r = periodRange('week')
    const used = new Set(inRange(s.items, r.from, r.to).map((i) => i.type))
    const idle = s.rules.types.find((t) => !used.has(t.id))
    if (!s.items.length) return { head: 'Start with one session', text: 'Log anything you did today. Every card on this page builds from your entries.', cta: 'Log a session', go: () => navigate('log') }
    if (!s.todayItems.length) return { head: 'Nothing logged today', text: s.streak ? `Your ${s.streak}-day streak ends at midnight. Ten minutes keeps it.` : 'One entry today starts a new streak.', cta: 'Log now', go: () => openPalette('log ') }
    if (idle) return { head: `${idle.label} hasn't moved this week`, text: `Even a short session puts it back on the board.`, cta: `Log ${idle.label.toLowerCase()}`, go: () => openPalette(`log ${idle.id} `) }
    return { head: 'Every type touched this week', text: 'All your activity types have entries since Monday. Keep the line moving.', cta: 'Open the log', go: () => navigate('log') }
  }, [s.items, s.rules.types, s.todayItems.length, s.streak, navigate, openPalette])
  return (
    <Card className={className}>
      <div className="flex gap-3.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent/[0.12] text-accent"><Lightbulb className="size-4" /></span>
        <div className="min-w-0">
          <p className="text-[12px] text-muted">Advisor</p>
          <p className="mt-0.5 text-[15px] font-medium text-text">{tip.head}</p>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{tip.text}</p>
          <PillButton size="sm" className="mt-3.5" onClick={tip.go}>{tip.cta}</PillButton>
        </div>
      </div>
    </Card>
  )
}

/** Fintech transactions table. */
export function RecentTable({ className }: { className?: string }) {
  const { items } = useStore()
  const { navigate } = useUI()
  const [q, setQ] = useState('')
  const rows = useMemo(() => {
    const n = q.trim().toLowerCase()
    return items.filter((i) => !n || `${i.label} ${i.note ?? ''}`.toLowerCase().includes(n)).slice(0, 6)
  }, [items, q])
  return (
    <Card
      title="Recent entries"
      meta={
        <>
          <label className="hidden h-8 items-center gap-1.5 rounded-full border border-white/[0.08] bg-surface-3 px-3 text-muted focus-within:border-accent/50 sm:flex">
            <Search className="size-3.5" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search entries" className="w-28 bg-transparent text-[12.5px] text-text outline-none placeholder:text-muted" />
          </label>
          <TextLink onClick={() => navigate('log')}>See all <ArrowRight className="size-3.5" /></TextLink>
        </>
      }
      className={className}
    >
      {rows.length === 0 ? (
        <div className="py-8 text-center">
          <p className="text-[13.5px] text-muted">{q ? 'No entries match.' : 'No entries yet. Log your first session.'}</p>
          {!q && <PillButton size="sm" className="mt-3" onClick={() => navigate('log')}>Log a session</PillButton>}
        </div>
      ) : (
        <div className="-mx-[18px] overflow-x-auto px-[18px] sm:-mx-6 sm:px-6">
          <table className="w-full min-w-[560px] text-left text-[13.5px]">
            <thead>
              <tr className="text-[12px] text-muted">
                <th className="pb-2 pr-3 font-normal">Activity</th>
                <th className="pb-2 pr-3 font-normal">Date</th>
                <th className="pb-2 pr-3 text-right font-normal">Amount</th>
                <th className="pb-2 pr-3 font-normal">Note</th>
                <th className="pb-2 text-right font-normal">Build</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((i) => {
                const Icon = typeIcon(i.type)
                return (
                  <tr key={i.id} className="h-[52px] border-t border-white/[0.06] transition-colors hover:bg-surface-3">
                    <td className="pr-3">
                      <span className="flex items-center gap-2.5">
                        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-3 text-text/80 ring-1 ring-white/[0.06]"><Icon className="size-3.5" /></span>
                        <span className="max-w-[140px] truncate font-medium text-text" title={i.label}>{i.label}</span>
                      </span>
                    </td>
                    <td className="whitespace-nowrap pr-3 text-muted">{fromKey(i.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                    <td className="whitespace-nowrap pr-3 text-right font-medium text-text tnum">{fmtAmount(i.amount, i.unit)}</td>
                    <td className="max-w-[180px] truncate pr-3 text-muted" title={i.note}>{i.note || '—'}</td>
                    <td className="text-right">
                      <span className="rounded-md bg-surface-3 px-1.5 py-0.5 font-mono text-[11px] text-muted ring-1 ring-white/[0.06]">{VERSION_PREFIX}{i.build}</span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}

const WD = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

/** Fintech "money movement": seven bars, today highlighted with its own pill. */
export function Movement({ className }: { className?: string }) {
  const { items } = useStore()
  const { days, prev } = useMemo(() => {
    const today = dayKey(Date.now())
    const by = new Map<string, Item[]>()
    for (const i of items) by.set(i.date, [...(by.get(i.date) ?? []), i])
    const days = Array.from({ length: 7 }, (_, k) => {
      const key = addDays(today, k - 6)
      return { key, v: minutesOf(by.get(key) ?? []), today: key === today, d: WD[(fromKey(key).getDay() + 6) % 7] }
    })
    let prev = 0
    for (let k = 7; k < 14; k++) prev += minutesOf(by.get(addDays(today, -k)) ?? [])
    return { days, prev }
  }, [items])
  const max = Math.max(60, ...days.map((d) => d.v))
  const total = days.reduce((a, d) => a + d.v, 0)
  const t = days[6]
  return (
    <Card title="Movement" className={className}>
      <div className="flex justify-between gap-4">
        <div>
          <p className="text-[12px] text-muted">Last 7 days</p>
          <p className="mt-1 text-[20px] font-semibold tracking-[-0.02em] tnum">{total ? fmtMinutes(total) : '—'}</p>
        </div>
        <div className="text-right">
          <p className="text-[12px] text-muted">The 7 days before</p>
          <p className="mt-1 text-[20px] font-semibold tracking-[-0.02em] text-text/70 tnum">{prev ? fmtMinutes(prev) : '—'}</p>
        </div>
      </div>
      <div className="mt-6 flex h-[150px] items-end gap-2 sm:gap-3">
        {days.map((d) => (
          <div key={d.key} className="group relative flex h-full flex-1 flex-col items-center justify-end gap-2" title={d.today ? undefined : `${shortDay(fromKey(d.key))} · ${fmtMinutes(d.v)}`}>
            {d.today && (
              <span className="absolute whitespace-nowrap rounded-full bg-surface-3 px-2.5 py-1 text-[11.5px] font-medium text-text ring-1 ring-white/10 tnum" style={{ bottom: Math.max(6, (d.v / max) * 96) + 34 }}>
                {shortDay(fromKey(t.key))} · {fmtMinutes(t.v)}
              </span>
            )}
            <span
              className={cn('w-full max-w-[44px] rounded-lg transition-colors', d.today ? 'bg-accent shadow-[0_0_16px_rgb(var(--accent-rgb)/0.4)]' : 'bg-white/[0.12] group-hover:bg-white/[0.2]')}
              style={{ height: Math.max(6, Math.round((d.v / max) * 96)) }}
            />
            <span className={cn('text-[11.5px]', d.today ? 'text-text' : 'text-muted')}>{d.d}</span>
          </div>
        ))}
      </div>
    </Card>
  )
}

/** Wix "Products": types with entry counts. */
export function TypesList({ className }: { className?: string }) {
  const s = useStore()
  const { navigate } = useUI()
  const counts = useMemo(() => {
    const m = new Map<string, number>()
    for (const i of s.items) m.set(i.type, (m.get(i.type) ?? 0) + 1)
    return m
  }, [s.items])
  return (
    <Card title="Activity types" meta={<TextLink onClick={() => navigate('settings')}>Manage <ArrowRight className="size-3.5" /></TextLink>} className={className}>
      <ul>
        {s.rules.types.map((t) => {
          const Icon = typeIcon(t.id)
          return (
            <li key={t.id} className="flex items-center gap-3 border-t border-white/[0.06] py-3 first:border-0 first:pt-0">
              <Icon className="size-4 shrink-0 text-muted" />
              <span className="min-w-0 flex-1 truncate text-[13.5px] text-text/90" title={t.label}>{t.label}</span>
              <span className="text-[15px] font-semibold text-text tnum">{counts.get(t.id) ?? 0}</span>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

function line(i: Item) {
  if (i.unit === 'pages') return `${i.amount} pages`
  if (i.unit === 'reps') return `${i.amount} reps`
  return fmtMinutes(i.amount)
}

/** Wix "Recent activities" feed. */
export function Feed({ className }: { className?: string }) {
  const { items } = useStore()
  const { navigate } = useUI()
  const rows = items.slice(0, 5)
  return (
    <Card title="Recent activities" meta={<TextLink onClick={() => navigate('log')}>See all <ArrowRight className="size-3.5" /></TextLink>} className={className}>
      {rows.length === 0 ? (
        <p className="py-6 text-center text-[13.5px] text-muted">No activity in the last 7 days</p>
      ) : (
        <ol className="relative flex flex-col gap-5 before:absolute before:bottom-4 before:left-4 before:top-4 before:w-px before:bg-white/[0.08]">
          {rows.map((i) => {
            const Icon = typeIcon(i.type)
            return (
              <li key={i.id} className="relative flex gap-3">
                <span className="relative grid size-8 shrink-0 place-items-center rounded-full bg-surface-3 text-text/80 ring-4 ring-surface-2"><Icon className="size-3.5" /></span>
                <span className="min-w-0">
                  <span className="block truncate text-[13.5px] text-text/80" title={i.note}>
                    <b className="font-medium text-text">{i.label}</b> {line(i)}
                    {i.note ? ` · ${i.note}` : ''}
                  </span>
                  <span className="block text-[12px] text-muted">{timeAgo(i.ts)}</span>
                </span>
              </li>
            )
          })}
        </ol>
      )}
    </Card>
  )
}
