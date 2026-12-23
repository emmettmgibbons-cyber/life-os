import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAuth } from './auth'
import { today } from './format'
import { assemble, carryOver, freeSlug, LIMITS, SEED, skillsIn, type Framework, type Funnel, type Skill } from './funnel'
import { supabase } from './supabase'
import type { SkillNode } from './types'

export type FunnelStatus = 'loading' | 'ready' | 'missing' | 'error'
const EMPTY: Funnel = { stages: [], skills: [], frameworks: [] }
const CACHE = 'life-os:funnel:v2'

type DbError = { code?: string; message: string } | null
/** The funnel tables have not been created in the database yet. */
const isMissing = (e: DbError) => Boolean(e && (e.code === 'PGRST205' || e.code === '42P01' || /could not find the table|does not exist/i.test(e.message)))
function check(e: DbError): asserts e is null {
  if (e) throw Object.assign(new Error(e.message), { missing: isMissing(e) })
}

async function read(): Promise<{ f: Funnel; hasFrameworks: boolean }> {
  const [st, sk, li, no, fw] = await Promise.all([
    supabase.from('funnel_stages').select('*').order('position', { ascending: true }),
    supabase.from('funnel_skills').select('*').order('sort', { ascending: true }),
    supabase.from('funnel_lines').select('*').order('sort', { ascending: true }),
    supabase.from('funnel_notes').select('*').order('created_at', { ascending: false }),
    supabase.from('frameworks').select('*').order('created_at', { ascending: true }),
  ])
  check(st.error)
  check(sk.error)
  check(li.error)
  check(no.error)
  // the frameworks table arrived later: without it, everything else still works
  if (!isMissing(fw.error)) check(fw.error)
  return { f: assemble(st.data!, sk.data!, li.data!, no.data!, fw.data ?? []), hasFrameworks: !fw.error }
}

/**
 * First visit: create the seven stages and their starter skills, and carry over
 * anything edited or added in the old skill tree. The old table is left alone.
 */
async function seed(): Promise<void> {
  const up = await supabase.from('funnel_stages').upsert(SEED.map((s, i) => ({ slug: s.slug, name: s.name, purpose: s.purpose, position: i + 1 })), { onConflict: 'user_id,slug', ignoreDuplicates: true })
  check(up.error)
  const stages = await supabase.from('funnel_stages').select('id,slug')
  check(stages.error)
  const idOf = new Map((stages.data as { id: string; slug: string }[]).map((s) => [s.slug, s.id]))
  const old = await supabase.from('skill_nodes').select('id,parent_id,name,description,status,sort')
  const carried = old.error ? [] : carryOver((old.data ?? []) as SkillNode[])

  const now = new Date().toISOString()
  const draft: Funnel = { stages: [], skills: [], frameworks: [] }
  const skills: Record<string, unknown>[] = []
  const lines: Record<string, unknown>[] = []
  const add = (stage: string, slug: string, name: string, description: string, level: number, says: string[]) => {
    const stage_id = idOf.get(stage)
    if (!stage_id) return
    const id = crypto.randomUUID()
    const sort = skills.filter((s) => s.stage_id === stage_id).length
    skills.push({ id, stage_id, slug, name, description, level, level_updated_at: level ? now : null, sort })
    draft.skills.push({ id, stage_id, slug, name, description, level, level_updated_at: null, sort, framework_id: null, lines: [], notes: [] })
    says.forEach((text, i) => lines.push({ skill_id: id, text, sort: i }))
  }
  for (const s of SEED) for (const k of s.skills) add(s.slug, k.slug, k.name, k.description, 0, k.lines)
  for (const c of carried) add(c.stage, freeSlug(draft, idOf.get(c.stage) ?? '', c.name), c.name.slice(0, LIMITS.name), c.description, c.level, [])
  check((await supabase.from('funnel_skills').insert(skills)).error)
  check((await supabase.from('funnel_lines').insert(lines)).error)
}

