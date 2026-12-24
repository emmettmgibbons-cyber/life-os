/**
 * My Road: which week it is, and what happens when one is kept, swapped or planned.
 * Days are plain "2027-01-04" strings in the person's own time zone. Weeks run Monday to Sunday.
 * The road itself is private. It loads into the account and is never in this code.
 */
import type { KindKey } from './pushback'

export type Skill = { id: string; name: string; what: string; amazing: string }
export type RoadPart = { id: string; key: string; name: string; start: string; end: string; skill: string; title: string; note: string; pieces: string[]; guess: boolean }
export type Month = { id: string; key: string; skill: string; title: string; pieces: string[] }
/** `len` is how many weeks it takes: one more each time it is kept. `month` is the topic it belongs to, wherever its date moves. */
export type Week = { id: string; start: string; len: number; skill: string; title: string; learn: string; drill: string; use: string; practice: string; got_it: string; book: string; why: string; month: string; done?: { line: string; on: string } }
export type Score = { id: string; skill: string; level: number; on: string }
export type Find = { id: string; text: string; to: string; on: string }
export type Tape = { id: string; n: number; part: string; on: string; seconds: number }
export type Road = { levels: string[]; skills: Skill[]; parts: RoadPart[]; months: Month[]; weeks: Week[]; scores: Score[]; finds: Find[]; tapes: Tape[]; calling: boolean }

export const LATER = 'later'
export const MAX_FINDS = 5

/* ── days ── */
const parse = (d: string) => {
  const [y, m, day] = d.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, day))
}
export const isDay = (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(parse(d).getTime()) && parse(d).toISOString().slice(0, 10) === d
export const addDays = (d: string, n: number) => new Date(parse(d).getTime() + n * 864e5).toISOString().slice(0, 10)
export const mondayOf = (d: string) => addDays(d, -((parse(d).getUTCDay() + 6) % 7))
export const monthOf = (d: string) => d.slice(0, 7)
export const nextMonth = (k: string, by = 1) => {
  const [y, m] = k.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7)
}
/** The Monday after a week is over. */
export const after = (w: Pick<Week, 'start' | 'len'>) => addDays(w.start, 7 * w.len)
export const lastDay = (w: Pick<Week, 'start' | 'len'>) => addDays(after(w), -1)

/* ── where you are ── */
export const inOrder = (weeks: Week[]) => [...weeks].sort((a, b) => a.start.localeCompare(b.start) || Number(!!b.done) - Number(!!a.done) || a.id.localeCompare(b.id))
/** The week today falls in, if one is planned. Before the road starts, its first week. */
export function currentWeek(weeks: Week[], today: string): Week | undefined {
  const all = inOrder(weeks)
  const now = all.filter((w) => w.start <= today && today < after(w))
  return now.find((w) => !w.done) ?? now[0] ?? (all[0] && today < all[0].start ? all[0] : undefined)
}
export const partFor = (parts: RoadPart[], day: string): RoadPart | undefined => {
  const all = [...parts].sort((a, b) => a.start.localeCompare(b.start))
  return all.filter((p) => p.start <= day).at(-1) ?? all[0]
}
export const roadEnd = (parts: RoadPart[]) => parts.map((p) => p.end).sort().at(-1) ?? ''

/* ── changing the order ── */
const shift = (w: Week, weeks: number): Week => ({ ...w, start: addDays(w.start, 7 * weeks) })
/** Everything not done yet that starts on or after a day moves by some weeks. */
const push = (weeks: Week[], from: string, by: number, not?: string) => weeks.map((w) => (!w.done && w.id !== not && w.start >= from ? shift(w, by) : w))
const put = (weeks: Week[], id: string, change: Partial<Week>) => weeks.map((w) => (w.id === id ? { ...w, ...change } : w))

/** Not yet: it stays one more week, and the rest move back one. */
export function keepWeek(weeks: Week[], id: string): Week[] {
  const w = weeks.find((x) => x.id === id)
  if (!w || w.done) return weeks
  return put(push(weeks, addDays(w.start, 1), 1, id), id, { len: w.len + 1 })
}
/** Takes back a keep, while that extra week has not started. */
export function unkeepWeek(weeks: Week[], id: string, today: string): Week[] {
  const w = weeks.find((x) => x.id === id)
  if (!w || !canUnkeep(w, today)) return weeks
  return put(push(weeks, addDays(w.start, 1), -1, id), id, { len: w.len - 1 })
}
export const canUnkeep = (w: Week, today: string) => !w.done && w.len > 1 && addDays(after(w), -7) > today

