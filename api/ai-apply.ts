import { json, requireAppOwner } from './_lib/auth.js'
import { apply, type Diff, type Op, type State } from './_lib/skillOps.js'
import { ctxFor, loadState, saveState } from './_lib/skillStore.js'

/**
 * Save a change the coach proposed, after the owner pressed Apply. The same
 * checked tool functions run again here against the current funnel, so nothing
 * outside the coach's tool list can be written. No model is called.
 */
export async function POST(request: Request) {
  const owner = await requireAppOwner(request)
  if (owner instanceof Response) return owner
  const body = (await request.json().catch(() => null)) as { ops?: unknown; today?: unknown } | null
  const ops = (Array.isArray(body?.ops) ? body.ops : []) as Op[]
  if (!ops.length || ops.length > 20 || ops.some((o) => typeof o?.name !== 'string')) return json({ error: 'There is nothing to apply.' }, 400)

  let before: State
  try {
    before = await loadState(owner)
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Could not read the sales funnel.' }, 500)
  }
  const ctx = ctxFor(body?.today)
  let state = before
  const diffs: Diff[] = []
  for (const op of ops) {
    const out = apply(state, op.name, op.input, ctx)
    if ('error' in out) return json({ error: `This no longer fits the funnel, so nothing was changed. ${out.error}` }, 409)
    state = out.state
    diffs.push(out.diff)
  }
  try {
    const log = await owner.db.from('ai_changes').insert({ user_id: owner.id, summary: diffs.map((d) => d.log).join('; ').slice(0, 500), before }).select('id').single()
    if (log.error) throw new Error('Could not record the change, so nothing was changed.')
    await saveState(owner, before, state)
    return json({ changeId: log.data.id as string, applied: diffs.map((d) => d.log), summary: diffs.map((d) => d.log).join('; ') })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Could not save the change.' }, 500)
  }
}
