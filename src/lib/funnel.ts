/**
 * Sales notes: the stages of a face-to-face sale, the topics in each (every
 * objection is a topic, called a "skill" in the database), and the frameworks
 * that can be attached to any of them.
 */
import type { SkillNode } from './types'

export type Stage = { id: string; slug: string; name: string; purpose: string; position: number }
export type Line = { id: string; text: string; sort: number }
export type Note = { id: string; text: string; noted_on: string; created_at: string }
export type Skill = {
  id: string
  stage_id: string
  /** Short id within its stage, e.g. "price". Shown as "objections.price". */
  slug: string
  name: string
  description: string
  /** 0 to 5. */
  level: number
  level_updated_at: string | null
  sort: number
  framework_id: string | null
  lines: Line[]
  notes: Note[]
}
export type Framework = { id: string; name: string; description: string; /** In the order you say or do them. */ steps: string[] }
export type Funnel = { stages: Stage[]; skills: Skill[]; frameworks: Framework[] }

export const LEVELS = ['Not started', 'Tried it', 'Shaky', 'Decent', 'Strong', 'Natural'] as const
export const OBJECTIONS = 'objections'
export const LIMITS = { name: 80, description: 240, line: 240, note: 1000, steps: 20 }

type SeedSkill = { slug: string; name: string; description: string; lines: string[] }
type SeedStage = { slug: string; name: string; purpose: string; skills: SeedSkill[] }

