/**
 * The complete list of things the coach can change. Each tool maps to one small
 * function here that checks its input and edits an in-memory copy of the sales
 * funnel or the display labels. Nothing in this file can reach source code,
 * secrets, holdings or income: those are simply not part of the state it is given.
 *
 * A tool call never saves anything by itself. It produces a diff that the owner
 * sees and must apply.
 */
import { average, findByPath, freeSlug, LEVELS, LIMITS, MAX_LINES, MAX_NOTES, MAX_SKILLS, pathOf, skillsIn, sortedStages, type Funnel, type Skill, type Stage } from '../../src/lib/funnel.js'
import { LABEL_DEFAULTS, type LabelKey } from '../../src/lib/types.js'

export type Labels = Partial<Record<LabelKey, string>>
/** One thing the coach remembers about the owner, shown to it numbered from 1, oldest first. */
export type Memory = { id: string; text: string; created_at: string }
/** `memory` is null when its table has not been created yet. */
export type State = { funnel: Funnel; labels: Labels; memory: Memory[] | null }
export const MEMORY_MAX = 40
export const MEMORY_CHARS = 300
/** One proposed change, shown as a small diff: lines removed and lines added at a target. */
export type Diff = { tool: string; target: string; log: string; removed: string[]; added: string[] }
export type Op = { name: string; input: unknown }
export type Applied = { state: State; diff: Diff; result: string }
export type Ctx = { newId: () => string; today: string; now: string }

const LABEL_KEYS = Object.keys(LABEL_DEFAULTS) as LabelKey[]
const skillRef = { type: 'string', description: 'The skill id as shown in the funnel, for example "objections.price".' }
const stageRef = { type: 'string', description: 'The stage id, for example "objections".' }
const levelProp = { type: 'integer', minimum: 0, maximum: 5, description: `0 to 5: ${LEVELS.map((l, i) => `${i} ${l}`).join(', ')}.` }

export const TOOLS = [
  {
    name: 'add_skill',
    description: 'Propose a new skill in a stage. Returns its id.',
    input_schema: {
      type: 'object' as const,
      additionalProperties: false,
      required: ['stage', 'name'],
      properties: { stage: stageRef, name: { type: 'string', description: 'Short name, at most 80 characters.' }, description: { type: 'string', description: 'One sentence, at most 240 characters.' }, level: levelProp },
    },
  },
  {
    name: 'update_skill',
    description: 'Propose a change to a skill: its name, description, level, or stage. Only the fields given are changed.',
    input_schema: {
      type: 'object' as const,
      additionalProperties: false,
      required: ['skill'],
      properties: { skill: skillRef, name: { type: 'string' }, description: { type: 'string' }, level: levelProp, stage: stageRef },
    },
  },
  {
    name: 'move_skill',
    description: 'Propose moving a skill, with its lines and notes, to another stage. Its id changes to the new stage.',
    input_schema: { type: 'object' as const, additionalProperties: false, required: ['skill', 'stage'], properties: { skill: skillRef, stage: stageRef } },
  },
  {
    name: 'delete_skill',
    description: 'Propose deleting a skill and its lines and notes.',
    input_schema: { type: 'object' as const, additionalProperties: false, required: ['skill'], properties: { skill: skillRef } },
  },
  {
    name: 'add_line',
    description: 'Propose a new line to say for a skill. One short, natural sentence a real person would say out loud.',
    input_schema: { type: 'object' as const, additionalProperties: false, required: ['skill', 'text'], properties: { skill: skillRef, text: { type: 'string', description: 'At most 240 characters.' } } },
  },
  {
    name: 'edit_line',
    description: 'Propose replacing one of a skill’s lines, by its number.',
    input_schema: {
      type: 'object' as const,
      additionalProperties: false,
      required: ['skill', 'line', 'text'],
      properties: { skill: skillRef, line: { type: 'integer', minimum: 1, description: 'Line number as shown in the funnel.' }, text: { type: 'string' } },
    },
  },
  {
    name: 'remove_line',
    description: 'Propose removing one of a skill’s lines, by its number.',
    input_schema: { type: 'object' as const, additionalProperties: false, required: ['skill', 'line'], properties: { skill: skillRef, line: { type: 'integer', minimum: 1 } } },
  },
  {
    name: 'add_note',
    description: 'Propose a dated note on a skill about what worked or did not in a real conversation. Dated today.',
    input_schema: { type: 'object' as const, additionalProperties: false, required: ['skill', 'text'], properties: { skill: skillRef, text: { type: 'string', description: 'One to three plain sentences, at most 1000 characters.' } } },
  },
  {
    name: 'remember',
    description: 'Propose remembering one lasting fact about the owner or how they sell, so you know it in every future chat. One short sentence in the third person, for example "Sells lawn mowing at $25 a yard".',
    input_schema: { type: 'object' as const, additionalProperties: false, required: ['text'], properties: { text: { type: 'string', description: 'At most 300 characters.' } } },
  },
  {
    name: 'forget',
    description: 'Propose forgetting one remembered fact, by its number in the memory list. Use it when a fact is wrong or out of date (then remember the new one).',
    input_schema: { type: 'object' as const, additionalProperties: false, required: ['item'], properties: { item: { type: 'integer', minimum: 1, description: 'The number shown in the memory list.' } } },
  },
  {
    name: 'set_label',
    description: 'Propose renaming one of the small display labels in the app.',
    input_schema: {
      type: 'object' as const,
      additionalProperties: false,
      required: ['key', 'text'],
      properties: {
        key: { type: 'string', enum: LABEL_KEYS, description: 'portfolio = dashboard headline label, holdings = holdings card title, income = money made card title, skills = sales funnel tab name.' },
        text: { type: 'string', description: 'New label, at most 40 characters.' },
      },
    },
  },
]

