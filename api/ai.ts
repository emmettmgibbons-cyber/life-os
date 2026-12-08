import Anthropic from '@anthropic-ai/sdk'
import { adminDb, json, requireAppOwner, type Owner } from './_lib/auth.js'
import { costUsd, MODEL } from './_lib/pricing.js'
import { apply, describe, TOOLS, type Diff, type Op, type State } from './_lib/skillOps.js'
import { ctxFor, loadState, NotSetUp } from './_lib/skillStore.js'

/**
 * The sales coach. On every request it is given the owner's whole sales funnel
 * and the recent chat. It can only call the tools in skillOps.ts, and a tool
 * call only *proposes* a change: nothing is saved here. The owner sees a diff
 * and applies it through ai-apply.ts. The API key stays on this server, and
 * every request's real token usage is recorded and counted against the budget.
 */

const MAX_STEPS = 8
const MAX_INPUT_CHARS = 2000
const MAX_HISTORY = 24
const MAX_TURN_CHARS = 1500

const SYSTEM = `You are the owner's in-person sales coach inside Life OS. They sell face to face, often door to door, and are building their skills stage by stage: opening, rapport, discovery, pitch, objections, close, follow-up. Every message includes their full funnel: each skill's id (like objections.price), level from 0 to 5, the lines they have saved, and their latest notes.

How you talk
- Direct and practical. Short answers, usually under 120 words. Specific lines they can say out loud beat theory every time.
- Honest. If what they did was weak, say so plainly and say what to do instead. Do not flatter.
- Never suggest manipulative, high-pressure or dishonest tactics: no fake urgency, no invented scarcity, no made-up neighbours or reviews, no guilt. Lines must be true and something a decent person would say.
- Plain text only. No markdown, no headings, no bold, no emoji. Short lines; simple dashes for lists are fine.
- Refer to skills by their id exactly as shown, for example objections.price, so the app can link them.

Changing the funnel
- Your tools only PROPOSE changes. The owner sees each one as a diff with Apply and Cancel; nothing is saved until they apply. So say "I've proposed" or "Apply it if you want it", never "I've saved".
- Tools: add_skill, update_skill, move_skill, delete_skill, add_line, edit_line, remove_line, add_note, remember, forget, set_label. That is everything you can change. You cannot see or change source code, API keys, stock holdings or income; say so plainly if asked.
- Notes record what actually happened in a real conversation, in the owner's terms, one to three sentences. Lines are things to say next time.
- Only suggest a level change when what they describe clearly supports it (0 Not started, 1 Tried it, 2 Shaky, 3 Decent, 4 Strong, 5 Natural). One step at a time. Trying a skill for the first time moves 0 to 1.

Memory
- Every message starts with what you remember about the owner, numbered. Use it: fit your lines and drills to what they sell, their prices, area, customers, goals and how they like to be coached. Do not repeat it back to them unprompted.
- When they mention a lasting fact about themselves or their selling (what they sell and for how much, where, who their customers are, goals, schedule, strengths, habits they want to break, how they want you to coach), propose saving it with remember: one short third-person fact. If they say "remember that ...", always propose it.
- Do not remember one-off events (those are notes on skills), things already in memory, or anything sensitive: passwords, keys, bank or card details, home addresses, health, or other people's personal details.
- If a remembered fact is wrong or out of date, propose forget on its number and remember the new version. If they ask what you remember, list it.

Commands and what to do
- /log, or any description of a real conversation they had: work out which skills were involved (one to three), propose a dated note on each with add_note, propose a level change with update_skill only if clearly warranted, then give ONE better line to use next time and propose saving it with add_line on the most relevant skill. Keep the reply to a few lines.
- /debrief: two things they did well, one thing to fix, one line to try next time. If they have not described a conversation yet, ask what happened. Propose notes only if they ask or it is clearly useful.
- /roleplay, or "be a tough customer for ...": play the customer. One short in-character message at a time, realistic, not a pushover, no coaching and no stage directions while in character. Stay in character until they say stop. When they say stop: score them 1 to 10 with two or three brief reasons, give one line that would have worked better, and ask if they want notes saved. During role-play call NO tools. After it ends, propose notes only if they say yes.
- /weakest, and questions about their skills: answer from the funnel data, naming skill ids and levels. The weakest stage is the one with the lowest average among stages they have started; if nothing is started, say that and suggest where to begin.
- /drill: pick one or two skills, favouring low levels that have been started and anything recent notes show going wrong, and give a concrete 10-minute drill: what to do minute by minute, out loud, with the exact lines to practise.

If a request is unclear, ask one short question. If it has nothing to do with selling or their funnel, say briefly that you are their sales coach and steer back.`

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
  const owner = await requireAppOwner(request)
  if (owner instanceof Response) return owner
  try {
    return json(await summary(owner))
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Could not read usage.' }, 500)
  }
}