/** Got it. Weeks it was kept for but didn't need come back, and a done week never sits in the future. */
export function finishWeek(weeks: Week[], id: string, line: string, today: string): Week[] {
  let next = weeks
  for (let w = next.find((x) => x.id === id); w && canUnkeep(w, today); w = next.find((x) => x.id === id)) next = unkeepWeek(next, id, today)
  const w = next.find((x) => x.id === id)
  if (!w) return weeks
  const monday = mondayOf(today)
  return put(next, id, { done: { line, on: today }, start: w.start > monday ? monday : w.start })
}

/**
 * Do a week now. A later one swaps places with this week. One from before comes back in,
 * and the rest move back one. If this week is already done, it becomes the next one instead.
 */
export function bringForward(weeks: Week[], id: string, today: string): Week[] {
  const x = weeks.find((w) => w.id === id)
  if (!x || x.done) return weeks
  const now = currentWeek(weeks, today)
  if (now?.id === id) return weeks
  const monday = mondayOf(today)
  const spot = now?.done ? after(now) : now && now.start > monday ? now.start : monday
  const there = weeks.find((w) => w.id !== id && !w.done && w.start <= spot && spot < after(w))
  if (!there) return put(weeks, id, { start: spot, len: 1 })
  // weeks it was still going to be kept for
  const left = Math.round((parse(after(there)).getTime() - parse(spot).getTime()) / (7 * 864e5))
  if (x.start < spot) {
    const rest = push(weeks, addDays(there.start, 1), 1, id)
    return put(put(rest, there.id, { start: addDays(spot, 7), len: left }), id, { start: spot, len: 1 })
  }
  const closed = left > 1 ? push(weeks, addDays(there.start, 1), 1 - left) : weeks
  const from = closed.find((w) => w.id === id)!.start
  // the same goes for the one coming forward
  const tight = x.len > 1 ? push(closed, addDays(from, 1), 1 - x.len, id) : closed
  return put(put(tight, there.id, { start: from, len: 1 }), id, { start: spot, len: 1 })
}

/** Changes a week's date by hand. If another week is there, they swap. Says why when it can't. */
export function moveWeek(weeks: Week[], id: string, day: string, today: string, end = ''): Week[] | string {
  const x = weeks.find((w) => w.id === id)
  const to = mondayOf(day)
  if (!x || x.start === to) return weeks
  if (x.done) return 'This one is done, so its date stays.'
  if (to < mondayOf(today)) return 'Pick this week or a later one.'
  if (end && to > end) return 'That’s after the road ends.'
  const there = weeks.find((w) => w.id !== id && w.start <= to && to < after(w))
  if (!there) return put(weeks, id, { start: to, len: 1 })
  if (there.done) return 'You already did a week then. Pick another.'
  if (there.id === currentWeek(weeks, today)?.id) return bringForward(weeks, id, today)
  if (x.start < mondayOf(today)) return 'Another week is there. Tap “Do it this week” instead, or pick a free week.'
  if (x.id === currentWeek(weeks, today)?.id) return bringForward(weeks, there.id, today)
  return put(put(weeks, there.id, { start: x.start, len: x.len }), id, { start: there.start, len: there.len })
}

/** Only the rows that are really different. */
export const changed = (before: Week[], next: Week[]) => {
  const old = new Map(before.map((w) => [w.id, w]))
  return next.filter((w) => old.get(w.id) !== w && JSON.stringify(old.get(w.id)) !== JSON.stringify(w))
}

/* ── months ── */
export type Topic = Omit<Month, 'id'> & { id?: string; weeks: Week[]; pencil: boolean }
/** A month as written, or in pencil from the part of the road it falls in. */
export function monthInfo(r: Pick<Road, 'months' | 'parts' | 'weeks'>, key: string): Topic {
  const weeks = inOrder(r.weeks.filter((w) => w.month === key))
  const own = r.months.find((m) => m.key === key)
  if (own) return { ...own, weeks, pencil: false }
  const p = partFor(r.parts, `${key}-15`)
  return { key, skill: p?.skill ?? '', title: p?.title ?? '', pieces: p?.pieces ?? [], weeks, pencil: true }
}
/** Every month there is, first to last. */
export function monthKeys(r: Pick<Road, 'months' | 'parts' | 'weeks'>): string[] {
  const keys = [...r.months.map((m) => m.key), ...r.weeks.map((w) => w.month)].sort()
  const last = [keys.at(-1) ?? '', monthOf(roadEnd(r.parts))].sort().at(-1)!
  const out: string[] = []
  for (let k = keys[0] ?? last; k && k <= last; k = nextMonth(k)) out.push(k)
  return out
}

export type Target = { month: Topic; slots: string[] }
/**
 * What to plan next, and the free Mondays it can fill, starting with the first empty week from now on.
 * A written topic is never skipped: if keeping weeks used up its dates, it moves back with them.
 * Null once the road is over.
 */