class Refused extends Error {}
const fail = (msg: string): never => {
  throw new Refused(msg)
}

const text = (v: unknown, what: string, max: number, min = 0, keepBreaks = false): string => {
  if (typeof v !== 'string') return fail(`${what} must be text.`)
  const t = (keepBreaks ? v.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n') : v.replace(/\s+/g, ' ')).trim()
  if (t.length < min) return fail(`${what} cannot be empty.`)
  if (t.length > max) return fail(`${what} must be at most ${max} characters.`)
  return t
}
const level = (v: unknown): number => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 5 ? v : fail('level must be a whole number from 0 to 5.'))
const levelText = (n: number) => `${n} (${LEVELS[n]})`

const skillAt = (f: Funnel, ref: unknown): Skill => (typeof ref === 'string' && findByPath(f, ref.trim())) || fail(`There is no skill with id ${String(ref)}. Use an id from the funnel, like "objections.price".`)
const stageAt = (f: Funnel, ref: unknown): Stage => f.stages.find((s) => s.slug === String(ref).trim().toLowerCase() || s.name.toLowerCase() === String(ref).trim().toLowerCase()) ?? fail(`There is no stage ${String(ref)}. Stages: ${sortedStages(f).map((s) => s.slug).join(', ')}.`)
const lineAt = (s: Skill, n: unknown) => (typeof n === 'number' && Number.isInteger(n) && s.lines[n - 1]) || fail(`That skill has ${s.lines.length} line${s.lines.length === 1 ? '' : 's'}; there is no line ${String(n)}.`)
const nextSort = (list: { sort: number }[]) => list.reduce((m, x) => Math.max(m, x.sort + 1), 0)
const swap = (f: Funnel, next: Skill): Funnel => ({ ...f, skills: f.skills.map((s) => (s.id === next.id ? next : s)) })

function relocate(f: Funnel, cur: Skill, to: Stage): Skill {
  return { ...cur, stage_id: to.id, slug: freeSlug(f, to.id, cur.slug, cur.id), sort: nextSort(skillsIn(f, to.id)) }
}

