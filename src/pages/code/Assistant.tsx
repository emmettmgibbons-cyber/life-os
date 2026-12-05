import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowUp, Check, Undo2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { api } from '../../lib/api'
import { cn } from '../../lib/cn'
import { useData } from '../../lib/data'
import { money } from '../../lib/format'
import { Skeleton } from '../../ui'

type Usage = {
  model: string
  configured: boolean
  budget: number
  spent: number
  remaining: number
  requests: number
  inputTokens: number
  outputTokens: number
  lastChange: { id: string; summary: string; created_at: string } | null
}
type Reply = { reply: string; changes: string[]; changeId: string | null; cost: number; usage: Usage | null }
type Msg = { id: number; role: 'user' | 'assistant' | 'note'; text: string; changes?: string[]; changeId?: string | null; cost?: number; undone?: boolean }

/** Small amounts need more than two decimals to be honest about real spend. */
const spend = (v: number) => (v > 0 && v < 1 ? `$${v.toFixed(4)}` : money(v))
const tokens = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n))

/** Billing-console style card: remaining balance, spend against budget, thin bar. */
function Credits({ usage, failed }: { usage: Usage | null; failed: boolean }) {
  const pct = usage && usage.budget > 0 ? Math.min(100, (usage.spent / usage.budget) * 100) : usage ? 100 : 0
  return (
    <section aria-label="AI credits" className="glass mx-4 mt-4 !rounded-[16px] p-4">
      <div className="flex items-baseline justify-between">
        <h2 className="label">Credit balance</h2>
        {usage && <span className="num text-[11px] text-muted">{usage.model}</span>}
      </div>
      {!usage ? (
        failed ? (
          <p className="mt-3 text-[12px] text-muted">Usage could not be loaded.</p>
        ) : (
          <div className="mt-3 flex flex-col gap-2.5">
            <Skeleton className="h-7 w-28" />
            <Skeleton className="h-1" />
          </div>
        )
      ) : (
        <>
          <p className="num mt-2 text-[26px] leading-none text-text">{money(usage.remaining)}</p>
          <div className="mt-3.5 h-[3px] overflow-hidden rounded-full bg-white/[0.08]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} aria-label="Budget used">
            <motion.div className="h-full rounded-full bg-accent" initial={false} animate={{ width: `${pct > 0 ? Math.max(pct, 0.8) : 0}%` }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} />
          </div>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-[11px]">
            {[
              ['Spent', spend(usage.spent)],
              ['Budget', money(usage.budget)],
              ['Requests', `${usage.requests} · ${tokens(usage.inputTokens + usage.outputTokens)} tok`],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-muted">{k}</dt>
                <dd className="num mt-0.5 truncate text-text-2">{v}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </section>
  )
}

let nextId = 1

/** Chat that makes small, safe edits: skill tree nodes and display labels only. */
export function Assistant() {
  const { refresh } = useData()
  const reduce = useReducedMotion()
  const [usage, setUsage] = useState<Usage | null>(null)
  const [usageFailed, setUsageFailed] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [undoing, setUndoing] = useState(false)
  const end = useRef<HTMLDivElement>(null)

  const loadUsage = useCallback(() => api<Usage>('ai').then(setUsage, () => setUsageFailed(true)), [])
  useEffect(() => {
    loadUsage()
  }, [loadUsage])
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end', behavior: reduce ? 'auto' : 'smooth' })
  }, [msgs, busy, reduce])

  const push = (m: Omit<Msg, 'id'>) => setMsgs((list) => [...list, { ...m, id: nextId++ }])
  const out = usage !== null && usage.remaining <= 0
  const blocked = usage && !usage.configured ? 'Add ANTHROPIC_API_KEY on the server to turn the assistant on.' : out ? `The ${money(usage!.budget)} budget is used up. Raise it under Manage data to keep going.` : null

  const send = async (e?: FormEvent) => {
    e?.preventDefault()
    const text = draft.trim()
    if (!text || busy || blocked) return
    const history = msgs.filter((m) => m.role !== 'note').map((m) => ({ role: m.role, text: m.text }))
    setDraft('')
    push({ role: 'user', text })
    setBusy(true)
    try {
      const r = await api<Reply>('ai', { method: 'POST', body: { message: text, history } })
      push({ role: 'assistant', text: r.reply, changes: r.changes, changeId: r.changeId, cost: r.cost })
      if (r.usage) setUsage(r.usage)
      if (r.changes.length) await refresh()
    } catch (err) {
      push({ role: 'note', text: err instanceof Error ? err.message : 'The assistant could not answer.' })
      loadUsage()
    } finally {
      setBusy(false)
    }
  }

  const undo = async () => {
    if (undoing) return
    setUndoing(true)
    try {
      await api('ai-undo', { method: 'POST' })
      const id = usage?.lastChange?.id
      setMsgs((list) => list.map((m) => (m.changeId && m.changeId === id ? { ...m, undone: true } : m)))
      await Promise.all([refresh(), loadUsage()])
    } catch (err) {
      push({ role: 'note', text: err instanceof Error ? err.message : 'Could not undo.' })
    } finally {
      setUndoing(false)
    }
  }

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      send()
    }
  }

  const last = usage?.lastChange

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Credits usage={usage} failed={usageFailed} />

      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4" aria-live="polite">
        {msgs.length === 0 && (
          <div className="px-1 pt-2 text-[12.5px] leading-relaxed text-muted">
            <p className="text-text-2">Assistant</p>
            <p className="mt-1.5">Ask for small changes to the skill tree or to a label. For example: “add a skill for follow-ups under Closing” or “mark Opening as done”.</p>
            <p className="mt-2">It cannot change code, holdings or income.</p>
          </div>
        )}
        <ul className="flex flex-col gap-3">
          <AnimatePresence initial={false}>
            {msgs.map((m) => (
              <motion.li key={m.id} initial={{ opacity: 0, y: reduce ? 0 : 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className={cn('flex flex-col', m.role === 'user' ? 'items-end' : 'items-start')}>
                {m.role === 'user' ? (
                  <p className="max-w-[88%] whitespace-pre-wrap rounded-[14px] rounded-br-[4px] bg-white/[0.07] px-3 py-2 text-[13px] text-text">{m.text}</p>
                ) : m.role === 'note' ? (
                  <p role="alert" className="rounded-[10px] border border-line px-3 py-2 text-[12.5px] text-text-2">
                    {m.text}
                  </p>
                ) : (
                  <div className="max-w-[94%]">
                    {m.changes && m.changes.length > 0 && (
                      <ul className={cn('mb-2 overflow-hidden rounded-[12px] border border-line bg-surface-2', m.undone && 'opacity-50')} aria-label={m.undone ? 'Changes, undone' : 'Changes applied'}>
                        {m.changes.map((c, i) => (
                          <motion.li key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduce ? 0 : i * 0.12 }} className="flex items-start gap-2 border-b border-line px-3 py-2 text-[12.5px] text-text-2 last:border-0">
                            <Check aria-hidden size={13} strokeWidth={1.75} className="mt-[3px] shrink-0 text-accent" />
                            <span className={cn(m.undone && 'line-through')}>{c}</span>
                          </motion.li>
                        ))}
                        <li className="flex items-center justify-between px-3 py-1.5 text-[11px] text-muted">
                          <span>{m.undone ? 'Undone' : 'Saved'}</span>
                          {m.cost !== undefined && <span className="num">{spend(m.cost)}</span>}
                        </li>
                      </ul>
                    )}
                    <p className="whitespace-pre-wrap px-1 text-[13px] leading-relaxed text-text-2">{m.text}</p>
                  </div>
                )}
              </motion.li>
            ))}
          </AnimatePresence>
          {busy && (
            <li className="flex items-center gap-1.5 px-1 py-1" aria-label="Working">
              {[0, 1, 2].map((i) => (
                <span key={i} className="skeleton size-[5px] !rounded-full" style={{ animationDelay: `${i * 0.2}s` }} />
              ))}
            </li>
          )}
        </ul>
        <div ref={end} />
      </div>

      {last && (
        <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-2">
          <p className="min-w-0 truncate text-[11.5px] text-muted" title={last.summary}>
            Last change: {last.summary}
          </p>
          <button type="button" onClick={undo} disabled={undoing || busy} className="flex shrink-0 items-center gap-1.5 rounded-[8px] border border-line px-2.5 py-1 text-[12px] text-text-2 transition-colors hover:border-line-2 hover:text-text disabled:opacity-50">
            <Undo2 aria-hidden size={12} strokeWidth={1.5} />
            {undoing ? 'Undoing' : 'Undo'}
          </button>
        </div>
      )}

      <form onSubmit={send} className="border-t border-line p-3">
        {blocked ? (
          <p role="status" className="rounded-[10px] border border-line px-3 py-2.5 text-[12.5px] text-text-2">
            {blocked}
          </p>
        ) : (
          <div className="flex items-end gap-2 rounded-[14px] border border-line bg-white/[0.03] p-2 transition-colors focus-within:border-line-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={onKey}
              rows={1}
              maxLength={1000}
              placeholder="Ask for a small change"
              aria-label="Message the assistant"
              className="thin-scroll max-h-32 min-h-[28px] flex-1 resize-none bg-transparent px-1.5 py-1 text-[13px] text-text outline-none placeholder:text-muted"
              style={{ fieldSizing: 'content' } as React.CSSProperties}
            />
            <button type="submit" disabled={!draft.trim() || busy} aria-label="Send" className="grid size-7 shrink-0 place-items-center rounded-full bg-text text-bg transition-opacity disabled:opacity-25">
              <ArrowUp size={14} strokeWidth={2} />
            </button>
          </div>
        )}
      </form>
    </div>
  )
}
