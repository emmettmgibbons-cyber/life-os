import { json, requireAppOwner } from './_lib/auth.js'
import type { State } from './_lib/skillOps.js'
import { loadState, saveState } from './_lib/skillStore.js'

/** Put the sales funnel and labels back to how they were before the coach's last applied change. */
export async function POST(request: Request) {
  const owner = await requireAppOwner(request)
  if (owner instanceof Response) return owner
  const last = await owner.db.from('ai_changes').select('id,summary,before').eq('undone', false).order('created_at', { ascending: false }).limit(1)
  if (last.error) return json({ error: 'Could not read the change history.' }, 500)
  const change = last.data?.[0] as { id: string; summary: string; before: State } | undefined
  // changes recorded by the old skill tree have a different shape and cannot be replayed
  if (!change || !change.before?.funnel) return json({ error: 'There is nothing to undo.' }, 404)
  try {
    const now = await loadState(owner)
    // changes saved before memory existed leave memory as it is
    await saveState(owner, now, { ...change.before, memory: change.before.memory === undefined ? now.memory : change.before.memory })
    const mark = await owner.db.from('ai_changes').update({ undone: true }).eq('id', change.id)
    if (mark.error) throw new Error('The change was undone but could not be marked as undone.')
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Could not undo.' }, 500)
  }
  return json({ undone: change.summary })
}