/** Run one tool call against the state. Returns the new state and a diff, or an error the model can read. */
export function apply(state: State, name: string, raw: unknown, ctx: Ctx): Applied | { error: string } {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const { funnel: f, labels } = state
  const done = (funnel: Funnel, diff: Omit<Diff, 'tool'>, result: string): Applied => ({ state: { ...state, funnel }, diff: { tool: name, ...diff }, result: `${result} This is a proposal: it is saved only if the owner presses Apply.` })
  try {
    switch (name) {
      case 'add_skill': {
        if (f.skills.length >= MAX_SKILLS) fail(`The funnel is full (${MAX_SKILLS} skills).`)
        const stage = stageAt(f, input.stage)
        const nm = text(input.name, 'name', LIMITS.name, 1)
        const lv = input.level === undefined ? 0 : level(input.level)
        const skill: Skill = {
          id: ctx.newId(),
          stage_id: stage.id,
          slug: freeSlug(f, stage.id, nm),
          name: nm,
          description: input.description === undefined ? '' : text(input.description, 'description', LIMITS.description),
          level: lv,
          level_updated_at: lv ? ctx.now : null,
          sort: nextSort(skillsIn(f, stage.id)),
          lines: [],
          notes: [],
        }
        const path = `${stage.slug}.${skill.slug}`
        const added = [`name: ${skill.name}`, ...(skill.description ? [`description: ${skill.description}`] : []), `level: ${levelText(lv)}`]
        return done({ ...f, skills: [...f.skills, skill] }, { target: path, log: `add_skill(${path})`, removed: [], added }, `Proposed new skill ${path}.`)
      }
      case 'update_skill': {
        const cur = skillAt(f, input.skill)
        const before = pathOf(f, cur)
        let next = { ...cur }
        const removed: string[] = []
        const added: string[] = []
        if (input.name !== undefined) {
          next.name = text(input.name, 'name', LIMITS.name, 1)
          if (next.name !== cur.name) (removed.push(`name: ${cur.name}`), added.push(`name: ${next.name}`))
        }
        if (input.description !== undefined) {
          next.description = text(input.description, 'description', LIMITS.description)
          if (next.description !== cur.description) (cur.description && removed.push(`description: ${cur.description}`), added.push(`description: ${next.description}`))
        }
        if (input.level !== undefined) {
          next.level = level(input.level)
          if (next.level !== cur.level) {
            next.level_updated_at = ctx.now
            removed.push(`level: ${levelText(cur.level)}`)
            added.push(`level: ${levelText(next.level)}`)
          }
        }
        if (input.stage !== undefined) {
          const to = stageAt(f, input.stage)
          if (to.id !== cur.stage_id) {
            removed.push(`stage: ${before.split('.')[0]}`)
            added.push(`stage: ${to.slug}`)
            next = relocate(f, next, to)
          }
        }
        if (!added.length) fail('Nothing would change.')
        const funnel = swap(f, next)
        const after = pathOf(funnel, next)
        return done(funnel, { target: before, log: `update_skill(${before})`, removed, added }, after === before ? 'Proposed.' : `Proposed. Its id would become ${after}.`)
      }
      case 'move_skill': {
        const cur = skillAt(f, input.skill)
        const before = pathOf(f, cur)
        const to = stageAt(f, input.stage)
        if (to.id === cur.stage_id) fail('It is already in that stage.')
        const next = relocate(f, cur, to)
        const funnel = swap(f, next)
        return done(funnel, { target: `${before} › stage`, log: `move_skill(${before})`, removed: [before.split('.')[0]], added: [to.slug] }, `Proposed. Its id would become ${pathOf(funnel, next)}.`)
      }
      case 'delete_skill': {
        const cur = skillAt(f, input.skill)
        const path = pathOf(f, cur)
        const removed = [`name: ${cur.name}`, `level: ${levelText(cur.level)}`, `${cur.lines.length} line${cur.lines.length === 1 ? '' : 's'}, ${cur.notes.length} note${cur.notes.length === 1 ? '' : 's'}`]
        return done({ ...f, skills: f.skills.filter((s) => s.id !== cur.id) }, { target: path, log: `delete_skill(${path})`, removed, added: [] }, 'Proposed deletion.')
      }
      case 'add_line': {
        const cur = skillAt(f, input.skill)
        if (cur.lines.length >= MAX_LINES) fail(`That skill already has ${MAX_LINES} lines.`)
        const t = text(input.text, 'text', LIMITS.line, 1)
        if (cur.lines.some((l) => l.text.toLowerCase() === t.toLowerCase())) fail('That skill already has this line.')
        const path = pathOf(f, cur)
        return done(swap(f, { ...cur, lines: [...cur.lines, { id: ctx.newId(), text: t, sort: nextSort(cur.lines) }] }), { target: `${path} › lines`, log: `add_line(${path})`, removed: [], added: [t] }, `Proposed as line ${cur.lines.length + 1}.`)
      }
      case 'edit_line': {
        const cur = skillAt(f, input.skill)
        const line = lineAt(cur, input.line)
        const t = text(input.text, 'text', LIMITS.line, 1)
        if (t === line.text) fail('Nothing would change.')
        const path = pathOf(f, cur)
        return done(swap(f, { ...cur, lines: cur.lines.map((l) => (l.id === line.id ? { ...l, text: t } : l)) }), { target: `${path} › lines`, log: `edit_line(${path}, ${String(input.line)})`, removed: [line.text], added: [t] }, 'Proposed.')
      }
      case 'remove_line': {
        const cur = skillAt(f, input.skill)
        const line = lineAt(cur, input.line)
        const path = pathOf(f, cur)
        return done(swap(f, { ...cur, lines: cur.lines.filter((l) => l.id !== line.id) }), { target: `${path} › lines`, log: `remove_line(${path}, ${String(input.line)})`, removed: [line.text], added: [] }, 'Proposed removal. The lines after it move up by one.')
      }
      case 'add_note': {
        const cur = skillAt(f, input.skill)
        if (cur.notes.length >= MAX_NOTES) fail(`That skill already has ${MAX_NOTES} notes.`)
        const t = text(input.text, 'text', LIMITS.note, 1, true)
        const path = pathOf(f, cur)
        return done(swap(f, { ...cur, notes: [{ id: ctx.newId(), text: t, noted_on: ctx.today, created_at: ctx.now }, ...cur.notes] }), { target: `${path} › notes`, log: `add_note(${path})`, removed: [], added: [`${ctx.today}  ${t}`] }, 'Proposed.')
      }
      case 'set_label': {
        const key = LABEL_KEYS.includes(input.key as LabelKey) ? (input.key as LabelKey) : fail(`key must be one of ${LABEL_KEYS.join(', ')}.`)
        const value = text(input.text, 'text', 40, 1)
        const before = labels[key] ?? LABEL_DEFAULTS[key]
        if (before === value) fail('Nothing would change.')
        return { state: { ...state, labels: { ...labels, [key]: value } }, diff: { tool: name, target: `labels.${key}`, log: `set_label(${key})`, removed: [before], added: [value] }, result: 'Proposed. It is saved only if the owner presses Apply.' }
      }
      case 'remember': {
        const mem = state.memory ?? fail('Memory is not switched on yet: the owner needs to add its table in Supabase first.')
        if (mem.length >= MEMORY_MAX) fail(`Memory is full (${MEMORY_MAX} facts). Propose forgetting an old one first.`)
        const t = text(input.text, 'text', MEMORY_CHARS, 1)
        if (mem.some((m) => m.text.toLowerCase() === t.toLowerCase())) fail('That is already remembered.')
        const n = mem.length + 1
        return { state: { ...state, memory: [...mem, { id: ctx.newId(), text: t, created_at: ctx.now }] }, diff: { tool: name, target: `memory › ${n}`, log: 'remember()', removed: [], added: [t] }, result: `Proposed as memory ${n}. It is saved only if the owner presses Apply.` }
      }
      case 'forget': {
        const mem = state.memory ?? fail('Memory is not switched on yet.')
        const item = (typeof input.item === 'number' && Number.isInteger(input.item) && mem[input.item - 1]) || fail(`There are ${mem.length} remembered facts; there is no number ${String(input.item)}.`)
        return { state: { ...state, memory: mem.filter((m) => m.id !== item.id) }, diff: { tool: name, target: `memory › ${String(input.item)}`, log: `forget(${String(input.item)})`, removed: [item.text], added: [] }, result: 'Proposed. The facts after it move up by one. It is saved only if the owner presses Apply.' }
      }
      default:
        return { error: `Unknown tool ${name}.` }
    }
  } catch (e) {
    if (e instanceof Refused) return { error: e.message }
    throw e
  }
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)