let seeding: Promise<void> | null = null

/** The notes, kept in step with the database. Edits show at once and save in the background. */
function useStore(uid: string | undefined) {
  const [funnel, setFunnel] = useState<Funnel>(EMPTY)
  const [hasFrameworks, setHasFrameworks] = useState(true)
  const [status, setStatus] = useState<FunnelStatus>('loading')
  const [pending, setPending] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const ref = useRef(funnel)
  ref.current = funnel

  const reload = useCallback(async () => {
    if (!uid) return
    try {
      let { f, hasFrameworks: has } = await read()
      // Seed once. The marker stops a funnel emptied on purpose from being refilled.
      const marker = `life-os:funnel:seeded:${uid}`
      if (!f.stages.length || (!f.skills.length && !localStorage.getItem(marker))) {
        seeding ??= seed().finally(() => (seeding = null))
        await seeding
        ;({ f, hasFrameworks: has } = await read())
      }
      try {
        localStorage.setItem(marker, '1')
      } catch {
        /* private mode */
      }
      setFunnel(f)
      setHasFrameworks(has)
      setStatus('ready')
      setError(null)
      try {
        localStorage.setItem(CACHE, JSON.stringify({ uid, f }))
      } catch {
        /* the live copy is still on screen */
      }
    } catch (e) {
      if ((e as { missing?: boolean }).missing) return setStatus('missing')
      // offline: show the last copy saved in this browser
      try {
        const c = JSON.parse(localStorage.getItem(CACHE) ?? 'null')
        if (c?.uid === uid && c.f?.stages?.length) {
          setFunnel(c.f)
          setStatus('ready')
          setError('Showing the last saved copy. Changes may not save.')
          return
        }
      } catch {
        /* no saved copy */
      }
      setError(e instanceof Error ? e.message : 'Could not load your notes.')
      setStatus('error')
    }
  }, [uid])

  const pendingRef = useRef(0)
  pendingRef.current = pending
  useEffect(() => {
    reload()
    // pick up notes added on another device when this tab comes back
    const onVisible = () => document.visibilityState === 'visible' && !pendingRef.current && reload()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [reload])

  const actions = useMemo(() => {
    /** Show the change now and save it. Resolves false, after going back to the server's copy, if saving fails. */
    const run = async (next: (f: Funnel) => Funnel, save: () => PromiseLike<{ error: DbError }> | Promise<{ error: DbError }[]>): Promise<boolean> => {
      setFunnel(next)
      setPending((n) => n + 1)
      try {
        const r = await save()
        for (const x of Array.isArray(r) ? r : [r]) check(x.error)
        setError(null)
        return true
      } catch (e) {
        // reload first: a successful one clears the message
        await reload()
        setError(`That change was not saved${e instanceof Error ? ` (${e.message})` : ''}. Try again.`)
        return false
      } finally {
        setPending((n) => n - 1)
      }
    }
    const patchSkill = (id: string, fn: (s: Skill) => Skill) => (f: Funnel) => ({ ...f, skills: f.skills.map((s) => (s.id === id ? fn(s) : s)) })
    const clean = (v: string, max: number) => v.replace(/\s+/g, ' ').trim().slice(0, max)

    return {
      addSkill(stageId: string, rawName: string, frameworkId: string | null = null, firstLine = ''): { id: string; saved: Promise<boolean> } | null {
        const name = clean(rawName, LIMITS.name)
        if (!name) return null
        const f = ref.current
        const row = { id: crypto.randomUUID(), stage_id: stageId, slug: freeSlug(f, stageId, name), name, description: '', level: 0, level_updated_at: null, sort: skillsIn(f, stageId).reduce((m, s) => Math.max(m, s.sort + 1), 0) }
        const says = clean(firstLine, LIMITS.line) ? { id: crypto.randomUUID(), text: clean(firstLine, LIMITS.line), sort: 0 } : null
        const saved = run((cur) => ({ ...cur, skills: [...cur.skills, { ...row, framework_id: frameworkId, lines: says ? [says] : [], notes: [] }] }), async () => {
          const r = await supabase.from('funnel_skills').insert([frameworkId ? { ...row, framework_id: frameworkId } : row] as Record<string, unknown>[])
          // the line points at the topic, so the topic has to be saved first
          return r.error || !says ? r : supabase.from('funnel_lines').insert({ ...says, skill_id: row.id })
        })
        return { id: row.id, saved }
      },
      updateSkill(id: string, patch: Partial<Pick<Skill, 'name' | 'description' | 'level' | 'stage_id' | 'framework_id'>>) {
        const f = ref.current
        const cur = f.skills.find((s) => s.id === id)
        if (!cur) return
        const row: Record<string, unknown> = {}
        if (patch.name !== undefined && clean(patch.name, LIMITS.name) && clean(patch.name, LIMITS.name) !== cur.name) row.name = clean(patch.name, LIMITS.name)
        if (patch.description !== undefined && clean(patch.description, LIMITS.description) !== cur.description) row.description = clean(patch.description, LIMITS.description)
        if (patch.level !== undefined && patch.level !== cur.level) {
          row.level = Math.min(5, Math.max(0, Math.round(patch.level)))
          row.level_updated_at = new Date().toISOString()
        }
        if (patch.stage_id !== undefined && patch.stage_id !== cur.stage_id) {
          row.stage_id = patch.stage_id
          row.slug = freeSlug(f, patch.stage_id, cur.slug, id)
          row.sort = skillsIn(f, patch.stage_id).reduce((m, s) => Math.max(m, s.sort + 1), 0)
        }
        if (patch.framework_id !== undefined && patch.framework_id !== cur.framework_id) row.framework_id = patch.framework_id
        if (!Object.keys(row).length) return
        run(patchSkill(id, (s) => ({ ...s, ...(row as Partial<Skill>) })), () => supabase.from('funnel_skills').update(row).eq('id', id))
      },
      deleteSkill(id: string) {
        run((cur) => ({ ...cur, skills: cur.skills.filter((s) => s.id !== id) }), () => supabase.from('funnel_skills').delete().eq('id', id))
      },
      addLine(skillId: string, raw: string) {
        const text = clean(raw, LIMITS.line)
        const skill = ref.current.skills.find((s) => s.id === skillId)
        if (!text || !skill) return
        const row = { id: crypto.randomUUID(), skill_id: skillId, text, sort: skill.lines.reduce((m, l) => Math.max(m, l.sort + 1), 0) }
        run(patchSkill(skillId, (s) => ({ ...s, lines: [...s.lines, row] })), () => supabase.from('funnel_lines').insert(row))
      },
      updateLine(skillId: string, id: string, raw: string) {
        const text = clean(raw, LIMITS.line)
        if (!text) return
        run(patchSkill(skillId, (s) => ({ ...s, lines: s.lines.map((l) => (l.id === id ? { ...l, text } : l)) })), () => supabase.from('funnel_lines').update({ text }).eq('id', id))
      },
      deleteLine(skillId: string, id: string) {
        run(patchSkill(skillId, (s) => ({ ...s, lines: s.lines.filter((l) => l.id !== id) })), () => supabase.from('funnel_lines').delete().eq('id', id))
      },
      /** Swap a line with its neighbour (dir -1 up, 1 down). */
      moveLine(skillId: string, id: string, dir: -1 | 1) {
        const skill = ref.current.skills.find((s) => s.id === skillId)
        if (!skill) return
        const order = skill.lines.map((l) => l.id)
        const i = order.indexOf(id)
        const j = i + dir
        if (i < 0 || j < 0 || j >= order.length) return
        ;[order[i], order[j]] = [order[j], order[i]]
        const sortOf = new Map(order.map((x, k) => [x, k]))
        const changed = skill.lines.filter((l) => l.sort !== sortOf.get(l.id))
        run(
          patchSkill(skillId, (s) => ({ ...s, lines: s.lines.map((l) => ({ ...l, sort: sortOf.get(l.id)! })).sort((a, b) => a.sort - b.sort) })),
          () => Promise.all(changed.map((l) => supabase.from('funnel_lines').update({ sort: sortOf.get(l.id)! }).eq('id', l.id))),
        )
      },
      async addNote(skillId: string, raw: string): Promise<boolean> {
        const text = raw.trim().slice(0, LIMITS.note)
        if (!text) return false
        const row = { id: crypto.randomUUID(), skill_id: skillId, text, noted_on: today() }
        return run(patchSkill(skillId, (s) => ({ ...s, notes: [{ ...row, created_at: new Date().toISOString() }, ...s.notes] })), () => supabase.from('funnel_notes').insert(row))
      },
      updateNote(skillId: string, id: string, raw: string) {
        const text = raw.trim().slice(0, LIMITS.note)
        if (!text) return
        run(patchSkill(skillId, (s) => ({ ...s, notes: s.notes.map((n) => (n.id === id ? { ...n, text } : n)) })), () => supabase.from('funnel_notes').update({ text }).eq('id', id))
      },
      addFramework(raw: Omit<Framework, 'id'>): { id: string; saved: Promise<boolean> } | null {
        const name = clean(raw.name, LIMITS.name)
        if (!name) return null
        const row: Framework = { id: crypto.randomUUID(), name, description: clean(raw.description, LIMITS.description), steps: raw.steps.slice(0, LIMITS.steps) }
        const saved = run((cur) => ({ ...cur, frameworks: [...cur.frameworks, row] }), () => supabase.from('frameworks').insert(row))
        return { id: row.id, saved }
      },
      updateFramework(id: string, patch: Partial<Omit<Framework, 'id'>>) {
        const cur = ref.current.frameworks.find((x) => x.id === id)
        if (!cur) return
        const row: Partial<Framework> = {}
        if (patch.name !== undefined && clean(patch.name, LIMITS.name) && clean(patch.name, LIMITS.name) !== cur.name) row.name = clean(patch.name, LIMITS.name)
        if (patch.description !== undefined && clean(patch.description, LIMITS.description) !== cur.description) row.description = clean(patch.description, LIMITS.description)
        if (patch.steps) row.steps = patch.steps.map((s) => clean(s, LIMITS.line)).filter(Boolean).slice(0, LIMITS.steps)
        if (!Object.keys(row).length) return
        run((f) => ({ ...f, frameworks: f.frameworks.map((x) => (x.id === id ? { ...x, ...row } : x)) }), () => supabase.from('frameworks').update(row).eq('id', id))
      },
      /** The database unlinks it from its topics; nothing else about them changes. */
      deleteFramework(id: string) {
        run(
          (f) => ({ ...f, frameworks: f.frameworks.filter((x) => x.id !== id), skills: f.skills.map((s) => (s.framework_id === id ? { ...s, framework_id: null } : s)) }),
          () => supabase.from('frameworks').delete().eq('id', id),
        )
      },
      deleteNote(skillId: string, id: string) {
        run(patchSkill(skillId, (s) => ({ ...s, notes: s.notes.filter((n) => n.id !== id) })), () => supabase.from('funnel_notes').delete().eq('id', id))
      },
    }
  }, [reload])

  return { funnel, hasFrameworks, status, saving: pending > 0, error, reload, ...actions }
}

export type Notes = ReturnType<typeof useStore>
const Ctx = createContext<Notes | null>(null)

export function NotesProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  return <Ctx.Provider value={useStore(session?.user.id)}>{children}</Ctx.Provider>
}

export function useNotes() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useNotes outside NotesProvider')
  return v
}