export function planTarget(r: Pick<Road, 'months' | 'parts' | 'weeks'>, today: string): Target | null {
  const end = roadEnd(r.parts)
  const free = (d: string) => !r.weeks.some((w) => w.start <= d && d < after(w))
  let from = mondayOf(today)
  while (!free(from)) from = addDays(from, 7)
  const run: string[] = []
  for (let d = from; d <= end && free(d); d = addDays(d, 7)) run.push(d)
  if (!run.length) return null
  const has = (k: string) => r.weeks.some((w) => w.month === k)
  const written = (k: string) => r.months.some((m) => m.key === k)
  const last = monthOf(run.at(-1)!)
  let key = monthOf(from)
  // a month that is already planned, or has one lonely week left, hands over to the next one
  while (key < last && (has(key) || (!written(key) && run.filter((d) => monthOf(d) <= key).length < 2))) key = nextMonth(key)
  const planned = r.weeks.map((w) => w.month).sort().at(-1) ?? ''
  // only while you're keeping up. After a long break, the month you're in comes first
  const recent = r.weeks.some((w) => after(w) <= from && after(w) >= addDays(from, -28))
  const waiting = recent && r.months.map((m) => m.key).sort().find((k) => k > planned && k < key && !has(k))
  const month = monthInfo(r, waiting || key)
  const fits = run.filter((d) => monthOf(d) <= key).length
  return { month, slots: run.slice(0, Math.max(fits, month.pencil ? 1 : month.pieces.length)) }
}

/* ── plan next month ── */
const list = (rows: string[], none: string) => (rows.length ? rows.map((r) => `- ${r}`).join('\n') : none)
export const latestScore = (scores: Score[], skill: string) => scores.filter((s) => s.skill === skill).sort((a, b) => a.on.localeCompare(b.on)).at(-1)
export const partsEnding = (parts: RoadPart[], slots: string[]) => parts.filter((p) => slots.some((s) => s <= p.end && p.end <= addDays(s, 6)))

