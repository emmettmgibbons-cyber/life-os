import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@supabase/supabase-js'

/**
 * The coach. Off until ANTHROPIC_API_KEY and COACH_EMAIL are set on the server,
 * and only for that one account, because every message costs money. The prompt
 * is private: it lives in the account's own data, never in this repository.
 */
type Moment = 'check_answer' | 'review'
type Ask = { moment: Moment; brief: string; text: string }

const text = { type: ['string', 'null'] }
const REVIEW = {
  type: 'object',
  additionalProperties: false,
  required: ['ask', 'headline', 'broke_at', 'they_said', 'you_said', 'say_this', 'keep', 'measure'],
  properties: { ask: text, headline: text, broke_at: text, they_said: text, you_said: text, say_this: text, keep: text, measure: { type: 'string', enum: ['owner', 'interest', 'booking', 'close'] } },
}
const LIMIT = 12_000
const reply = (status: number, body: object) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
// the same names vite.config.ts reads
const pick = (...names: string[]) => names.map((n) => process.env[n]).find(Boolean)
const env = () => ({ key: process.env.ANTHROPIC_API_KEY, email: process.env.COACH_EMAIL?.trim().toLowerCase(), url: pick('VITE_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_URL'), anon: pick('VITE_SUPABASE_PUBLISHABLE_KEY', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_ANON_KEY', 'NEXT_PUBLIC_SUPABASE_ANON_KEY') })
const on = (e: ReturnType<typeof env>) => Boolean(e.key && e.email && e.url && e.anon)

export function GET() {
  return reply(200, { on: on(env()) })
}

export async function POST(request: Request) {
  const e = env()
  if (!on(e)) return reply(503, { off: true })
  const token = request.headers.get('authorization')?.replace(/^Bearer /, '')
  if (!token) return reply(401, {})

  // the sign-in is checked by Supabase, and the prompt is read as that person
  const db = createClient(e.url!, e.anon!, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { authorization: `Bearer ${token}` } } })
  const { data: who } = await db.auth.getUser(token)
  if (!who.user || who.user.email?.toLowerCase() !== e.email) return reply(403, {})

  const ask = (await request.json().catch(() => null)) as Ask | null
  if (!ask || !['check_answer', 'review'].includes(ask.moment) || typeof ask.text !== 'string' || typeof ask.brief !== 'string' || ask.text.length + ask.brief.length > LIMIT) return reply(400, {})
  const { data: row } = await db.from('sales_log').select('data').eq('user_id', who.user.id).eq('type', 'coach').limit(1).maybeSingle()
  const coach = row?.data as { system?: string; moments?: Partial<Record<Moment, string>> } | undefined
  const moment = coach?.moments?.[ask.moment]
  if (!coach?.system || !moment) return reply(503, { off: true })

  try {
    const m = await new Anthropic({ apiKey: e.key, maxRetries: 1, timeout: 45_000 }).beta.messages.create({
      model: 'claude-opus-5-6',
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      thinking: { type: 'adaptive' },
      output_config: { effort: 'low', ...(ask.moment === 'review' && { format: { type: 'json_schema' as const, schema: REVIEW } }) },
      system: coach.system,
      messages: [{ role: 'user', content: `<snapshot>\n${ask.brief}\n</snapshot>\n\n${moment}\n\n<from_the_app>\n${ask.text}\n</from_the_app>` }],
    })
    // a refusal, a cut-off or an answer in the wrong shape is no answer: the app keeps its own check
    if (m.stop_reason !== 'end_turn') return reply(502, {})
    const said = m.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('').trim()
    if (!said) return reply(502, {})
    return reply(200, ask.moment === 'review' ? { review: JSON.parse(said) } : { said })
  } catch (err) {
    console.error('coach', err instanceof Anthropic.APIError ? err.status : 'failed')
    return reply(502, {})
  }
}
