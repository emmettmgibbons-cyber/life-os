/**
 * US stock market hours (NYSE/Nasdaq): 9:30 AM to 4:00 PM New York time,
 * Monday to Friday. Holidays and early closes are not in this table; when a
 * fresh quote says the market is closed during normal hours, that wins.
 */

const fmt = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  hourCycle: 'h23',
  weekday: 'short',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

function parts(t: number) {
  const o: Record<string, string> = {}
  for (const p of fmt.formatToParts(new Date(t))) o[p.type] = p.value
  return o
}

/** New York time as "YYYY-MM-DD HH:MM:SS", the format the price service uses for bars. */
export function exchangeStamp(t: number): string {
  const o = parts(t)
  return `${o.year}-${o.month}-${o.day} ${o.hour}:${o.minute}:${o.second}`
}

const OPEN = 9 * 60 + 30
const CLOSE = 16 * 60

function inHours(t: number) {
  const o = parts(t)
  if (o.weekday === 'Sat' || o.weekday === 'Sun') return false
  const m = Number(o.hour) * 60 + Number(o.minute)
  return m >= OPEN && m < CLOSE
}

/** Next time the schedule flips. Both 9:30 and 4:00 New York fall on a half hour in UTC. */
function nextChange(t: number): number {
  const now = inHours(t)
  const step = 30 * 60_000
  let x = Math.floor(t / step) * step + step
  for (let i = 0; i < 7 * 48; i++, x += step) if (inHours(x) !== now) return x
  return x
}

function until(ms: number) {
  const m = Math.max(1, Math.round(ms / 60_000))
  const h = Math.floor(m / 60)
  return h ? `${h}h ${m % 60}m` : `${m}m`
}

export type MarketStatus = { open: boolean; text: string }

/**
 * @param quoteSaysOpen  what the freshest quote reported, if it was fetched
 *   during today's normal hours; used to catch holidays.
 */
export function marketStatus(now: number, quoteSaysOpen?: boolean): MarketStatus {
  const scheduled = inHours(now)
  if (scheduled && quoteSaysOpen === false) return { open: false, text: 'Market closed today' }
  const next = nextChange(now)
  if (scheduled) return { open: true, text: `Market open · closes in ${until(next - now)}` }
  if (next - now < 24 * 3_600_000) return { open: false, text: `Market closed · opens in ${until(next - now)}` }
  const day = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short' }).format(new Date(next))
  return { open: false, text: `Market closed · opens ${day} 9:30 AM ET` }
}

/** True when `iso` was during normal hours on the same New York day as `now`. */
export function sameSession(iso: string, now: number): boolean {
  const t = Date.parse(iso)
  return inHours(t) && exchangeStamp(t).slice(0, 10) === exchangeStamp(now).slice(0, 10)
}
