import { describe as group, expect, it } from 'vitest'
import { apply, describe, TOOLS, type State } from '../_lib/skillOps'

let n = 0
const ctx = { newId: () => `new${++n}`, today: '2026-12-06', now: '2026-12-06T12:00:00.000Z' }
const base = (): State => ({
  labels: {},
  memory: [{ id: 'm1', text: 'Sells lawn mowing at $25 a yard.', created_at: '2026-12-01T00:00:00.000Z' }],
  funnel: {
    stages: [
      { id: 's5', slug: 'objections', name: 'Objections', purpose: 'Turn doubts into reasons.', position: 5 },
      { id: 's6', slug: 'close', name: 'Close', purpose: 'Ask for the yes.', position: 6 },
    ],
    skills: [
      { id: 'k1', stage_id: 's5', slug: 'price', name: 'Price', description: 'Stay relaxed.', level: 1, level_updated_at: null, sort: 0, lines: [{ id: 'l1', text: 'That’s fair.', sort: 0 }, { id: 'l2', text: 'What were you expecting?', sort: 1 }], notes: [] },
      { id: 'k2', stage_id: 's6', slug: 'asking-clearly', name: 'Asking clearly', description: '', level: 0, level_updated_at: null, sort: 0, lines: [], notes: [] },
    ],
  },
})
const ok = (state: State, name: string, input: unknown) => {
  const out = apply(state, name, input, ctx)
  if ('error' in out) throw new Error(out.error)
  return out
}
const err = (state: State, name: string, input: unknown) => (apply(state, name, input, ctx) as { error: string }).error

