import { beforeEach, describe, expect, it, vi } from 'vitest'

type Row = Record<string, unknown>
const tables: Record<string, Row[]> = {}
let seq = 0

// Just enough of the database client for these routes.
function query(table: string) {
  // a table that was never created answers like PostgREST does
  if (!tables[table]) {
    const missing = { data: null, error: { code: 'PGRST205', message: `Could not find the table 'public.${table}'` } }
    const m: Record<string, unknown> = { select: () => m, order: () => m, then: (res: (v: unknown) => unknown) => res(missing) }
    return m
  }
  let rows = [...tables[table]]
  const q = {
    select: () => q,
    eq: (k: string, v: unknown) => ((rows = rows.filter((r) => r[k] === v)), q),
    in: (k: string, v: unknown[]) => ((rows = rows.filter((r) => v.includes(r[k]))), q),
    order: () => ((rows = [...rows].reverse()), q),
    limit: (n: number) => ((rows = rows.slice(0, n)), q),
    maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
    single: async () => ({ data: rows[0], error: null }),
    then: (res: (v: { data: Row[]; error: null }) => unknown) => res({ data: rows, error: null }),
    insert: (r: Row) => {
      const row = { id: `id${++seq}`, undone: false, ...JSON.parse(JSON.stringify(r)) }
      tables[table].push(row)
      rows = [row]
      return q
    },
    upsert: async (list: Row[]) => {
      for (const r of list) {
        const i = tables[table].findIndex((x) => x.id === r.id)
        if (i >= 0) tables[table][i] = r
        else tables[table].push(r)
      }
      return { error: null }
    },
    update: (patch: Row) => ({
      eq: async (k: string, v: unknown) => {
        tables[table].filter((r) => r[k] === v).forEach((r) => Object.assign(r, patch))
        return { error: null }
      },
    }),
    delete: () => ({
      in: async (k: string, v: unknown[]) => {
        tables[table] = tables[table].filter((r) => !v.includes(r[k]))
        return { error: null }
      },
    }),
  }
  return q
}
vi.mock('../_lib/auth.js', () => ({
  json: (body: unknown, status = 200) => new Response(JSON.stringify(body), { status }),
  requireAppOwner: async () => ({ id: 'u1', email: 'o@example.com', db: { from: query }, isOwner: true }),
  adminDb: () => null,
}))

const script: { content: unknown[]; stop_reason: string }[] = []
const sent: { tools: { name: string }[]; model: string; messages: unknown[] }[] = []
vi.mock('@anthropic-ai/sdk', () => {
  class APIError extends Error {
    status = 500
  }
  class Anthropic {
    static APIError = APIError
    static AuthenticationError = class extends APIError {}
    static RateLimitError = class extends APIError {}
    messages = {
      create: async (req: (typeof sent)[number]) => {
        sent.push(JSON.parse(JSON.stringify(req)))
        return { ...script.shift()!, usage: { input_tokens: 1000, output_tokens: 200 } }
      },
    }
  }
  return { default: Anthropic }
})

import { GET, POST } from '../ai'
import { POST as APPLY } from '../ai-apply'
import { POST as UNDO } from '../ai-undo'

const post = async (message: string, history?: unknown) => {
  const res = await POST(new Request('http://x/api/ai', { method: 'POST', body: JSON.stringify({ message, history, today: '2026-12-06' }) }))
  return { status: res.status, body: await res.json() }
}
const applyOps = async (ops: unknown) => {
  const res = await APPLY(new Request('http://x/api/ai-apply', { method: 'POST', body: JSON.stringify({ ops, today: '2026-12-06' }) }))
  return { status: res.status, body: await res.json() }
}

beforeEach(() => {
  tables.settings = [{ user_id: 'u1', ai_budget_usd: 100, labels: {} }]
  tables.funnel_stages = [{ id: 's5', slug: 'objections', name: 'Objections', purpose: 'Turn doubts into reasons.', position: 5 }]
  tables.funnel_skills = [{ id: 'k1', stage_id: 's5', slug: 'price', name: 'Price', description: '', level: 0, level_updated_at: null, sort: 0 }]
  tables.funnel_lines = [{ id: 'l1', skill_id: 'k1', text: 'That’s fair.', sort: 0 }]
  tables.funnel_notes = []
  tables.coach_memory = [{ id: 'm1', text: 'Sells lawn mowing at $25 a yard.', created_at: '2026-12-01T00:00:00.000Z' }]
  tables.ai_usage = []
  tables.ai_changes = []
  tables.holdings = [{ id: 'h1', ticker: 'AAA' }]
  tables.income = [{ id: 'i1', amount: 5 }]
  script.length = 0
  sent.length = 0
  process.env.ANTHROPIC_API_KEY = 'test'
})

