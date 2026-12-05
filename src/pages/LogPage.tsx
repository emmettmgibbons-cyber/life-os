import { AnimatePresence } from 'framer-motion'
import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button, GlassCard, PageHeader } from '../components'
import { useActions } from '../lib/actions'
import { useStore, VERSION_PREFIX, type LogEntry } from '../lib/store'
import { dayKey } from '../lib/time'
import { CommitRow, EmptyState } from './shared'

const CHIPS: [string, number][] = [
  ['deep-work', 90],
  ['workout', 45],
  ['sales', 60],
  ['reading', 30],
  ['outreach', 30],
]

const field =
  'h-11 w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 font-mono text-sm text-text placeholder:text-muted/60 transition-colors focus:border-accent/40 focus:bg-white/[0.05] focus:outline-none'

export function LogPage() {
  const s = useStore()
  const actions = useActions()
  const [kind, setKind] = useState('')
  const [minutes, setMinutes] = useState('')
  const [note, setNote] = useState('')

  const valid = /^[a-z][\w -]*$/i.test(kind.trim()) && Number(minutes) > 0

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!valid) return
    actions.log(kind.trim(), Number(minutes), note)
    setNote('')
  }

  const groups = useMemo(() => {
    const m = new Map<string, LogEntry[]>()
    for (const l of s.logs) {
      const k = dayKey(l.ts)
      m.set(k, [...(m.get(k) ?? []), l])
    }
    return [...m.entries()]
  }, [s.logs])

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <PageHeader eyebrow="LOG" title="Commit log." sub="Every rep, every call, every hour. Minutes in, XP out." />

      <section className="grid gap-3 sm:gap-4 lg:grid-cols-5">
        <GlassCard title="new.commit" meta={`next ${VERSION_PREFIX}${s.build + 1}`} className="lg:col-span-2 lg:self-start" padding="lg" tilt={2}>
          <form onSubmit={submit} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="label">// WHAT</span>
              <input className={field} value={kind} onChange={(e) => setKind(e.target.value)} placeholder="workout" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="label">// MINUTES</span>
              <input className={field} value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder="45" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="label">// NOTE (OPTIONAL)</span>
              <input className={field} value={note} onChange={(e) => setNote(e.target.value)} placeholder="legs, felt strong" />
            </label>
            <Button type="submit" variant="primary" size="lg" icon={<Plus />} disabled={!valid} className="mt-2">
              Ship it {valid && <span className="font-mono text-sm opacity-70">+{Number(minutes)}xp</span>}
            </Button>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {CHIPS.map(([k, m]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setKind(k)
                    setMinutes(String(m))
                  }}
                  className="rounded-lg border border-white/[0.07] px-2 py-1 font-mono text-[11px] text-muted transition-colors hover:border-white/15 hover:text-text"
                >
                  {k} {m}
                </button>
              ))}
            </div>
          </form>
        </GlassCard>

        <GlassCard title="git log" meta={`${s.logs.length} commits · ${s.totalXp}xp`} className="lg:col-span-3" padding="sm" static>
          {groups.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="flex flex-col gap-4">
              {groups.map(([day, entries]) => (
                <div key={day}>
                  <p className="label flex justify-between px-2 pb-1 pt-1">
                    <span>
                      {new Date(entries[0].ts).toLocaleDateString('en-US', { weekday: 'short', day: '2-digit', month: 'short' })}
                    </span>
                    <span>
                      {entries.length} · <span className="text-accent">+{entries.reduce((a, e) => a + e.xp, 0)}xp</span>
                    </span>
                  </p>
                  <ul className="flex flex-col">
                    <AnimatePresence initial={false}>
                      {entries.map((e) => (
                        <CommitRow key={e.id} entry={e} onRevert={() => actions.revert(e.id)} />
                      ))}
                    </AnimatePresence>
                  </ul>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </section>
    </div>
  )
}
