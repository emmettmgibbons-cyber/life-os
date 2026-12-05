const pad = (n: number, w = 2) => String(n).padStart(w, '0')

/** Local calendar day key, e.g. 2026-12-05. */
export function dayKey(d: Date | number) {
  const x = new Date(d)
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`
}

/** Monday 00:00 local of the week containing `now`. */
export function startOfWeek(now = new Date()) {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d
}

/** Day-of-year, zero-padded: "SESSION 0339". */
export function sessionId(now = new Date()) {
  const start = new Date(now.getFullYear(), 0, 0)
  return pad(Math.floor((now.getTime() - start.getTime()) / 86_400_000), 4)
}

/** Consecutive days with activity, ending today (or yesterday if today is still empty). */
export function computeStreak(days: Set<string>, now = new Date()) {
  const d = new Date(now)
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1)
  let n = 0
  while (days.has(dayKey(d))) {
    n++
    d.setDate(d.getDate() - 1)
  }
  return n
}

export function formatClock(d: Date, seconds = true) {
  const s = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  return seconds ? `${s}:${pad(d.getSeconds())}` : s
}

export function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60)
  const m = Math.round(minutes % 60)
  return `${h}h ${pad(m)}m`
}

export function timeAgo(ts: number, now = Date.now()) {
  const s = Math.max(0, Math.round((now - ts) / 1000))
  if (s < 45) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.round(h / 24)}d ago`
}

/** Parse a YYYY-MM-DD key as local noon (safe from DST edges). */
export function fromKey(key: string) {
  return new Date(`${key}T12:00:00`)
}

export function addDays(key: string, n: number) {
  const d = fromKey(key)
  d.setDate(d.getDate() + n)
  return dayKey(d)
}

/** Timestamp on `date` at the current clock time (keeps same-day ordering natural when back-dating). */
export function tsFor(date: string, clock = Date.now()) {
  const c = new Date(clock)
  const d = fromKey(date)
  d.setHours(c.getHours(), c.getMinutes(), c.getSeconds(), c.getMilliseconds())
  return d.getTime()
}
