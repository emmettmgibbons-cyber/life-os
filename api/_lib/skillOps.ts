/**
 * The complete list of things the assistant can do. Each tool maps to one small
 * function here that checks its input and edits an in-memory copy of the skill
 * tree or the display labels. Nothing in this file can reach source code,
 * secrets, holdings or income: those are simply not part of the state it is given.
 */
import { LABEL_DEFAULTS, type LabelKey, type SkillNode, type SkillStatus } from '../../src/lib/types.js'

export type Labels = Partial<Record<LabelKey, string>>
export type State = { nodes: SkillNode[]; labels: Labels }
export type Applied = { state: State; preview: string; result: string }

const STATUSES: SkillStatus[] = ['locked', 'in_progress', 'done']
const STATUS_TEXT: Record<SkillStatus, string> = { locked: 'locked', in_progress: 'in progress', done: 'done' }
const LABEL_KEYS = Object.keys(LABEL_DEFAULTS) as LabelKey[]
export const MAX_NODES = 200

export const TOOLS = [
  {
    name: 'add_skill',
    description: 'Add a new skill node to the tree. Returns the new node id, which can be used as parent_id for further nodes.',
    input_schema: {
      type: 'object' as const,
      additionalProperties: false,
      required: ['name', 'parent_id'],
      properties: {
        name: { type: 'string', description: 'Short name, at most 80 characters.' },
        description: { type: 'string', description: 'One short sentence, at most 200 characters.' },
        status: { type: 'string', enum: STATUSES, description: 'Defaults to locked.' },
        parent_id: { type: ['string', 'null'], description: 'Id of the parent node, or null to start a new top-level branch.' },
      },
    },
  },
  {
    name: 'update_skill',
    description: 'Rename a skill node, change its description, or change its status. Only the fields given are changed.',
    input_schema: {
      type: 'object' as const,
      additionalProperties: false,
      required: ['id'],
      properties: {
        id: { type: 'string' },
        name: { type: 'string', description: 'At most 80 characters.' },
        description: { type: 'string', description: 'At most 200 characters.' },
        status: { type: 'string', enum: STATUSES },
      },
    },
  },
  {
    name: 'move_skill',
    description: 'Move a skill node (with everything under it) to a different parent, or to the top level.',
    input_schema: {
      type: 'object' as const,
      additionalProperties: false,
      required: ['id', 'parent_id'],
      properties: { id: { type: 'string' }, parent_id: { type: ['string', 'null'], description: 'New parent id, or null for top level.' } },
    },
  },
  {
    name: 'delete_skill',
    description: 'Delete a skill node and everything under it.',
    input_schema: { type: 'object' as const, additionalProperties: false, required: ['id'], properties: { id: { type: 'string' } } },
  },
  {
    name: 'set_label',
    description: 'Rename one of the small display labels in the app.',
    input_schema: {
      type: 'object' as const,
      additionalProperties: false,
      required: ['key', 'text'],
      properties: {
        key: { type: 'string', enum: LABEL_KEYS, description: 'portfolio = dashboard headline label, holdings = holdings card title, income = money made card title, skills = skill tree tab name.' },
        text: { type: 'string', description: 'New label, at most 40 characters.' },
      },
    },
  },
]

class Refused extends Error {}
const fail = (msg: string): never => {
  throw new Refused(msg)
}

const text = (v: unknown, what: string, max: number, min = 0): string => {
  if (typeof v !== 'string') return fail(`${what} must be text.`)
  const t = v.replace(/\s+/g, ' ').trim()
  if (t.length < min) return fail(`${what} cannot be empty.`)
  if (t.length > max) return fail(`${what} must be at most ${max} characters.`)
  return t
}
const status = (v: unknown): SkillStatus => (STATUSES.includes(v as SkillStatus) ? (v as SkillStatus) : fail('status must be locked, in_progress or done.'))
const find = (nodes: SkillNode[], id: unknown): SkillNode => nodes.find((n) => n.id === id) ?? fail(`There is no skill with id ${String(id)}.`)
const parentOf = (nodes: SkillNode[], id: unknown): string | null => (id === null ? null : find(nodes, id).id)
const nextSort = (nodes: SkillNode[], parent: string | null) => nodes.filter((n) => n.parent_id === parent).reduce((m, n) => Math.max(m, n.sort + 1), 0)

export function descendants(nodes: SkillNode[], id: string): Set<string> {
  const out = new Set<string>([id])
  let grew = true
  while (grew) {
    grew = false
    for (const n of nodes) {
      if (n.parent_id && out.has(n.parent_id) && !out.has(n.id)) {
        out.add(n.id)
        grew = true
      }
    }
  }
  return out
}