group('coach tools', () => {
  it('offers exactly the funnel tools and the label tool', () => {
    expect(TOOLS.map((t) => t.name)).toEqual(['add_skill', 'update_skill', 'move_skill', 'delete_skill', 'add_line', 'edit_line', 'remove_line', 'add_note', 'remember', 'forget', 'set_label'])
  })

  it('adds a dated note as a diff without touching the input state', () => {
    const state = base()
    const out = ok(state, 'add_note', { skill: 'objections.price', text: 'Froze when he said $25 was too much.' })
    expect(out.diff).toEqual({ tool: 'add_note', target: 'objections.price › notes', log: 'add_note(objections.price)', removed: [], added: ['2026-12-06  Froze when he said $25 was too much.'] })
    expect(out.state.funnel.skills[0].notes[0]).toMatchObject({ noted_on: '2026-12-06', text: 'Froze when he said $25 was too much.' })
    expect(state.funnel.skills[0].notes).toEqual([])
  })

  it('adds, edits and removes lines by number', () => {
    let s = ok(base(), 'add_line', { skill: 'objections.price', text: 'Would the front only for $15 help?' })
    expect(s.diff.added).toEqual(['Would the front only for $15 help?'])
    expect(s.result).toContain('line 3')
    s = ok(s.state, 'edit_line', { skill: 'objections.price', line: 1, text: 'That’s fair. What were you expecting it to be?' })
    expect(s.diff).toMatchObject({ target: 'objections.price › lines', removed: ['That’s fair.'], added: ['That’s fair. What were you expecting it to be?'] })
    s = ok(s.state, 'remove_line', { skill: 'objections.price', line: 2 })
    expect(s.state.funnel.skills[0].lines.map((l) => l.id)).toHaveLength(2)
    expect(err(s.state, 'remove_line', { skill: 'objections.price', line: 9 })).toContain('no line 9')
    expect(err(base(), 'add_line', { skill: 'objections.price', text: 'that’s fair.' })).toContain('already has this line')
  })

  it('changes level with labels and stamps the time', () => {
    const out = ok(base(), 'update_skill', { skill: 'objections.price', level: 2 })
    expect(out.diff).toMatchObject({ target: 'objections.price', removed: ['level: 1 (Tried it)'], added: ['level: 2 (Shaky)'] })
    expect(out.state.funnel.skills[0].level_updated_at).toBe(ctx.now)
    expect(err(base(), 'update_skill', { skill: 'objections.price', level: 7 })).toContain('0 to 5')
    expect(err(base(), 'update_skill', { skill: 'objections.price', level: 1 })).toBe('Nothing would change.')
  })

  it('adds a skill with a slug, moves it, and deletes it', () => {
    let s = ok(base(), 'add_skill', { stage: 'close', name: '“Asking  clearly”' })
    expect(s.diff.target).toBe('close.asking-clearly-2')
    s = ok(s.state, 'move_skill', { skill: 'close.asking-clearly-2', stage: 'objections' })
    expect(s.diff).toMatchObject({ target: 'close.asking-clearly-2 › stage', removed: ['close'], added: ['objections'] })
    expect(s.result).toContain('objections.asking-clearly-2')
    s = ok(s.state, 'delete_skill', { skill: 'objections.price' })
    expect(s.diff.removed).toEqual(['name: Price', 'level: 1 (Tried it)', '2 lines, 0 notes'])
    expect(s.state.funnel.skills.map((k) => k.id)).toHaveLength(2)
  })

  it('refuses unknown skills, stages and tools', () => {
    expect(err(base(), 'add_note', { skill: 'pitch.nope', text: 'x' })).toContain('no skill with id pitch.nope')
    expect(err(base(), 'add_skill', { stage: 'pipeline', name: 'x' })).toContain('no stage')
    expect(err(base(), 'delete_holding', { id: 'h1' })).toBe('Unknown tool delete_holding.')
    expect(err(base(), 'run_code', {})).toBe('Unknown tool run_code.')
  })

  it('renames a label', () => {
    const out = ok(base(), 'set_label', { key: 'income', text: 'Earned' })
    expect(out.diff).toMatchObject({ target: 'labels.income', removed: ['Money made'], added: ['Earned'] })
    expect(out.state.labels).toEqual({ income: 'Earned' })
  })

  it('describes the whole funnel for the model', () => {
    const s = ok(base(), 'add_note', { skill: 'objections.price', text: 'He said too much.' }).state
    const d = describe(s, '2026-12-06')
    expect(d).toContain('05 objections — Objections: Turn doubts into reasons. (average 1.0)')
    expect(d).toContain('objections.price — "Price", level 1 (Tried it). Stay relaxed.')
    expect(d).toContain('line 2: What were you expecting?')
    expect(d).toContain('note 2026-12-06: He said too much.')
    expect(d).toContain('skills: "Sales funnel"')
  })

  it('remembers and forgets facts by number, as proposals', () => {
    const state = base()
    const r = ok(state, 'remember', { text: 'Works weekends in Oak Park.' })
    expect(r.diff).toEqual({ tool: 'remember', target: 'memory › 2', log: 'remember()', removed: [], added: ['Works weekends in Oak Park.'] })
    expect(r.state.memory?.map((m) => m.text)).toEqual(['Sells lawn mowing at $25 a yard.', 'Works weekends in Oak Park.'])
    expect(state.memory).toHaveLength(1)
    expect(err(r.state, 'remember', { text: 'works weekends in oak park.' })).toMatch(/already/)
    const f = ok(r.state, 'forget', { item: 1 })
    expect(f.diff).toMatchObject({ target: 'memory › 1', log: 'forget(1)', removed: ['Sells lawn mowing at $25 a yard.'], added: [] })
    expect(f.state.memory?.map((m) => m.text)).toEqual(['Works weekends in Oak Park.'])
    expect(err(f.state, 'forget', { item: 5 })).toMatch(/no number 5/)
  })

  it('refuses memory changes while its table is missing, and says so in the context', () => {
    const state = { ...base(), memory: null }
    expect(err(state, 'remember', { text: 'x' })).toMatch(/not switched on/)
    expect(describe(state, '2026-12-06')).toMatch(/memory is not switched on yet/)
    expect(describe(base(), '2026-12-06')).toMatch(/What you remember about the owner:\n1\. Sells lawn mowing/)
  })
})