/** The whole funnel as compact text for the model: every skill, its level, its lines and its latest notes. */
export function describe(state: State, today: string, notesPerSkill = 3): string {
  const f = state.funnel
  const out: string[] = [`Today is ${today}. The owner's sales funnel (${f.skills.length} skills, average level ${average(f.skills).toFixed(1)} of 5):`]
  for (const st of sortedStages(f)) {
    const skills = skillsIn(f, st.id)
    out.push(`\n${String(st.position).padStart(2, '0')} ${st.slug} — ${st.name}: ${st.purpose} (average ${average(skills).toFixed(1)})`)
    for (const s of skills) {
      out.push(`  ${st.slug}.${s.slug} — "${s.name}", level ${levelText(s.level)}${s.level_updated_at ? `, updated ${s.level_updated_at.slice(0, 10)}` : ''}${s.description ? `. ${s.description}` : ''}`)
      s.lines.forEach((l, i) => out.push(`    line ${i + 1}: ${clip(l.text, 200)}`))
      s.notes.slice(0, notesPerSkill).forEach((n) => out.push(`    note ${n.noted_on}: ${clip(n.text.replace(/\s+/g, ' '), 260)}`))
      if (s.notes.length > notesPerSkill) out.push(`    (${s.notes.length - notesPerSkill} older notes not shown)`)
    }
  }
  const labels = LABEL_KEYS.map((k) => `${k}: "${state.labels[k] ?? LABEL_DEFAULTS[k]}"`).join(', ')
  const mem = state.memory === null ? '(memory is not switched on yet)' : state.memory.length ? state.memory.map((m, i) => `${i + 1}. ${m.text}`).join('\n') : '(nothing yet)'
  return `What you remember about the owner:\n${mem}\n\n${out.join('\n')}\n\nDisplay labels: ${labels}`
}
