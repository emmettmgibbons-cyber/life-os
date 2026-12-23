/** The streak is worked out from the days themselves, so every device agrees on it. */
export const MILESTONES = [3, 7, 14, 30, 60, 100, 200, 365]
export const FREEZE_EVERY = 7
export const MAX_FREEZES = 2

const DAY = 864e5
const num = (day: string) => Date.parse(`${day}T00:00:00Z`) / DAY
const str = (n: number) => new Date(n * DAY).toISOString().slice(0, 10)
export const shiftDay = (day: string, by: number) => str(num(day) + by)

export type Streak = { current: number; best: number; doneToday: boolean; freezes: number; frozen: Set<string>; days: Set<string> }

/**
 * Walks every day from the first to today. A missed day uses up a freeze if
 * there is one; otherwise the streak ends. Every 7 days in a row earns a
 * freeze, up to 2. Today is never counted as missed until it is over.
 */
export function streakOf(activeDays: string[], today: string): Streak {
  const days = new Set(activeDays.filter((d) => d <= today))
  const out: Streak = { current: 0, best: 0, doneToday: days.has(today), freezes: 0, frozen: new Set(), days }
  if (!days.size) return out
  const end = num(today)
  let used: string[] = []
  for (let n = num([...days].sort()[0]); n <= end; n++) {
    const day = str(n)
    if (days.has(day)) {
      out.current++
      out.best = Math.max(out.best, out.current)
      if (out.current % FREEZE_EVERY === 0) out.freezes = Math.min(MAX_FREEZES, out.freezes + 1)
      used.forEach((d) => out.frozen.add(d))
      used = []
    } else if (n === end) break
    else if (out.current && out.freezes) {
      out.freezes--
      used.push(day)
    } else {
      out.current = 0
      used = []
    }
  }
  used.forEach((d) => out.frozen.add(d))
  return out
}

/** 0 is out, 1 a spark, then one stage bigger at each milestone. */
export const stageOf = (streak: number) => (streak < 1 ? 0 : 1 + MILESTONES.slice(0, 6).filter((m) => streak >= m).length)
export const STAGES = ['Out', 'Spark', 'Flicker', 'Flame', 'Campfire', 'Blue blaze', 'Violet inferno', 'Golden legend']
export const nextMilestone = (streak: number) => MILESTONES.find((m) => m > streak)

const PROMPTS = [
  'Where did your last call turn?',
  'What did someone say today that you had no answer for?',
  'Which line worked, and why do you think it did?',
  'What will you say differently on the next call?',
  'What did you learn about the person, not the sale?',
  'Where did you talk when you should have stopped?',
  'Which part of a framework no longer sounds like you?',
]
export const promptFor = (day: string) => PROMPTS[num(day) % PROMPTS.length]
