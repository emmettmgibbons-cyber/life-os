import { beforeEach, describe, expect, it, vi } from 'vitest'

type Row = Record<string, unknown>
const tables: Record<string, Row[]> = {}
let seq = 0

// Just enough of the database client for these routes.
function query(table: string) {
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
  requireOwner: async () => ({ id: 'u1', email: 'o@example.com', db: { from: query } }),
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
import { POST as UNDO } from '../ai-undo'

const post = async (message: string) => {
  const res = await POST(new Request('http://x/api/ai', { method: 'POST', body: JSON.stringify({ message }) }))
  return { status: res.status, body: await res.json() }
}

beforeEach(() => {
  tables.settings = [{ user_id: 'u1', ai_budget_usd: 100, labels: {} }]
  tables.skill_nodes = [{ id: 'root', parent_id: null, name: 'In-Person Sales', description: '', status: 'in_progress', sort: 0, user_id: 'u1' }]
  tables.ai_usage = []
  tables.ai_changes = []
  tables.holdings = [{ id: 'h1', ticker: 'AAA' }]
  tables.income = [{ id: 'i1', amount: 5 }]
  script.length = 0
  sent.length = 0
  process.env.ANTHROPIC_API_KEY = 'test'
})

describe('POST /api/ai', () => {
  it('applies tool calls, records real usage and cost, and can be undone', async () => {
    script.push(
      { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't1', name: 'add_skill', input: { name: 'Opening', parent_id: 'root' } }] },
      { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Added Opening.' }] },
    )
    const { status, body } = await post('add an opening skill')
    expect(status).toBe(200)
    expect(body.reply).toBe('Added Opening.')
    expect(body.changes).toEqual(['Add "Opening" under "In-Person Sales"'])
    expect(tables.skill_nodes.map((n) => n.name)).toEqual(['In-Person Sales', 'Opening'])
    // two model calls: 2000 input and 400 output tokens at $0.10 / $0.50 per million
    expect(tables.ai_usage[0]).toMatchObject({ model: 'claude-haiku-5-5', input_tokens: 2000, output_tokens: 400 })
    expect(Number(tables.ai_usage[0].cost_usd)).toBeCloseTo(0.0004, 10)
    expect(body.usage.spent).toBeCloseTo(0.0004, 10)
    expect(sent[0].tools.map((t) => t.name)).toEqual(['add_skill', 'update_skill', 'move_skill', 'delete_skill', 'set_label'])
    expect(JSON.stringify(sent[0])).not.toMatch(/AAA|holdings.*h1|sb_|ANTHROPIC_API_KEY=/)

    const undo = await UNDO(new Request('http://x/api/ai-undo', { method: 'POST' }))
    expect((await undo.json()).undone).toContain('Opening')
    expect(tables.skill_nodes.map((n) => n.name)).toEqual(['In-Person Sales'])
    expect((await UNDO(new Request('http://x', { method: 'POST' }))).status).toBe(404)
  })

  it('cannot touch holdings or income even if the model tries', async () => {
    script.push(
      { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't1', name: 'delete_holding', input: { id: 'h1' } }] },
      { stop_reason: 'end_turn', content: [{ type: 'text', text: 'I can not change holdings.' }] },
    )
    const { body } = await post('delete my AAA holding')
    expect(body.changes).toEqual([])
    expect(tables.holdings).toHaveLength(1)
    expect(tables.income).toHaveLength(1)
    expect(tables.ai_changes).toHaveLength(0)
    expect(JSON.stringify(sent[1].messages)).toContain('Unknown tool delete_holding')
  })

  it('stops with a clear message once the budget is used up', async () => {
    tables.settings[0].ai_budget_usd = 0.01
    tables.ai_usage.push({ cost_usd: 0.01, input_tokens: 1, output_tokens: 1 })
    const { status, body } = await post('add a skill')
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