/** One block to hand to Claude in another chat. */
export function planText(r: Road, t: Target, today: string): string {
  const name = (id: string) => r.skills.find((s) => s.id === id)?.name ?? id
  const lines = inOrder(r.weeks).filter((w) => w.done && w.done.on > addDays(today, -35)).map((w) => `${w.title}: ${w.done!.line}`)
  const scores = r.skills.map((s) => {
    const l = latestScore(r.scores, s.id)
    return `${s.name}: ${l ? `${l.level} (${r.levels[l.level]}), ${l.on}` : 'not scored yet'}`
  })
  const finds = r.finds.map((f) => `${f.to === LATER ? 'Later' : name(f.to)}: ${f.text}`)
  const ends = partsEnding(r.parts, t.slots)
  const long = new Date(`${t.month.key}-15T12:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  return `Plan ${t.slots.length === 1 ? 'one week' : `${t.slots.length} weeks`} of sales practice for me. One small thing to learn each week.

MONTH: ${long}
TOPIC: ${t.month.title}
SKILL: ${name(t.month.skill)}
PIECES:
${list(t.month.pieces, '- None yet. Pick them from my lines and my lowest scores.')}

WHAT I LEARNED THIS MONTH:
${list(lines, '- Nothing written yet.')}

MY SIX SCORES (0 to 3):
${list(scores, '')}

MY FINDS:
${list(finds, '- None yet.')}

RIGHT NOW I'M ${r.calling ? 'MAKING REAL CALLS' : 'ONLY PRACTICING, NO REAL CALLS'}.
${ends.length ? `\n"${ends[0].name}" ends ${ends[0].end}. In that last week, have me record my opener again as a new tape, just me talking alone, and score all six skills.\n` : ''}
RULES
- Short, plain sentences. Talk like a person.
- Build on what I wrote. Go easier on what I've got and harder on what I haven't.
- "why" is only for a real study or number you are sure of. If you're not sure, use null.
- Never have me record a call. Only me, talking alone.

ANSWER WITH ONLY THIS, filled in, as one block I can copy. Use exactly these start dates.
"skill" is one of: ${r.skills.map((s) => s.id).join(', ')}
{
  "month": { "id": "${t.month.key}", "title": "${t.month.pencil ? 'a short title for the month' : t.month.title.replace(/"/g, '\\"')}" },
  "weeks": [
${t.slots.map((s) => `    { "start": "${s}", "skill": "${t.month.skill}", "title": "", "learn": "", "drill": "", "use": "how to use it on real calls", "practice": "how to use it when I'm only practicing", "got_it": "how I know I've got it", "book": null, "why": null }`).join(',\n')}
  ]
}`
}

const LIMIT = 700
const text = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, LIMIT) : '')
function findJson(raw: string): unknown {
  const starts = [raw.indexOf('{'), raw.indexOf('[')].filter((i) => i >= 0)
  if (!starts.length) return null
  const from = Math.min(...starts)
  const to = Math.max(raw.lastIndexOf('}'), raw.lastIndexOf(']'))
  const cut = raw.slice(from, to + 1).replace(/\u00a0/g, ' ')
  // some keyboards and apps turn straight quotes into curly ones
  for (const s of [cut, cut.replace(/[“”]/g, '"')])
    try {
      return JSON.parse(s)
    } catch {
      /* try the next way */
    }
  return null
}
export type NewWeek = Omit<Week, 'id'>
export type Plan = { title: string; weeks: NewWeek[]; skipped: string[] }
/** Reads what Claude gave back. A string is what to tell the person. Never touches a week that is already there. */
export function readPlan(raw: string, r: Pick<Road, 'weeks' | 'skills'>, t: Target): Plan | string {
  const found = findJson(raw)
  if (!found) return 'I can’t read that. Copy Claude’s whole answer, from the first { to the last }.'
  const o = (Array.isArray(found) ? { weeks: found } : found) as { weeks?: unknown; month?: { title?: unknown } }
  const rows = o.weeks
  if (!Array.isArray(rows) || !rows.length) return 'There are no weeks in that. Ask Claude to fill in the block again.'
  const taken = (d: string) => r.weeks.some((w) => w.start <= d && d < after(w))
  const weeks: NewWeek[] = []
  const skipped: string[] = []
  for (const [i, row] of (rows as Record<string, unknown>[]).entries()) {
    const title = text(row?.title)
    const what = title ? `“${title}”` : `Week ${i + 1}`
    const missing = (['title', 'learn', 'drill', 'use', 'got_it'] as const).filter((k) => !text(row?.[k]))
    if (missing.length) return `${what} is missing ${missing.map((m) => ({ title: 'a title', learn: 'what to learn', drill: 'how to practice it', use: 'how to use it', got_it: 'how you know you’ve got it' })[m]).join(' and ')}. Ask Claude to finish it.`
    const used = (d: string) => weeks.some((w) => w.start === d)
    const start = isDay(row.start) ? mondayOf(row.start) : t.slots.find((s) => !taken(s) && !used(s))
    if (!start || !t.slots.includes(start)) {
      skipped.push(`${what} is dated outside this month’s free weeks.`)
      continue
    }
    if (taken(start) || used(start)) {
      skipped.push(`${what} lands on a week you already have.`)
      continue
    }
    const said = text(row.skill).toLowerCase()
    const skill = r.skills.find((s) => s.id === said || s.name.toLowerCase() === said)?.id ?? t.month.skill
    weeks.push({ start, len: 1, skill, title, learn: text(row.learn), drill: text(row.drill), use: text(row.use), practice: text(row.practice) || text(row.use), got_it: text(row.got_it), book: text(row.book), why: text(row.why), month: t.month.key })
  }
  if (!weeks.length) return `None of those fit. ${skipped[0]}`
  return { title: (t.month.pencil && text(o.month?.title)) || t.month.title, weeks: weeks.sort((a, b) => a.start.localeCompare(b.start)), skipped }
}

/* ── the cards that go with a week ── */
const KIND_WORDS: [KindKey, RegExp][] = [['brushoff', /brush.?off/i], ['covered', /already (covered|have)/i], ['doubt', /\bdoubt/i], ['money', /\bmoney\b|expensive/i], ['stall', /\bstalls?\b|think about it/i]]
const NUMBERS: Record<string, number> = { three: 3, five: 5, eight: 8, ten: 10, fifteen: 15, twenty: 20 }
/** Null when practice cards have nothing to do with this week. */
export function cardsFor(w: Pick<Week, 'skill' | 'title' | 'drill' | 'practice'>): { side: 'cold' | 'closing'; only: KindKey[] | null; left: number } | null {
  const about = `${w.title} ${w.drill}`
  const named = KIND_WORDS.filter(([, re]) => re.test(about)).map(([k]) => k)
  if (w.skill !== 'objections' && !named.length && !/\bcards?\b/i.test(w.drill)) return null
  const said = w.drill.toLowerCase().match(/\b(\d+|three|five|eight|ten|fifteen|twenty)\b/)?.[1]
  const n = said ? (NUMBERS[said] ?? Number(said)) : 5
  return { side: w.skill === 'closing' || /closing/i.test(`${about} ${w.practice}`) ? 'closing' : 'cold', only: named.length && named.length < 4 ? named : null, left: Math.min(20, Math.max(1, n)) }
}
