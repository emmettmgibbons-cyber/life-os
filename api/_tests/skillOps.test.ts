import { describe as group, expect, it } from 'vitest'
import { apply, describe, TOOLS, type State } from '../_lib/skillOps'

const base: State = {
  nodes: [
    { id: 'root', parent_id: null, name: 'In-Person Sales', description: '', status: 'in_progress', sort: 0 },
    { id: 'open', parent_id: 'root', name: 'Opening', description: 'First ten seconds', status: 'locked', sort: 0 },
    { id: 'close', parent_id: 'root', name: 'Closing', description: '', status: 'locked', sort: 1 },
    { id: 'ask', parent_id: 'close', name: 'Asking for the sale', description: '', status: 'locked', sort: 0 },
  ],
  labels: {},
}
const ok = (r: ReturnType<typeof apply>) => {
  if ('error' in r) throw new Error(r.error)
  return r
}

group('assistant tools', () => {
  it('offers only skill and label tools', () => {
    expect(TOOLS.map((t) => t.name)).toEqual(['add_skill', 'update_skill', 'move_skill', 'delete_skill', 'set_label'])
  })
  it('adds a node under a parent with the next sort order', () => {
    const r = ok(apply(base, 'add_skill', { name: '  Rapport  ', parent_id: 'root', status: 'in_progress' }, () => 'new'))
    expect(r.state.nodes.at(-1)).toEqual({ id: 'new', parent_id: 'root', name: 'Rapport', description: '', status: 'in_progress', sort: 2 })
    expect(r.preview).toBe('Add "Rapport" under "In-Person Sales"')
    expect(base.nodes).toHaveLength(4) // input is not mutated
  })
  it('renames, describes and changes status', () => {
    const r = ok(apply(base, 'update_skill', { id: 'open', name: 'The opener', status: 'done' }))
    expect(r.state.nodes.find((n) => n.id === 'open')).toMatchObject({ name: 'The opener', status: 'done', description: 'First ten seconds' })
    expect(r.preview).toBe('Rename "Opening" to "The opener"; Mark "The opener" done')
  })
  it('moves a node but never under itself or its children', () => {
    expect(ok(apply(base, 'move_skill', { id: 'ask', parent_id: 'open' })).state.nodes.find((n) => n.id === 'ask')!.parent_id).toBe('open')
    expect(ok(apply(base, 'move_skill', { id: 'close', parent_id: null })).preview).toBe('Move "Closing" to the top level')
    expect(apply(base, 'move_skill', { id: 'close', parent_id: 'ask' })).toEqual({ error: 'A skill cannot be moved under itself.' })
    expect(apply(base, 'move_skill', { id: 'close', parent_id: 'close' })).toHaveProperty('error')
  })
  it('deletes a node with everything under it', () => {
    const r = ok(apply(base, 'delete_skill', { id: 'close' }))
    expect(r.state.nodes.map((n) => n.id)).toEqual(['root', 'open'])
    expect(r.preview).toBe('Delete "Closing" and 1 skill under it')
  })
  it('renames a label and only the four known labels', () => {
    const r = ok(apply(base, 'set_label', { key: 'income', text: 'Earnings' }))
    expect(r.state.labels).toEqual({ income: 'Earnings' })
    expect(r.preview).toBe('Rename the "Money made" label to "Earnings"')
    expect(apply(base, 'set_label', { key: 'holdings_table', text: 'x' })).toHaveProperty('error')
  })
  it('rejects bad input and anything that is not one of its tools', () => {
    expect(apply(base, 'add_skill', { name: '', parent_id: null })).toHaveProperty('error')
    expect(apply(base, 'add_skill', { name: 'x'.repeat(81), parent_id: null })).toHaveProperty('error')
    expect(apply(base, 'add_skill', { name: 'A', parent_id: 'missing' })).toHaveProperty('error')
    expect(apply(base, 'update_skill', { id: 'open', status: 'mastered' })).toHaveProperty('error')
    expect(apply(base, 'update_skill', { id: 'open' })).toEqual({ error: 'Nothing would change.' })
    for (const name of ['edit_file', 'read_env', 'add_holding', 'delete_income', 'run_sql']) expect(apply(base, name, {})).toEqual({ error: `Unknown tool ${name}.` })
  })
  it('describes the tree for the model', () => {
    expect(describe(base)).toContain('  - Opening [locked] (id: open) — First ten seconds')
    expect(describe(base)).toContain('income: "Money made"')
  })
})
