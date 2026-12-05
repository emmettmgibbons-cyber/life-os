/* ───────── Level curve: XP needed to go from `level` to `level + 1` = 100 × level^1.5 ───────── */
export const xpToNext = (level: number) => Math.round(100 * level ** 1.5)

export type LevelInfo = { level: number; into: number; need: number }

export function levelFromXp(xp: number): LevelInfo {
  let level = 1
  let rem = Math.max(0, xp)
  while (rem >= xpToNext(level)) {
    rem -= xpToNext(level)
    level++
  }
  return { level, into: rem, need: xpToNext(level) }
}

/** Total XP required to reach `level` from zero. */
export function xpForLevel(level: number) {
  let t = 0
  for (let l = 1; l < level; l++) t += xpToNext(l)
  return t
}

/* ───────── Ranks: title changes with level ───────── */
export const RANKS = [
  { title: 'Initiate', from: 1 },
  { title: 'Operator', from: 5 },
  { title: 'Specialist', from: 10 },
  { title: 'Architect', from: 20 },
  { title: 'Legend', from: 35 },
] as const

export function rankFor(level: number) {
  let i = 0
  for (let r = 0; r < RANKS.length; r++) if (level >= RANKS[r].from) i = r
  return { ...RANKS[i], index: i, next: RANKS[i + 1] ?? null }
}

/* ───────── Streak multiplier ───────── */
export const MULTIPLIERS = [
  { days: 0, x: 1 },
  { days: 3, x: 1.1 },
  { days: 7, x: 1.25 },
  { days: 14, x: 1.5 },
  { days: 30, x: 2 },
] as const

export function multiplierFor(streak: number) {
  let i = 0
  for (let t = 0; t < MULTIPLIERS.length; t++) if (streak >= MULTIPLIERS[t].days) i = t
  return { x: MULTIPLIERS[i].x, index: i, next: MULTIPLIERS[i + 1] ?? null }
}

export const fmtX = (x: number) => `x${Number.isInteger(x * 10) ? x.toFixed(1) : x.toFixed(2)}`

/* ───────── Skills ───────── */
export type Skill = 'strength' | 'mind' | 'code' | 'persuasion'
export const SKILL_IDS: Skill[] = ['strength', 'mind', 'code', 'persuasion']
export const SKILL_LABEL: Record<Skill, string> = { strength: 'Strength', mind: 'Mind', code: 'Code', persuasion: 'Persuasion' }

const SKILL_MATCH: [RegExp, Skill][] = [
  [/work-?out|gym|run|lift|train|yoga|walk|swim|bike|sport|steps|strength|cardio|push|squat/, 'strength'],
  [/sale|outreach|call|pitch|network|negot|market|persua|email|linkedin|demo|cold/, 'persuasion'],
  [/code|coding|deep|dev|build|ship|design|eng|program|hack|refactor/, 'code'],
  [/read|learn|study|journal|medit|write|mind|course|book|think/, 'mind'],
]

/** Best-guess skill for a new custom type name. */
export function inferSkill(name: string): Skill {
  const n = name.toLowerCase()
  for (const [re, s] of SKILL_MATCH) if (re.test(n)) return s
  return 'mind'
}

/** % change, or null when there is no baseline. */
export function pctChange(cur: number, prev: number) {
  if (prev === 0) return cur > 0 ? null : 0
  return Math.round(((cur - prev) / prev) * 100)
}

/* ───────── Daily quests ───────── */
export type Quest = { id: string; title: string; skill: Skill; bonus: number }

const QUEST_POOL: Quest[] = [
  { id: 'train-45', title: 'Train for 45 minutes', skill: 'strength', bonus: 50 },
  { id: 'steps-10k', title: 'Hit 10,000 steps', skill: 'strength', bonus: 30 },
  { id: 'read-20', title: 'Read 20 pages', skill: 'mind', bonus: 30 },
  { id: 'journal', title: 'Journal for 10 minutes', skill: 'mind', bonus: 25 },
  { id: 'ship-pr', title: 'Ship one pull request', skill: 'code', bonus: 60 },
  { id: 'deep-90', title: 'One 90-minute deep work block', skill: 'code', bonus: 50 },
  { id: 'outreach-10', title: 'Send 10 outreach messages', skill: 'persuasion', bonus: 40 },
  { id: 'book-call', title: 'Book one sales call', skill: 'persuasion', bonus: 60 },
]

/** 3 quests for a day, each from a different skill; stable for that day. */
export function questsFor(day: string): Quest[] {
  let h = 0
  for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const skills = [...SKILL_IDS]
  const picked: Quest[] = []
  while (picked.length < 3) {
    const s = skills.splice(h % skills.length, 1)[0]
    const opts = QUEST_POOL.filter((q) => q.skill === s)
    picked.push(opts[(h >>> 3) % opts.length])
    h = (h * 1103515245 + 12345) >>> 0
  }
  return picked
}