/** The starter funnel. Notes start empty and every level starts at 0. */
export const SEED: SeedStage[] = [
  {
    slug: 'opening',
    name: 'Opening',
    purpose: 'Earn the next 30 seconds.',
    skills: [
      { slug: 'first-words', name: 'First words', description: 'Say who you are and why you are here in one calm breath.', lines: ['Hi, I live a couple of streets over.', 'Hey, quick one, I won’t keep you long.', 'Hi there. I’m doing some work for a few of your neighbours and wanted to say hello.'] },
      { slug: 'body-language', name: 'Body language and eye contact', description: 'Stand relaxed, a step back from the door, and look at them when you speak.', lines: ['(Step back, smile, hands visible.) Hi, how’s your day going?', '(Wait for them to finish, then nod.) That makes sense.'] },
      { slug: 'hook', name: 'The hook', description: 'Give one specific reason to keep listening that is about them.', lines: ['I noticed your gutters on the way past, and that’s exactly what I do.', 'I just finished the house two doors down, so I’m already here with everything.', 'Most people on this street ask me about the same thing, so I thought I’d ask you too.'] },
    ],
  },
  {
    slug: 'rapport',
    name: 'Rapport',
    purpose: 'Make them comfortable with you.',
    skills: [
      { slug: 'common-ground', name: 'Finding common ground', description: 'Notice something real you share and mention it without forcing it.', lines: ['Is that your dog? We’ve got one just like him.', 'How long have you lived on this street?', 'I went to school just up the road from here.'] },
      { slug: 'mirroring', name: 'Mirroring energy', description: 'Match their pace and volume so the conversation feels easy to them.', lines: ['No rush at all, take your time.', 'Sounds like you’ve got a busy day, I’ll be quick.'] },
      { slug: 'using-their-name', name: 'Using their name', description: 'Ask their name early and use it once or twice, naturally.', lines: ['What’s your name, by the way?', 'Nice to meet you, Sarah.', 'Thanks, Sarah, I appreciate you hearing me out.'] },
    ],
  },
  {
    slug: 'discovery',
    name: 'Discovery',
    purpose: 'Find out what they actually need.',
    skills: [
      { slug: 'open-questions', name: 'Open questions', description: 'Ask questions that cannot be answered with yes or no.', lines: ['How do you usually handle this at the moment?', 'What’s been the most annoying part of it?', 'What would you want it to look like when it’s done?'] },
      { slug: 'active-listening', name: 'Active listening', description: 'Let them finish, then say back what you heard before you answer.', lines: ['So the main thing is you just don’t have the time. Is that right?', 'Tell me a bit more about that.', 'Got it. That helps.'] },
      { slug: 'finding-the-pain', name: 'Finding the pain', description: 'Find the one problem they care about enough to pay to fix.', lines: ['What happens if it just stays like this?', 'How long has that been bugging you?', 'If you could fix one thing about it, what would it be?'] },
    ],
  },
  {
    slug: 'pitch',
    name: 'Pitch',
    purpose: 'Show how it solves their problem.',
    skills: [
      { slug: 'tying-to-problem', name: 'Tying it to their problem', description: 'Start the pitch with the problem they just told you about, in their words.', lines: ['You said the weekends are the issue, so I’d come on a weekday and you wouldn’t have to think about it.', 'Since it’s the front that bothers you most, I’d start there.'] },
      { slug: 'keeping-it-short', name: 'Keeping it short', description: 'Say what you do, what it costs and when, in under twenty seconds.', lines: ['It’s $25, takes about an hour, and I can do it today.', 'That’s really all there is to it.', 'Short version: I do the work, you check it, then you pay.'] },
      { slug: 'stories', name: 'Stories over features', description: 'Tell one short, true story about someone like them instead of listing features.', lines: ['The lady at number 12 had the same problem. I did hers last week and she’s asked me back.', 'Your neighbour told me he’d been meaning to get to it for two years.'] },
    ],
  },
  {
    slug: 'objections',
    name: 'Objections',
    purpose: 'Turn doubts into reasons.',
    skills: [
      { slug: 'price', name: 'Price', description: 'Stay relaxed, find out what the price is being compared to, and answer that.', lines: ['That’s fair. What were you expecting it to be?', 'I get it. Would it help if I just did the front for $15?', 'Totally understand. Can I ask what would make it worth it for you?'] },
      { slug: 'think-about-it', name: '“Let me think about it”', description: 'Take it seriously and gently ask what they still need to think through.', lines: ['Of course. What’s the main thing you want to think over?', 'No problem. Is it more the price or the timing?', 'Sure. Would it help if I came back Thursday?'] },
      { slug: 'not-interested', name: '“Not interested”', description: 'Accept it, ask one light question, and leave well if the answer is still no.', lines: ['No worries at all. Just so I know, is it that you’ve already got someone?', 'That’s fine. Thanks for your time, have a good one.', 'Fair enough. If that changes, I’m around most weekends.'] },
      { slug: 'trust', name: 'Trust and doubt', description: 'Give them proof they can check, and take the risk off them.', lines: ['You don’t pay anything until you’ve seen it and you’re happy.', 'I did number 14 last week. They said it’s fine to ask them about me.', 'Here’s my number, so you know where to find me.'] },
    ],
  },
  {
    slug: 'close',
    name: 'Close',
    purpose: 'Ask for the yes.',
    skills: [
      { slug: 'asking-clearly', name: 'Asking clearly', description: 'Ask for the decision in one plain sentence, without apologising.', lines: ['Would you like me to go ahead?', 'Shall I get started?', 'Do you want to do it?'] },
      { slug: 'using-silence', name: 'Using silence', description: 'After you ask, stop talking and let them answer.', lines: ['(Ask, then count to five in your head.)', '(Let them think. Do not fill the gap.)'] },
      { slug: 'assumptive-close', name: 'Assumptive close', description: 'When they have clearly shown they want it, move on to the next practical step.', lines: ['Does Thursday or Saturday work better for you?', 'I can start with the back, if that’s easier.', 'Is cash or a transfer better for you?'] },
      { slug: 'trial-close', name: 'Trial close', description: 'Check how they feel before you ask for the final yes.', lines: ['How does that sound so far?', 'Is that the sort of thing you were after?', 'Does that seem fair?'] },
    ],
  },
  {
    slug: 'follow-up',
    name: 'Follow-up',
    purpose: 'Keep the door open.',
    skills: [
      { slug: 'after-no', name: 'Following up after no', description: 'Leave on good terms and ask if you can check back later.', lines: ['No problem at all. Is it alright if I check back in a month?', 'Thanks anyway. I’ll leave my number in case anything changes.'] },
      { slug: 'referrals', name: 'Asking for referrals', description: 'After a good job, ask who else nearby might want the same.', lines: ['Glad you’re happy with it. Is there anyone nearby who might want the same?', 'If your neighbours ask, would you mind passing on my number?'] },
      { slug: 'staying-in-touch', name: 'Staying in touch', description: 'Agree a simple next time so you are not starting from zero again.', lines: ['I’m back this way in about six weeks. Want me to knock?', 'Would a text before I come round be useful?', 'Thanks again, Sarah. See you next time.'] },
    ],
  },
]

