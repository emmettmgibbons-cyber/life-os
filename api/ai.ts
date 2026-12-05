import Anthropic from '@anthropic-ai/sdk'
import { json, requireOwner, type Owner } from './_lib/auth.js'
import { costUsd, MODEL } from './_lib/pricing.js'
import { apply, describe, TOOLS, type State } from './_lib/skillOps.js'
import { loadState, saveState } from './_lib/skillStore.js'

/**
 * The in-app assistant. It can only call the tools in skillOps.ts, which edit
 * the skill tree and four display labels. The API key stays on this server.
 * Every request's real token usage is recorded and counted against the budget.
 */

const MAX_STEPS = 6
const MAX_INPUT_CHARS = 1000
const MAX_HISTORY = 8

const SYSTEM = `You are the assistant inside Life OS, a personal dashboard. You make small edits for the owner by calling tools.

What you can change: the skill tree (add, rename, describe, move, delete nodes, and set their status) and four display labels. That is all. You cannot see or change source code, API keys, stock holdings or income, and you must say so plainly if asked.

How to work: act on clear requests right away with the tools; ask one short question only when the request is truly ambiguous. Keep skill names short and descriptions to one sentence. When you finish, reply in one or two plain sentences saying what you did. No markdown, no lists, no emoji.`

type Turn = { role: 'user' | 'assistant'; text: string }

async function summary(owner: Owner) {
  const [u, s, c] = await Promise.all([
    owner.db.from('ai_usage').select('cost_usd,input_tokens,output_tokens'),
    owner.db.from('settings').select('ai_budget_usd').maybeSingle(),
    owner.db.from('ai_changes').select('id,summary,created_at').eq('undone', false).order('created_at', { ascending: false }).limit(1),
  ])
  if (u.error || s.error || c.error) throw new Error('Could not read usage.')
  const rows = (u.data ?? []) as { cost_usd: number | string; input_tokens: number; output_tokens: number }[]
  const spent = rows.reduce((n, r) => n + Number(r.cost_usd), 0)
  const budget = Number(s.data?.ai_budget_usd ?? 100)
  return {
    model: MODEL,
    configured: Boolean(process.env.ANTHROPIC_API_KEY),
    budget,
    spent,
    remaining: Math.max(0, budget - spent),
    requests: rows.length,
    inputTokens: rows.reduce((n, r) => n + r.input_tokens, 0),
    outputTokens: rows.reduce((n, r) => n + r.output_tokens, 0),
    lastChange: (c.data?.[0] as { id: string; summary: string; created_at: string } | undefined) ?? null,
  }
}

export async function GET(request: Request) {
  const owner = await requireOwner(request)
  if (owner instanceof Response) return owner
  try {
    return json(await summary(owner))
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Could not read usage.' }, 500)
  }
}

export async function POST(request: Request) {
  const owner = await requireOwner(request)
  if (owner instanceof Response) return owner
  if (!process.env.ANTHROPIC_API_KEY) return json({ error: 'The assistant is not set up yet: ANTHROPIC_API_KEY is missing on the server.' }, 503)

  const body = (await request.json().catch(() => null)) as { message?: unknown; history?: unknown } | null
  const message = typeof body?.message === 'string' ? body.message.trim() : ''
  if (!message) return json({ error: 'Type a request first.' }, 400)
  if (message.length > MAX_INPUT_CHARS) return json({ error: `Keep requests under ${MAX_INPUT_CHARS} characters.` }, 400)
  const history = (Array.isArray(body?.history) ? (body.history as Turn[]) : [])
    .filter((t) => (t?.role === 'user' || t?.role === 'assistant') && typeof t.text === 'string' && t.text.trim())
    .slice(-MAX_HISTORY)
    .map((t) => ({ role: t.role, content: t.text.slice(0, MAX_INPUT_CHARS) }))

  let before: State
  try {
    const usage = await summary(owner)
    if (usage.remaining <= 0) return json({ error: `The AI budget of $${usage.budget.toFixed(2)} is used up. Raise it under Manage data to keep going.`, budgetReached: true }, 402)
    before = await loadState(owner)
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Could not start.' }, 500)
  }

  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  const messages: Anthropic.MessageParam[] = [...history, { role: 'user', content: `${describe(before)}\n\nRequest: ${message}` }]
  let state = before
  const previews: string[] = []
  let inputTokens = 0
  let outputTokens = 0
  let reply = ''
  let failure: string | null = null

  try {
    for (let step = 0; step < MAX_STEPS; step++) {
      const res = await client.messages.create({ model: MODEL, max_tokens: 2000, system: SYSTEM, tools: TOOLS, output_config: { effort: 'low' }, messages })
      inputTokens += res.usage.input_tokens + (res.usage.cache_creation_input_tokens ?? 0) + (res.usage.cache_read_input_tokens ?? 0)
      outputTokens += res.usage.output_tokens
      const text = res.content
        .filter((b): b is Anthropic.TextBlock => b.type === 'text')
        .map((b) => b.text)
        .join(' ')
        .trim()
      if (text) reply = text
      if (res.stop_reason === 'refusal') {
        reply = 'I can not help with that request.'
        break
      }
      const calls = res.content.filter((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use')
      if (res.stop_reason !== 'tool_use' || !calls.length) break
      const results: Anthropic.ToolResultBlockParam[] = calls.map((call) => {
        const out = apply(state, call.name, call.input)
        if ('error' in out) return { type: 'tool_result', tool_use_id: call.id, content: out.error, is_error: true }
        state = out.state
        previews.push(out.preview)
        return { type: 'tool_result', tool_use_id: call.id, content: out.result }
      })
      messages.push({ role: 'assistant', content: res.content }, { role: 'user', content: results })
    }
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) failure = 'The Anthropic API key was rejected. Check ANTHROPIC_API_KEY on the server.'
    else if (e instanceof Anthropic.RateLimitError) failure = 'The assistant is busy right now. Try again in a minute.'
    else if (e instanceof Anthropic.APIError) failure = `The assistant could not answer (${e.status ?? 'network'}).`
    else failure = 'The assistant could not answer.'
  }

  // Tokens already used are recorded even when the request failed part-way.
  const cost = costUsd(inputTokens, outputTokens)
  if (inputTokens || outputTokens) await owner.db.from('ai_usage').insert({ user_id: owner.id, model: MODEL, input_tokens: inputTokens, output_tokens: outputTokens, cost_usd: cost })

  let changeId: string | null = null
  if (!failure && previews.length) {
    try {
      const log = await owner.db.from('ai_changes').insert({ user_id: owner.id, summary: previews.join('; ').slice(0, 500), before }).select('id').single()
      if (log.error) throw new Error('Could not record the change, so nothing was changed.')
      changeId = log.data.id
      await saveState(owner, before, state)
    } catch (e) {
      failure = e instanceof Error ? e.message : 'Could not save the change.'
    }
  }

  const usage = await summary(owner).catch(() => null)
  if (failure) return json({ error: failure, usage }, 502)
  return json({ reply: reply || (previews.length ? 'Done.' : 'I did not change anything.'), changes: previews, changeId, cost, inputTokens, outputTokens, usage })
}
