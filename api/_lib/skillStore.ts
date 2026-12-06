import type { Owner } from './auth.js'
import { assemble, type Funnel } from '../../src/lib/funnel.js'
import type { Memory, State } from './skillOps.js'

/** Thrown when the funnel tables have not been created yet. */
export class NotSetUp extends Error {}

const isMissing = (e: { code?: string; message?: string }) => e.code === 'PGRST205' || e.code === '42P01' || /could not find the table|does not exist/i.test(e.message ?? '')

export async function loadState(owner: Owner): Promise<State> {
  const [st, sk, li, no, s, m] = await Promise.all([
    owner.db.from('funnel_stages').select('id,slug,name,purpose,position'),
    owner.db.from('funnel_skills').select('id,stage_id,slug,name,description,level,level_updated_at,sort'),
    owner.db.from('funnel_lines').select('id,skill_id,text,sort'),
    owner.db.from('funnel_notes').select('id,skill_id,text,noted_on,created_at'),
    owner.db.from('settings').select('labels').maybeSingle(),
    owner.db.from('coach_memory').select('id,text,created_at').order('created_at', { ascending: true }),
  ])
  const bad = st.error || sk.error || li.error || no.error
  if (bad) {
    const e = bad as { code?: string; message?: string }
    if (isMissing(e)) throw new NotSetUp('The sales funnel tables are not in the database yet. Run supabase/migrations/2026-12-06_sales_funnel.sql in Supabase.')
    throw new Error('Could not read the sales funnel.')
  }
  if (s.error) throw new Error('Could not read the labels.')
  // memory is optional: without its table the coach simply works without it
  if (m.error && !isMissing(m.error)) throw new Error('Could not read the coach memory.')
  const memory = m.error ? null : ((m.data ?? []) as Memory[])
  return { funnel: assemble(st.data ?? [], sk.data ?? [], li.data ?? [], no.data ?? []), labels: (s.data?.labels ?? {}) as State['labels'], memory }
}

type Row = { id: string } & Record<string, unknown>
const flat = (f: Funnel) => ({
  skills: f.skills.map(({ lines: _l, notes: _n, ...s }): Row => s),
  lines: f.skills.flatMap((s) => s.lines.map((l): Row => ({ ...l, skill_id: s.id }))),
  notes: f.skills.flatMap((s) => s.notes.map((n): Row => ({ ...n, skill_id: s.id }))),
})

/**
 * Make the saved funnel and labels match `target`. Only rows that differ are
 * written, and rows are written before any are removed, so a failure part-way
 * can never leave less than intended. Stages are never changed here.
 */
export async function saveState(owner: Owner, current: State, target: State): Promise<void> {
  const cur = flat(current.funnel)
  const next = flat(target.funnel)
  const sync = async (table: string, a: Row[], b: Row[], phase: 'write' | 'remove') => {
    if (phase === 'write') {
      const had = new Map(a.map((r) => [r.id, JSON.stringify(r)]))
      const changed = b.filter((r) => had.get(r.id) !== JSON.stringify(r))
      if (changed.length && (await owner.db.from(table).upsert(changed.map((r) => ({ ...r, user_id: owner.id })))).error) throw new Error('Could not save the sales funnel.')
    } else {
      const keep = new Set(b.map((r) => r.id))
      const gone = a.filter((r) => !keep.has(r.id)).map((r) => r.id)
      if (gone.length && (await owner.db.from(table).delete().in('id', gone)).error) throw new Error('Could not save the sales funnel.')
    }
  }
  await sync('funnel_skills', cur.skills, next.skills, 'write')
  await sync('funnel_lines', cur.lines, next.lines, 'write')
  await sync('funnel_notes', cur.notes, next.notes, 'write')
  await sync('funnel_lines', cur.lines, next.lines, 'remove')
  await sync('funnel_notes', cur.notes, next.notes, 'remove')
  await sync('funnel_skills', cur.skills, next.skills, 'remove')
  if (current.memory && target.memory) {
    await sync('coach_memory', current.memory, target.memory, 'write')
    await sync('coach_memory', current.memory, target.memory, 'remove')
  }
  if (JSON.stringify(current.labels) !== JSON.stringify(target.labels)) {
    const set = await owner.db.from('settings').update({ labels: target.labels, updated_at: new Date().toISOString() }).eq('user_id', owner.id)
    if (set.error) throw new Error('Could not save the labels.')
  }
}

export const ctxFor = (today: unknown) => ({
  newId: () => crypto.randomUUID(),
  today: typeof today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(today) ? today : new Date().toISOString().slice(0, 10),
  now: new Date().toISOString(),
})