/** "Let me think about it" -> "let-me-think-about-it" */
export function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/['’“”"]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'skill'
  )
}

/** A slug not already used in the stage: "price", "price-2", ... */
export function freeSlug(funnel: Funnel, stageId: string, name: string, ignoreId?: string): string {
  const used = new Set(funnel.skills.filter((s) => s.stage_id === stageId && s.id !== ignoreId).map((s) => s.slug))
  const base = slugify(name)
  if (!used.has(base)) return base
  for (let i = 2; ; i++) if (!used.has(`${base}-${i}`)) return `${base}-${i}`
}

export const sortedStages = (f: Funnel) => [...f.stages].sort((a, b) => a.position - b.position)
export const skillsIn = (f: Funnel, stageId: string) => f.skills.filter((s) => s.stage_id === stageId).sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name))
/** Objections first, then the other stages in the order of a sale. */
export const homeStages = (f: Funnel) => [...sortedStages(f).filter((s) => s.slug === OBJECTIONS), ...sortedStages(f).filter((s) => s.slug !== OBJECTIONS)]
export const frameworkOf = (f: Funnel, s: Skill) => f.frameworks.find((x) => x.id === s.framework_id)

/** One step per line, blank lines and hand-typed "1." or "-" markers dropped. */
export const parseSteps = (raw: string) =>
  raw
    .split('\n')
    .map((l) => l.replace(/^\s*(?:\d+[.)]\s+|[-*•]\s+)/, '').replace(/\s+/g, ' ').trim().slice(0, LIMITS.line))
    .filter(Boolean)
    .slice(0, LIMITS.steps)

const plain = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘'“”"]/g, '')

/** `where` says which part matched; `text` is that part, for the preview. */
export type Hit = { kind: 'topic' | 'framework'; id: string; title: string; where: string; text: string }

/**
 * Finds topics and frameworks containing every word typed, in any order and
 * across all their parts. A match in the title comes before one in the body.
 */
export function search(f: Funnel, query: string): Hit[] {
  const words = plain(query).split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const hits: (Hit & { rank: number })[] = []
  const test = (kind: Hit['kind'], id: string, title: string, parts: [string, string][]) => {
    const all = plain([title, ...parts.map((p) => p[1])].join('\n'))
    if (!words.every((w) => all.includes(w))) return
    const count = (t: string) => words.filter((w) => plain(t).includes(w)).length
    // preview the part that matches most; with only a title match, the first part
    const best = parts.reduce<[string, string] | undefined>((b, p) => (p[1] && (!b || count(p[1]) > count(b[1])) ? p : b), undefined)
    hits.push({ kind, id, title, where: best?.[0] ?? '', text: best?.[1] ?? '', rank: count(title) })
  }
  for (const stage of homeStages(f))
    for (const s of skillsIn(f, stage.id)) {
      const fw = frameworkOf(f, s)
      test('topic', s.id, s.name, [
        ...s.lines.map((l): [string, string] => ['Say', l.text]),
        ...s.notes.map((n): [string, string] => ['Note', n.text]),
        ['About', s.description],
        ['Framework', fw?.name ?? ''],
        ['Stage', stage.name],
      ])
    }
  for (const x of f.frameworks) test('framework', x.id, x.name, [...x.steps.map((t): [string, string] => ['Step', t]), ['About', x.description]])
  return hits.sort((a, b) => b.rank - a.rank).map(({ rank: _, ...h }) => h)
}

