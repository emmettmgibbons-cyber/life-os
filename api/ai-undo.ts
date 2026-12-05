import { json, requireOwner } from './_lib/auth.js'
import type { State } from './_lib/skillOps.js'
import { loadState, saveState } from './_lib/skillStore.js'

/** Put the skill tree and labels back to how they were before the assistant's last change. */
export async function POST(request: Request) {
  const owner = await requireOwner(request)
  if (owner instanceof Response) return owner
  const last = await owner.db.from('ai_changes').select('id,summary,before').eq('undone', false).order('created_at', { ascending: false }).limit(1)
  if (last.error) return json({ error: 'Could not read the change history.' }, 500)
  const change = last.data?.[0] as { id: string; summary: string; before: State } | undefined
  if (!change) return json({ error: 'There is nothing to undo.' }, 404)
  try {
    await saveState(owner, await loadState(owner), change.before)
    const mark = await owner.db.from('ai_changes').update({ undone: true }).eq('id', change.id)
    if (mark.error) throw new Error('The change was undone but could not be marked as undone.')
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Could not undo.' }, 500)
  }
  return json({ undone: change.summary })
}