/** Run one tool call against the state. Returns the new state, or an error the model can read. */
export function apply(state: State, name: string, raw: unknown, newId: () => string = () => crypto.randomUUID()): Applied | { error: string } {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const { nodes, labels } = state
  try {
    switch (name) {
      case 'add_skill': {
        if (nodes.length >= MAX_NODES) fail(`The tree is full (${MAX_NODES} skills).`)
        const parent_id = parentOf(nodes, input.parent_id ?? null)
        const node: SkillNode = {
          id: newId(),
          parent_id,
          name: text(input.name, 'name', 80, 1),
          description: input.description === undefined ? '' : text(input.description, 'description', 200),
          status: input.status === undefined ? 'locked' : status(input.status),
          sort: nextSort(nodes, parent_id),
        }
        const under = parent_id ? ` under "${find(nodes, parent_id).name}"` : ' as a new branch'
        return { state: { nodes: [...nodes, node], labels }, preview: `Add "${node.name}"${under}`, result: `Added. New id: ${node.id}` }
      }
      case 'update_skill': {
        const cur = find(nodes, input.id)
        const next = { ...cur }
        const parts: string[] = []
        if (input.name !== undefined) {
          next.name = text(input.name, 'name', 80, 1)
          if (next.name !== cur.name) parts.push(`Rename "${cur.name}" to "${next.name}"`)
        }
        if (input.status !== undefined) {
          next.status = status(input.status)
          if (next.status !== cur.status) parts.push(`Mark "${next.name}" ${STATUS_TEXT[next.status]}`)
        }
        if (input.description !== undefined) {
          next.description = text(input.description, 'description', 200)
          if (next.description !== cur.description) parts.push(`Update the description of "${next.name}"`)
        }
        if (!parts.length) fail('Nothing would change.')
        return { state: { nodes: nodes.map((n) => (n.id === cur.id ? next : n)), labels }, preview: parts.join('; '), result: 'Updated.' }
      }
      case 'move_skill': {
        const cur = find(nodes, input.id)
        const parent_id = parentOf(nodes, input.parent_id ?? null)
        if (parent_id && descendants(nodes, cur.id).has(parent_id)) fail('A skill cannot be moved under itself.')
        if (parent_id === cur.parent_id) fail('It is already there.')
        const next = { ...cur, parent_id, sort: nextSort(nodes, parent_id) }
        const where = parent_id ? `under "${find(nodes, parent_id).name}"` : 'to the top level'
        return { state: { nodes: nodes.map((n) => (n.id === cur.id ? next : n)), labels }, preview: `Move "${cur.name}" ${where}`, result: 'Moved.' }
      }
      case 'delete_skill': {
        const cur = find(nodes, input.id)
        const gone = descendants(nodes, cur.id)
        const extra = gone.size - 1
        return {
          state: { nodes: nodes.filter((n) => !gone.has(n.id)), labels },
          preview: `Delete "${cur.name}"${extra ? ` and ${extra} skill${extra === 1 ? '' : 's'} under it` : ''}`,
          result: 'Deleted.',
        }
      }
      case 'set_label': {
        const key = LABEL_KEYS.includes(input.key as LabelKey) ? (input.key as LabelKey) : fail(`key must be one of ${LABEL_KEYS.join(', ')}.`)
        const value = text(input.text, 'text', 40, 1)
        const before = labels[key] ?? LABEL_DEFAULTS[key]
        if (before === value) fail('Nothing would change.')
        return { state: { nodes, labels: { ...labels, [key]: value } }, preview: `Rename the "${before}" label to "${value}"`, result: 'Label changed.' }
      }
      default:
        return { error: `Unknown tool ${name}.` }
    }
  } catch (e) {
    if (e instanceof Refused) return { error: e.message }
    throw e
  }
}

/** The tree as compact text for the model. */
export function describe(state: State): string {
  const kids = (p: string | null) => state.nodes.filter((n) => n.parent_id === p).sort((a, b) => a.sort - b.sort)
  const lines: string[] = []
  const walk = (p: string | null, depth: number) => {
    for (const n of kids(p)) {
      lines.push(`${'  '.repeat(depth)}- ${n.name} [${n.status}] (id: ${n.id})${n.description ? ` — ${n.description}` : ''}`)
      walk(n.id, depth + 1)
    }
  }
  walk(null, 0)
  const labels = LABEL_KEYS.map((k) => `${k}: "${state.labels[k] ?? LABEL_DEFAULTS[k]}"`).join(', ')
  return `Skill tree:\n${lines.join('\n') || '(empty)'}\n\nLabels: ${labels}`
}