const STAGE_HINTS: [RegExp, string][] = [
  [/follow|referr|touch/i, 'follow-up'],
  [/objection|doubt|pushback/i, 'objections'],
  [/clos/i, 'close'],
  [/rapport|connect|common ground/i, 'rapport'],
  [/discover|question|listen|need/i, 'discovery'],
  [/pitch|present|demo|story/i, 'pitch'],
  [/open|hello|greet|approach|intro/i, 'opening'],
]
const stageFor = (name: string) => STAGE_HINTS.find(([re]) => re.test(name))?.[1]

/** The four starter nodes of the old skill tree, exactly as first created. */
const OLD_STARTER: Record<string, string> = {
  Opening: 'Start a conversation with a stranger and earn the next minute.',
  'Building rapport': 'Find common ground and make the other person feel heard.',
  'Handling objections': 'Stay calm, find the real concern, and answer it.',
  Closing: 'Ask for the decision clearly and at the right moment.',
}
const OLD_ROOT = { name: 'In-Person Sales', description: 'Selling face to face, from first hello to signed deal.' }
const levelFor = (status: SkillNode['status']) => (status === 'done' ? 4 : status === 'in_progress' ? 1 : 0)

export type Carried = { stage: string; name: string; description: string; level: number }

/**
 * Where each node of the old skill tree goes in the funnel. A node lands in the
 * stage its own name points to, else the stage of the nearest ancestor that
 * points to one, else Opening. Untouched starter nodes are now the stages
 * themselves, so they are not repeated as skills; anything edited or added is kept.
 */
export function carryOver(nodes: SkillNode[]): Carried[] {
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const out: Carried[] = []
  for (const n of [...nodes].sort((a, b) => a.sort - b.sort)) {
    const isRoot = !n.parent_id || !byId.has(n.parent_id)
    if (isRoot && n.name === OLD_ROOT.name && n.description === OLD_ROOT.description) continue
    if (OLD_STARTER[n.name] === n.description && n.status === 'locked') continue
    let stage = stageFor(n.name)
    for (let p = n.parent_id ? byId.get(n.parent_id) : undefined, hops = 0; !stage && p && hops < 20; p = p.parent_id ? byId.get(p.parent_id) : undefined, hops++) stage = stageFor(p.name)
    out.push({ stage: stage ?? 'opening', name: n.name, description: n.description.slice(0, LIMITS.description), level: levelFor(n.status) })
  }
  return out
}

type Row = Record<string, unknown>
const day = (v: unknown) => String(v ?? '').slice(0, 10)

/** Build the funnel from the four tables' rows. */
export function assemble(stages: Row[], skills: Row[], lines: Row[], notes: Row[], frameworks: Row[] = []): Funnel {
  const linesBy = new Map<string, Line[]>()
  for (const l of lines) {
    const list = linesBy.get(l.skill_id as string) ?? []
    list.push({ id: l.id as string, text: l.text as string, sort: Number(l.sort) })
    linesBy.set(l.skill_id as string, list)
  }
  const notesBy = new Map<string, Note[]>()
  for (const n of notes) {
    const list = notesBy.get(n.skill_id as string) ?? []
    list.push({ id: n.id as string, text: n.text as string, noted_on: day(n.noted_on), created_at: String(n.created_at ?? '') })
    notesBy.set(n.skill_id as string, list)
  }
  return {
    stages: stages.map((s) => ({ id: s.id as string, slug: s.slug as string, name: s.name as string, purpose: (s.purpose as string) ?? '', position: Number(s.position) })),
    skills: skills.map((k) => ({
      id: k.id as string,
      stage_id: k.stage_id as string,
      slug: k.slug as string,
      name: k.name as string,
      description: (k.description as string) ?? '',
      level: Number(k.level),
      level_updated_at: (k.level_updated_at as string) ?? null,
      sort: Number(k.sort),
      framework_id: (k.framework_id as string) ?? null,
      lines: (linesBy.get(k.id as string) ?? []).sort((a, b) => a.sort - b.sort),
      // newest first
      notes: (notesBy.get(k.id as string) ?? []).sort((a, b) => b.noted_on.localeCompare(a.noted_on) || b.created_at.localeCompare(a.created_at)),
    })),
    frameworks: frameworks.map((x) => ({ id: x.id as string, name: x.name as string, description: (x.description as string) ?? '', steps: (x.steps as string[]) ?? [] })),
  }
}
