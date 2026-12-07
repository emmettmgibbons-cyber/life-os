import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAuth } from './auth'
import { mergeLegacy, readLocalLegacy } from './migrate'
import { supabase } from './supabase'
import type { Holding, Income, Settings, SkillNode } from './types'

type Snapshot = { holdings: Holding[]; income: Income[]; skills: SkillNode[]; settings: Settings }
type HoldingInput = Omit<Holding, 'id'>
type IncomeInput = Omit<Income, 'id'>

type Data = Snapshot & {
  /** first load finished (from the server, or from the last saved copy when offline) */
  ready: boolean
  /** true when showing the last saved copy because the server could not be reached */
  stale: boolean
  error: string | null
  refresh: () => Promise<void>
  addHolding: (h: HoldingInput) => Promise<void>
  updateHolding: (id: string, h: HoldingInput) => Promise<void>
  deleteHolding: (id: string) => Promise<void>
  addIncome: (i: IncomeInput) => Promise<void>
  updateIncome: (id: string, i: IncomeInput) => Promise<void>
  deleteIncome: (id: string) => Promise<void>
  saveSettings: (patch: Partial<Pick<Settings, 'display_name' | 'ai_budget_usd' | 'savings_goal'>>) => Promise<void>
}

const EMPTY: Snapshot = { holdings: [], income: [], skills: [], settings: { display_name: '', ai_budget_usd: 100, labels: {}, legacy: null } }
const CACHE = 'life-os:cache:v2'
const Ctx = createContext<Data | null>(null)

/** The one starter branch. Everything else is added by the owner. */
const STARTER: { name: string; description: string; children: { name: string; description: string }[] } = {
  name: 'In-Person Sales',
  description: 'Selling face to face, from first hello to signed deal.',
  children: [
    { name: 'Opening', description: 'Start a conversation with a stranger and earn the next minute.' },
    { name: 'Building rapport', description: 'Find common ground and make the other person feel heard.' },
    { name: 'Handling objections', description: 'Stay calm, find the real concern, and answer it.' },
    { name: 'Closing', description: 'Ask for the decision clearly and at the right moment.' },
  ],
}

const num = (v: unknown) => Number(v)
const toHolding = (r: Record<string, unknown>): Holding => ({ id: r.id as string, ticker: r.ticker as string, shares: num(r.shares), buy_date: r.buy_date as string, buy_price: num(r.buy_price) })
const toIncome = (r: Record<string, unknown>): Income => ({ id: r.id as string, amount: num(r.amount), date: r.date as string, kind: r.kind as Income['kind'], note: (r.note as string) ?? '' })
const toSettings = (r: Record<string, unknown>): Settings => ({
  display_name: (r.display_name as string) ?? '',
  ai_budget_usd: num(r.ai_budget_usd),
  labels: (r.labels as Settings['labels']) ?? {},
  savings_goal: 'savings_goal' in r ? (r.savings_goal === null ? null : num(r.savings_goal)) : undefined,
  legacy: (r.legacy as Settings['legacy']) ?? null,
})

function fail(error: { message: string } | null): asserts error is null {
  if (error) throw new Error(error.message)
}

export function DataProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const uid = session?.user.id
  const [snap, setSnap] = useState<Snapshot>(EMPTY)
  const [ready, setReady] = useState(false)
  const [stale, setStale] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const loading = useRef<Promise<void> | null>(null)

  /** First sign-in: create the settings row, the starter skill branch, and carry over old data. */
  const bootstrap = useCallback(async (existing: Record<string, unknown> | null): Promise<Record<string, unknown>> => {
    const local = readLocalLegacy()
    if (!existing) {
      const legacy = local ? mergeLegacy(null, local.data) : null
      const { data, error: e } = await supabase.from('settings').insert({ display_name: local?.name ?? '', legacy }).select().single()
      fail(e)
      const root = await supabase.from('skill_nodes').insert({ name: STARTER.name, description: STARTER.description, status: 'in_progress', sort: 0 }).select('id').single()
      fail(root.error)
      const kids = await supabase.from('skill_nodes').insert(STARTER.children.map((c, i) => ({ ...c, parent_id: root.data.id, sort: i })))
      fail(kids.error)
      return data
    }
    if (local) {
      const merged = mergeLegacy((existing.legacy as Settings['legacy']) ?? null, local.data)
      if (merged) {
        const { data, error: e } = await supabase.from('settings').update({ legacy: merged }).eq('user_id', existing.user_id).select().single()
        fail(e)
        return data
      }
    }
    return existing
  }, [])

  const load = useCallback(async () => {
    if (!uid) return
    if (loading.current) return loading.current
    loading.current = (async () => {
      try {
        const [s, h, i, k] = await Promise.all([
          supabase.from('settings').select('*').maybeSingle(),
          supabase.from('holdings').select('*').order('buy_date', { ascending: true }),
          supabase.from('income').select('*').order('date', { ascending: false }),
          supabase.from('skill_nodes').select('*').order('sort', { ascending: true }),
        ])
        fail(s.error)
        fail(h.error)
        fail(i.error)
        fail(k.error)
        const settingsRow = await bootstrap(s.data)
        // a brand-new account has just been given its starter branch: read it back
        const skills = s.data ? k.data! : (await supabase.from('skill_nodes').select('*').order('sort', { ascending: true })).data ?? []
        const next: Snapshot = { settings: toSettings(settingsRow), holdings: h.data!.map(toHolding), income: i.data!.map(toIncome), skills: skills as SkillNode[] }
        setSnap(next)
        setStale(false)
        setError(null)
        try {
          localStorage.setItem(CACHE, JSON.stringify({ uid, ...next, settings: { ...next.settings, legacy: null } }))
        } catch {
          /* storage full or blocked: the live copy is still on screen */
        }
      } catch (e) {
        // fall back to the last copy saved in this browser so the app never opens empty
        try {
          const cached = JSON.parse(localStorage.getItem(CACHE) ?? 'null')
          if (cached?.uid === uid) {
            setSnap({ holdings: cached.holdings, income: cached.income, skills: cached.skills, settings: cached.settings })
            setStale(true)
          }
        } catch {
          /* no saved copy */
        }
        setError(e instanceof Error ? e.message : 'Could not load your data')
      } finally {
        setReady(true)
        loading.current = null
      }
    })()
    return loading.current
  }, [uid, bootstrap])

  useEffect(() => {
    if (!uid) {
      setSnap(EMPTY)
      setReady(false)
      return
    }
    load()
    // pick up changes made on another device when this tab comes back
    const onVisible = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [uid, load])

  const value = useMemo<Data>(() => {
    const run = async (q: PromiseLike<{ error: { message: string } | null }>) => {
      const { error: e } = await q
      fail(e)
      await load()
    }
    return {
      ...snap,
      ready,
      stale,
      error,
      refresh: load,
      addHolding: (h) => run(supabase.from('holdings').insert(h)),
      updateHolding: (id, h) => run(supabase.from('holdings').update(h).eq('id', id)),
      deleteHolding: (id) => run(supabase.from('holdings').delete().eq('id', id)),
      addIncome: (i) => run(supabase.from('income').insert(i)),
      updateIncome: (id, i) => run(supabase.from('income').update(i).eq('id', id)),
      deleteIncome: (id) => run(supabase.from('income').delete().eq('id', id)),
      saveSettings: (patch) => run(supabase.from('settings').update({ ...patch, updated_at: new Date().toISOString() }).eq('user_id', uid!)),
    }
  }, [snap, ready, stale, error, load, uid])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useData() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useData outside DataProvider')
  return v
}