const LOG = [
  { type: 'tool_use', id: 't1', name: 'add_note', input: { skill: 'objections.price', text: 'Neighbour said $25 was too much and I froze.' } },
  { type: 'tool_use', id: 't2', name: 'update_skill', input: { skill: 'objections.price', level: 1 } },
  { type: 'tool_use', id: 't3', name: 'add_line', input: { skill: 'objections.price', text: 'What were you expecting it to be?' } },
]

describe('the coach', () => {
  it('proposes changes without saving, then applies and undoes them', async () => {
    script.push({ stop_reason: 'tool_use', content: LOG }, { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Freezing is normal. Next time ask what they expected.' }] })
    const { status, body } = await post('/log talked to a neighbor, he said $25 was too much and I froze')
    expect(status).toBe(200)
    expect(body.reply).toContain('Next time')
    expect(body.proposal.diffs.map((d: { log: string }) => d.log)).toEqual(['add_note(objections.price)', 'update_skill(objections.price)', 'add_line(objections.price)'])
    expect(body.proposal.diffs[0]).toMatchObject({ target: 'objections.price › notes', added: ['2026-12-06  Neighbour said $25 was too much and I froze.'] })
    // nothing saved yet
    expect(tables.funnel_notes).toHaveLength(0)
    expect(tables.funnel_skills[0].level).toBe(0)
    expect(tables.ai_changes).toHaveLength(0)
    // two model calls: 2000 input and 400 output tokens at $0.10 / $0.50 per million
    expect(tables.ai_usage[0]).toMatchObject({ model: 'claude-haiku-5-5', input_tokens: 2000, output_tokens: 400 })
    expect(Number(tables.ai_usage[0].cost_usd)).toBeCloseTo(0.0004, 10)
    expect(body.usage.spent).toBeCloseTo(0.0004, 10)

    const applied = await applyOps(body.proposal.ops)
    expect(applied.status).toBe(200)
    expect(applied.body.applied).toEqual(['add_note(objections.price)', 'update_skill(objections.price)', 'add_line(objections.price)'])
    expect(tables.funnel_notes).toHaveLength(1)
    expect(tables.funnel_notes[0]).toMatchObject({ skill_id: 'k1', noted_on: '2026-12-06', user_id: 'u1' })
    expect(tables.funnel_skills[0].level).toBe(1)
    expect(tables.funnel_lines.map((l) => l.text)).toEqual(['That’s fair.', 'What were you expecting it to be?'])
    expect(sent).toHaveLength(2) // applying calls no model

    const undo = await UNDO(new Request('http://x/api/ai-undo', { method: 'POST' }))
    expect((await undo.json()).undone).toContain('add_note(objections.price)')
    expect(tables.funnel_notes).toHaveLength(0)
    expect(tables.funnel_skills[0].level).toBe(0)
    expect(tables.funnel_lines).toHaveLength(1)
    expect((await UNDO(new Request('http://x', { method: 'POST' }))).status).toBe(404)
  })

  it('sends the whole funnel and the recent chat, and nothing else', async () => {
    script.push({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Too much? Compared to what?' }] })
    const { body } = await post('ok go', [{ role: 'assistant', text: 'stray' }, { role: 'user', text: '/roleplay price' }, { role: 'assistant', text: 'Twenty-five? For that?' }])
    expect(body.proposal).toBeNull()
    expect(sent[0].tools.map((t) => t.name)).toEqual(['add_skill', 'update_skill', 'move_skill', 'delete_skill', 'add_line', 'edit_line', 'remove_line', 'add_note', 'remember', 'forget', 'set_label'])
    const msgs = sent[0].messages as { role: string; content: string }[]
    expect(msgs.map((m) => m.role)).toEqual(['user', 'assistant', 'user'])
    expect(msgs[2].content).toContain('objections.price — "Price", level 0 (Not started)')
    expect(msgs[2].content).toContain('line 1: That’s fair.')
    expect(msgs[2].content).toContain('Message from the owner: ok go')
    expect(msgs[2].content).toContain('What you remember about the owner:\n1. Sells lawn mowing at $25 a yard.')
    expect(JSON.stringify(sent[0])).not.toMatch(/AAA|holdings.*h1|sb_|ANTHROPIC_API_KEY=/)
  })

  it('cannot touch holdings or income even if the model or the browser tries', async () => {
    script.push(
      { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't1', name: 'delete_holding', input: { id: 'h1' } }] },
      { stop_reason: 'end_turn', content: [{ type: 'text', text: 'I can not change holdings.' }] },
    )
    const { body } = await post('delete my AAA holding')
    expect(body.proposal).toBeNull()
    expect(JSON.stringify(sent[1].messages)).toContain('Unknown tool delete_holding')
    const forged = await applyOps([{ name: 'delete_holding', input: { id: 'h1' } }])
    expect(forged.status).toBe(409)
    expect(tables.holdings).toHaveLength(1)
    expect(tables.income).toHaveLength(1)
    expect(tables.ai_changes).toHaveLength(0)
  })

  it('refuses a proposal that no longer fits, changing nothing', async () => {
    const r = await applyOps([{ name: 'add_note', input: { skill: 'objections.price', text: 'ok' } }, { name: 'remove_line', input: { skill: 'objections.price', line: 4 } }])
    expect(r.status).toBe(409)
    expect(r.body.error).toContain('nothing was changed')
    expect(tables.funnel_notes).toHaveLength(0)
  })

  it('remembers and forgets only after Apply, and undo puts memory back', async () => {
    script.push(
      { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't1', name: 'forget', input: { item: 1 } }, { type: 'tool_use', id: 't2', name: 'remember', input: { text: 'Sells lawn mowing at $30 a yard.' } }] },
      { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Updated your price.' }] },
    )
    const { body } = await post('I charge $30 now')
    expect(body.proposal.diffs).toEqual([
      { tool: 'forget', target: 'memory › 1', log: 'forget(1)', removed: ['Sells lawn mowing at $25 a yard.'], added: [] },
      { tool: 'remember', target: 'memory › 1', log: 'remember()', removed: [], added: ['Sells lawn mowing at $30 a yard.'] },
    ])
    expect(tables.coach_memory.map((m) => m.text)).toEqual(['Sells lawn mowing at $25 a yard.'])
    expect((await applyOps(body.proposal.ops)).status).toBe(200)
    expect(tables.coach_memory).toMatchObject([{ text: 'Sells lawn mowing at $30 a yard.', user_id: 'u1' }])
    await UNDO(new Request('http://x/api/ai-undo', { method: 'POST' }))
    expect(tables.coach_memory.map((m) => m.text)).toEqual(['Sells lawn mowing at $25 a yard.'])
  })

  it('works without the memory table, and says memory is off', async () => {
    delete tables.coach_memory
    script.push({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Ok.' }] })
    const { status } = await post('hi')
    expect(status).toBe(200)
    expect(JSON.stringify(sent[0].messages)).toContain('memory is not switched on yet')
    expect((await applyOps([{ name: 'add_note', input: { skill: 'objections.price', text: 'ok' } }])).status).toBe(200)
    expect((await applyOps([{ name: 'remember', input: { text: 'x' } }])).status).toBe(409)
  })

  it('stops with a clear message once the budget is used up', async () => {
    tables.settings[0].ai_budget_usd = 0.01
    tables.ai_usage.push({ cost_usd: 0.01, input_tokens: 1, output_tokens: 1 })
    const { status, body } = await post('/drill')
    expect(status).toBe(402)
    expect(body.error).toContain('budget of $0.01 is used up')
    expect(sent).toHaveLength(0)
  })

  it('reports spend against the budget', async () => {
    tables.ai_usage.push({ cost_usd: '1.25', input_tokens: 10, output_tokens: 5 })
    const body = await (await GET(new Request('http://x/api/ai'))).json()
    expect(body).toMatchObject({ budget: 100, spent: 1.25, remaining: 98.75, requests: 1, model: 'claude-haiku-5-5', configured: true })
  })

  it('says so when no key is set', async () => {
    delete process.env.ANTHROPIC_API_KEY
    expect((await post('hi')).status).toBe(503)
  })
})
