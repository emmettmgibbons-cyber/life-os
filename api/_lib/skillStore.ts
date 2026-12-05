import type { Owner } from './auth.js'
import type { SkillNode } from '../../src/lib/types.js'
import type { State } from './skillOps.js'

const COLS = 'id,parent_id,name,description,status,sort'

export async function loadState(owner: Owner): Promise<State> {
  const [n, s] = await Promise.all([owner.db.from('skill_nodes').select(COLS), owner.db.from('settings').select('labels').maybeSingle()])
  if (n.error || s.error) throw new Error('Could not read the skill tree.')
  return { nodes: (n.data ?? []) as SkillNode[], labels: (s.data?.labels ?? {}) as State['labels'] }
}

/**
 * Make the saved tree and labels match `target`. Rows are written before any
 * are removed, so a failure part-way can never leave fewer skills than intended.
 */
export async function saveState(owner: Owner, current: State, target: State): Promise<void> {
  if (target.nodes.length) {
    const up = await owner.db.from('skill_nodes').upsert(target.nodes.map((n) => ({ ...n, user_id: owner.id })))
    if (up.error) throw new Error('Could not save the skill tree.')
  }
  const keep = new Set(target.nodes.map((n) => n.id))
  const gone = current.nodes.filter((n) => !keep.has(n.id)).map((n) => n.id)
  if (gone.length) {
    const del = await owner.db.from('skill_nodes').delete().in('id', gone)
    if (del.error) throw new Error('Could not save the skill tree.')
  }
  if (JSON.stringify(current.labels) !== JSON.stringify(target.labels)) {
    const set = await owner.db.from('settings').update({ labels: target.labels, updated_at: new Date().toISOString() }).eq('user_id', owner.id)
    if (set.error) throw new Error('Could not save the labels.')
  }
}