export async function POST(request: Request) {
  const owner = await requireAppOwner(request)
  if (owner instanceof Response) return owner
  if (!process.env.ANTHROPIC_API_KEY) return json({ error: 'The assistant is not set up yet: ANTHROPIC_API_KEY is missing on the server.' }, 503)

  const body = (await request.json().catch(() => null)) as { message?: unknown; history?: unknown; today?: unknown } | null
  const message = typeof body?.message === 'string' ? body.message.trim() : ''
  if (!message) return json({ error: 'Type a message first.' }, 400)
  if (message.length > MAX_INPUT_CHARS) return json({ error: `Keep messages under ${MAX_INPUT_CHARS} characters.` }, 400)
  const history = (Array.isArray(body?.history) ? (body.history as Turn[]) : [])
    .filter((t) => (t?.role === 'user' || t?.role === 'assistant') && typeof t.text === 'string' && t.text.trim())
    .slice(-MAX_HISTORY)
    .map((t) => ({ role: t.role, content: t.text.slice(0, MAX_TURN_CHARS) }))

  let before: State
  try {
    const usage = await summary(owner)
    if (usage.remaining <= 0) return json({ error: `The AI budget of $${usage.budget.toFixed(2)} is used up. Raise it under Manage data to keep going.`, budgetReached: true }, 402)
    before = await loadState(owner)
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Could not start.' }, e instanceof NotSetUp ? 503 : 500)
  }

  const ctx = ctxFor(body?.today)
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  // the conversation must start with the owner's turn
  while (history.length && history[0].role !== 'user') history.shift()
  const messages: Anthropic.MessageParam[] = [...history, { role: 'user', content: `${describe(before, ctx.today)}\n\nMessage from the owner: ${message}` }]
  let state = before
  const ops: Op[] = []
  const diffs: Diff[] = []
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
        .join('\n')
        .trim()
      if (text) reply = text
      if (res.stop_reason === 'refusal') {
        reply = 'I can not help with that request.'
        break
      }
      const calls = res.content.filter((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use')
      if (res.stop_reason !== 'tool_use' || !calls.length) break
      const results: Anthropic.ToolResultBlockParam[] = calls.map((call) => {
        const out = apply(state, call.name, call.input, ctx)
        if ('error' in out) return { type: 'tool_result', tool_use_id: call.id, content: out.error, is_error: true }
        state = out.state
        ops.push({ name: call.name, input: call.input })
        diffs.push(out.diff)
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
  // Recorded with the server key: users can read their usage but not change it.
  if (inputTokens || outputTokens) await (adminDb() ?? owner.db).from('ai_usage').insert({ user_id: owner.id, model: MODEL, input_tokens: inputTokens, output_tokens: outputTokens, cost_usd: cost })

  const usage = await summary(owner).catch(() => null)
  if (failure) return json({ error: failure, usage }, 502)
  // Nothing has been saved: the proposal goes back to the owner to apply or cancel.
  return json({ reply: reply || (diffs.length ? 'Here is what I would change.' : 'I have nothing to add.'), proposal: diffs.length ? { ops, diffs } : null, cost, inputTokens, outputTokens, usage })
}
