import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronDown, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { cn } from '../../lib/cn'
import { supabase } from '../../lib/supabase'

type Fact = { id: string; text: string; created_at: string }
type Status = 'loading' | 'ready' | 'missing' | 'error'
const MAX = 40
const CHARS = 300
const ICON = 'grid size-6 shrink-0 place-items-center rounded-[6px] text-muted transition-colors hover:bg-white/[0.06] hover:text-text'
const missing = (e: { code?: string; message: string }) => e.code === 'PGRST205' || e.code === '42P01' || /could not find the table|does not exist/i.test(e.message)

/**
 * What the coach remembers about the owner. The coach can only propose changes
 * here (remember / forget, applied like any other change); the owner can add,
 * edit and delete facts directly. `version` changes after the coach applies or
 * undoes something, so the list reloads.
 */
export function Memory({ version }: { version: number }) {
  const reduce = useReducedMotion()
  const [facts, setFacts] = useState<Fact[]>([])
  const [status, setStatus] = useState<Status>('loading')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [adding, setAdding] = useState('')
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const r = await supabase.from('coach_memory').select('id,text,created_at').order('created_at', { ascending: true })
    if (r.error) return setStatus(missing(r.error) ? 'missing' : 'error')
    setFacts(r.data as Fact[])
    setStatus('ready')
  }, [])
  useEffect(() => {
    load()
  }, [load, version])

  const run = async (optimistic: Fact[], write: PromiseLike<{ error: unknown }>) => {
    const before = facts
    setFacts(optimistic)
    setError(null)
    if ((await write).error) {
      setFacts(before)
      setError('Could not save. Check your connection and try again.')
    }
  }
  const add = () => {
    const text = adding.replace(/\s+/g, ' ').trim()
    if (!text || facts.length >= MAX) return
    const fact = { id: crypto.randomUUID(), text, created_at: new Date().toISOString() }
    setAdding('')
    run([...facts, fact], supabase.from('coach_memory').insert(fact))
  }
  const save = (f: Fact) => {
    const text = draft.replace(/\s+/g, ' ').trim()
    setEditing(null)
    if (!text || text === f.text) return
    run(
      facts.map((x) => (x.id === f.id ? { ...x, text } : x)),
      supabase.from('coach_memory').update({ text }).eq('id', f.id),
    )
  }
  const remove = (f: Fact) =>
    run(
      facts.filter((x) => x.id !== f.id),
      supabase.from('coach_memory').delete().eq('id', f.id),
    )

  const count = status === 'ready' ? `${facts.length} fact${facts.length === 1 ? '' : 's'}` : status === 'missing' ? 'off' : status === 'error' ? 'offline' : '…'
  const gutter = 'num w-6 shrink-0 select-none pr-2 text-right text-[12px] leading-[20px] text-muted/70'

  return (
    <section aria-label="Coach memory" className="mx-4 mt-3 overflow-hidden rounded-[12px] border border-line bg-surface-2">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex h-9 w-full items-center gap-2 px-3 text-left transition-colors hover:bg-white/[0.025]">
        <span className="text-[12.5px] text-text-2">Memory</span>
        <span className="num ml-auto text-[11px] text-muted">{count}</span>
        <ChevronDown aria-hidden size={13} strokeWidth={1.5} className={cn('text-muted transition-transform', open && 'rotate-180')} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} transition={{ duration: reduce ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
            <div className="border-t border-line py-1.5">
              {status === 'missing' ? (
                <p className="px-3 py-1.5 text-[12px] leading-relaxed text-muted">
                  Memory is off. In Supabase, run <span className="num">supabase/migrations/2026-12-06_coach_memory.sql</span> in the SQL Editor, then reload.
                </p>
              ) : status === 'error' ? (
                <p className="px-3 py-1.5 text-[12px] text-muted">Memory could not be loaded.</p>
              ) : (
                <>
                  <ol className="thin-scroll max-h-[220px] overflow-y-auto">
                    {facts.map((f, i) => (
                      <li key={f.id} className="group flex items-start py-1 pr-2 hover:bg-white/[0.025]">
                        <span aria-hidden className={gutter}>
                          {i + 1}
                        </span>
                        {editing === f.id ? (
                          <input
                            autoFocus
                            value={draft}
                            maxLength={CHARS}
                            aria-label={`Fact ${i + 1}`}
                            onChange={(e) => setDraft(e.target.value)}
                            onBlur={() => save(f)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') e.currentTarget.blur()
                              if (e.key === 'Escape') (e.stopPropagation(), setEditing(null))
                            }}
                            className="min-w-0 flex-1 bg-transparent text-[12.5px] leading-[20px] text-text outline-none"
                          />
                        ) : (
                          <button type="button" title="Edit" onClick={() => (setDraft(f.text), setEditing(f.id))} className="min-w-0 flex-1 text-left text-[12.5px] leading-[20px] text-text-2">
                            {f.text}
                          </button>
                        )}
                        <button type="button" aria-label={`Forget fact ${i + 1}`} onClick={() => remove(f)} className={cn(ICON, 'ml-1 opacity-0 transition-opacity focus:opacity-100 group-hover:opacity-100 max-sm:opacity-100')}>
                          <Trash2 size={12} strokeWidth={1.5} />
                        </button>
                      </li>
                    ))}
                  </ol>
                  {facts.length < MAX && (
                    <div className="flex items-start py-1 pr-3">
                      <span aria-hidden className={gutter}>
                        +
                      </span>
                      <input
                        value={adding}
                        maxLength={CHARS}
                        onChange={(e) => setAdding(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && add()}
                        placeholder={facts.length ? 'Add a fact, then Enter' : 'What should your coach know? Enter to save'}
                        aria-label="Add a fact"
                        className="min-w-0 flex-1 bg-transparent text-[12.5px] leading-[20px] text-text outline-none placeholder:text-muted"
                      />
                    </div>
                  )}
                  {error && (
                    <p role="alert" className="px-3 pb-1 text-[11.5px] text-neg">
                      {error}
                    </p>
                  )}
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
