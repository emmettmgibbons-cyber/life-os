import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowUp, Undo2 } from 'lucide-react'
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { api } from '../../lib/api'
import { cn } from '../../lib/cn'
import { useData } from '../../lib/data'
import { money, today } from '../../lib/format'
import { pathOf, type Funnel } from '../../lib/funnel'
import { Skeleton } from '../../ui'
import { Memory } from './Memory'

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
type Diff = { tool: string; target: string; log: string; removed: string[]; added: string[] }
type Proposal = { ops: { name: string; input: unknown }[]; diffs: Diff[]; state: 'pending' | 'applying' | 'applied' | 'cancelled' | 'undone'; changeId?: string }
type Reply = { reply: string; proposal: Pick<Proposal, 'ops' | 'diffs'> | null; cost: number; inputTokens: number; outputTokens: number; usage: Usage | null }
type Msg = { id: number; role: 'user' | 'coach' | 'note'; text: string; proposal?: Proposal; cost?: number }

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

export const COMMANDS = [
  { name: '/log', hint: 'Log a real conversation', needsText: true },
  { name: '/debrief', hint: 'Two wins, one fix, one line', needsText: true },
  { name: '/roleplay', hint: 'Practise against a customer', needsText: true },
  { name: '/drill', hint: 'A 10-minute drill', needsText: false },
  { name: '/weakest', hint: 'Where to focus', needsText: false },
  { name: '/clear', hint: 'Wipe this chat', needsText: false },
] as const

const EXAMPLES = [
  { cmd: '/log', rest: 'a conversation', send: false },
  { cmd: '/roleplay', rest: 'a price objection', send: true },
  { cmd: '/drill', rest: '', send: true },
  { cmd: '/weakest', rest: '', send: true },
]

const STATE_MARK: Record<Proposal['state'], string> = { pending: '', applying: '… applying', applied: '✓ applied', cancelled: '✕ cancelled', undone: '↩ undone' }
const KEEP = 80
const storeKey = (uid: string) => `life-os:coach:v1:${uid}`

function loadChat(uid: string | undefined): Msg[] {
  if (!uid) return []
  try {
    const list = JSON.parse(localStorage.getItem(storeKey(uid)) ?? '[]') as Msg[]
    return Array.isArray(list) ? list.map((m) => (m.proposal?.state === 'applying' ? { ...m, proposal: { ...m.proposal, state: 'pending' as const } } : m)) : []
  } catch {
    return []
  }
}

/** A proposed change as a small diff: target path, removed lines in red, added lines in green. */
function DiffBlock({ diffs }: { diffs: Diff[] }) {
  return (
    <>
      {diffs.map((d, i) => (
        <div key={i} className="border-b border-line px-3 py-2">
          <p className="num truncate text-[11px] text-muted">{d.target}</p>
          <pre className="num mt-1 whitespace-pre-wrap break-words text-[12px] leading-[18px]" style={{ letterSpacing: 0 }}>
            {d.removed.map((l, j) => (
              <span key={`r${j}`} className="block text-neg">
                - {l}
              </span>
            ))}
            {d.added.map((l, j) => (
              <span key={`a${j}`} className="block text-pos">
                + {l}
              </span>
            ))}
          </pre>
        </div>
      ))}
    </>
  )
}

export type CoachHandle = { focus: () => void; fill: (text: string) => void; run: (text: string) => void }
type Props = {
  uid: string | undefined
  funnel: Funnel
  /** Set when the coach cannot work yet (for example the funnel tables are missing). */
  unavailable?: string | null
  onFunnelChanged: () => Promise<void> | void
  onOpenSkill: (path: string) => void
  onSession: (s: { tokens: number; model: string | null }) => void
}

/** The sales coach: knows the whole funnel, proposes changes as diffs, and saves nothing until Apply. */
export const Assistant = forwardRef<CoachHandle, Props>(function Assistant({ uid, funnel, unavailable, onFunnelChanged, onOpenSkill, onSession }, handle) {
  const { refresh } = useData()
  const reduce = useReducedMotion()
  const [usage, setUsage] = useState<Usage | null>(null)
  const [usageFailed, setUsageFailed] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>(() => loadChat(uid))
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [undoing, setUndoing] = useState(false)
  const [pick, setPick] = useState(0)
  const [sessionTokens, setSessionTokens] = useState(0)
  const [memoryVersion, setMemoryVersion] = useState(0)
  const end = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const nextId = useRef(msgs.reduce((m, x) => Math.max(m, x.id), 0) + 1)

  const loadUsage = useCallback(() => api<Usage>('ai').then(setUsage, () => setUsageFailed(true)), [])
  useEffect(() => {
    loadUsage()
  }, [loadUsage])
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end', behavior: reduce ? 'auto' : 'smooth' })
  }, [msgs, busy, reduce])
  // the chat survives a reload
  useEffect(() => {
    if (!uid) return
    try {
      localStorage.setItem(storeKey(uid), JSON.stringify(msgs.slice(-KEEP)))
    } catch {
      /* storage full: the chat is still on screen */
    }
  }, [msgs, uid])
  useEffect(() => {
    onSession({ tokens: sessionTokens, model: usage?.model ?? null })
  }, [sessionTokens, usage?.model, onSession])

  const push = (m: Omit<Msg, 'id'>) => setMsgs((list) => [...list, { ...m, id: nextId.current++ }])
  const setProposal = (id: number, patch: Partial<Proposal>) => setMsgs((list) => list.map((m) => (m.id === id && m.proposal ? { ...m, proposal: { ...m.proposal, ...patch } } : m)))
  const out = usage !== null && usage.remaining <= 0
  const blocked = unavailable ? unavailable : usage && !usage.configured ? 'Add ANTHROPIC_API_KEY on the server to turn the coach on.' : out ? `The ${money(usage!.budget)} budget is used up. Raise it under Manage data to keep going.` : null

  const send = async (raw?: string) => {
    const text = (raw ?? draft).trim()
    if (!text || busy) return
    if (text === '/clear') {
      setMsgs([])
      setDraft('')
      return
    }
    if (blocked) return
    const history = msgs
      .filter((m) => m.role !== 'note')
      .map((m) => ({ role: m.role === 'user' ? ('user' as const) : ('assistant' as const), text: m.proposal ? `${m.text}\n[Proposed changes: ${m.proposal.diffs.map((d) => d.log).join(', ')} — ${m.proposal.state}]` : m.text }))
    setDraft('')
    push({ role: 'user', text })
    setBusy(true)
    try {
      const r = await api<Reply>('ai', { method: 'POST', body: { message: text, history, today: today() } })
      push({ role: 'coach', text: r.reply, cost: r.cost, proposal: r.proposal ? { ...r.proposal, state: 'pending' } : undefined })
      setSessionTokens((n) => n + (r.inputTokens ?? 0) + (r.outputTokens ?? 0))
      if (r.usage) setUsage(r.usage)
    } catch (err) {
      push({ role: 'note', text: err instanceof Error ? err.message : 'The coach could not answer.' })
      loadUsage()
    } finally {
      setBusy(false)
    }
  }

  const applyProposal = async (m: Msg) => {
    if (!m.proposal || m.proposal.state !== 'pending') return
    setProposal(m.id, { state: 'applying' })
    try {
      const r = await api<{ changeId: string }>('ai-apply', { method: 'POST', body: { ops: m.proposal.ops, today: today() } })
      setProposal(m.id, { state: 'applied', changeId: r.changeId })
      if (m.proposal.diffs.some((d) => d.tool === 'remember' || d.tool === 'forget')) setMemoryVersion((v) => v + 1)
      await Promise.all([onFunnelChanged(), loadUsage(), m.proposal.diffs.some((d) => d.tool === 'set_label') ? refresh() : null])
    } catch (err) {
      setProposal(m.id, { state: 'pending' })
      push({ role: 'note', text: err instanceof Error ? err.message : 'Could not apply the change.' })
    }
  }

  const undo = async () => {
    if (undoing) return
    setUndoing(true)
    try {
      await api('ai-undo', { method: 'POST' })
      const id = usage?.lastChange?.id
      setMsgs((list) => list.map((m) => (m.proposal?.changeId && m.proposal.changeId === id ? { ...m, proposal: { ...m.proposal, state: 'undone' } } : m)))
      setMemoryVersion((v) => v + 1)
      await Promise.all([onFunnelChanged(), refresh(), loadUsage()])
    } catch (err) {
      push({ role: 'note', text: err instanceof Error ? err.message : 'Could not undo.' })
    } finally {
      setUndoing(false)
    }
  }

  useImperativeHandle(handle, () => ({
    focus: () => input.current?.focus(),
    fill: (text) => {
      setDraft(text)
      requestAnimationFrame(() => input.current?.focus())
    },
    run: (text) => void send(text),
  }))

  // slash command autocomplete: only while the draft is a bare "/word"
  const matches = /^\/[a-z]*$/.test(draft) ? COMMANDS.filter((c) => c.name.startsWith(draft)) : []
  const choose = (c: (typeof COMMANDS)[number]) => {
    if (c.needsText) {
      setDraft(`${c.name} `)
      input.current?.focus()
    } else void send(c.name)
  }
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (matches.length) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        return setPick((p) => (p + (e.key === 'ArrowDown' ? 1 : matches.length - 1)) % matches.length)
      }
      if (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey)) {
        e.preventDefault()
        return choose(matches[Math.min(pick, matches.length - 1)])
      }
      if (e.key === 'Escape') {
        e.stopPropagation()
        return setDraft('')
      }
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      send()
    }
  }
  useEffect(() => setPick(0), [draft])

  // skill ids in the coach's text become links that open the card
  const linker = useMemo(() => {
    const paths = funnel.skills.map((s) => pathOf(funnel, s)).sort((a, b) => b.length - a.length)
    const re = paths.length ? new RegExp(`(${paths.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![a-z0-9-])`, 'g') : null
    return (text: string): ReactNode => {
      if (!re) return text
      return text.split(re).map((part, i) =>
        i % 2 ? (
          <button key={i} type="button" onClick={() => onOpenSkill(part)} className="num rounded-[4px] bg-white/[0.06] px-1 text-[12px] text-text transition-colors hover:bg-white/[0.1]">
            {part}
          </button>
        ) : (
          part
        ),
      )
    }
  }, [funnel, onOpenSkill])

  const last = usage?.lastChange

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Credits usage={usage} failed={usageFailed} />
      {!unavailable && <Memory version={memoryVersion} />}

      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4" aria-live="polite">
        {msgs.length === 0 && (
          <div className="px-1 pt-2 text-[12.5px] leading-relaxed text-muted">
            <p className="text-text-2">Sales coach</p>
            <ul className="mt-2 flex flex-col items-start gap-1">
              {EXAMPLES.map((x) => (
                <li key={x.cmd}>
                  <button type="button" disabled={Boolean(blocked) && x.send} onClick={() => (x.send ? send(`${x.cmd} ${x.rest}`.trim()) : (setDraft(`${x.cmd} `), input.current?.focus()))} className="text-left text-muted transition-colors hover:text-text-2 disabled:hover:text-muted">
                    <span className="num text-[12px]">{x.cmd}</span> {x.rest}
                  </button>
                </li>
              ))}
            </ul>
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
                  <div className="w-full max-w-[94%]">
                    <p className="whitespace-pre-wrap px-1 text-[13px] leading-relaxed text-text-2">{linker(m.text)}</p>
                    {m.proposal && (
                      <div className={cn('mt-2 overflow-hidden rounded-[12px] border border-line bg-surface-2', (m.proposal.state === 'cancelled' || m.proposal.state === 'undone') && 'opacity-60')} aria-label="Proposed changes">
                        <DiffBlock diffs={m.proposal.diffs} />
                        {m.proposal.state === 'pending' ? (
                          <div className="flex items-center gap-2 px-3 py-2">
                            <button type="button" onClick={() => applyProposal(m)} className="h-7 rounded-[8px] bg-text px-2.5 text-[12px] font-medium text-bg transition-colors hover:bg-white">
                              Apply
                            </button>
                            <button type="button" onClick={() => setProposal(m.id, { state: 'cancelled' })} className="h-7 rounded-[8px] px-2.5 text-[12px] text-text-2 transition-colors hover:bg-white/[0.05] hover:text-text">
                              Cancel
                            </button>
                            {m.cost !== undefined && <span className="num ml-auto text-[11px] text-muted">{spend(m.cost)}</span>}
                          </div>
                        ) : (
                          <ul className="num px-3 py-2 text-[11.5px] leading-[18px] text-muted" style={{ letterSpacing: 0 }}>
                            {m.proposal.diffs.map((d, i) => (
                              <li key={i} className="flex justify-between gap-3">
                                <span className="min-w-0 truncate">→ {d.log}</span>
                                <span className={cn('shrink-0', m.proposal!.state === 'applied' && 'text-text-2')}>{STATE_MARK[m.proposal!.state]}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </motion.li>
            ))}
          </AnimatePresence>
          {busy && (
            <li className="flex items-center gap-1.5 px-1 py-1" aria-label="The coach is thinking">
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
          <p className="num min-w-0 truncate text-[11px] text-muted" title={last.summary}>
            last: {last.summary}
          </p>
          <button type="button" onClick={undo} disabled={undoing || busy} className="flex shrink-0 items-center gap-1.5 rounded-[8px] border border-line px-2.5 py-1 text-[12px] text-text-2 transition-colors hover:border-line-2 hover:text-text disabled:opacity-50">
            <Undo2 aria-hidden size={12} strokeWidth={1.5} />
            {undoing ? 'Undoing' : 'Undo'}
          </button>
        </div>
      )}

      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          send()
        }}
        className="relative border-t border-line p-3"
      >
        {matches.length > 0 && (
          <ul role="listbox" aria-label="Commands" className="glass absolute inset-x-3 bottom-full mb-[-4px] !rounded-[14px] !bg-[rgb(22_22_24/0.86)] p-1.5">
            {matches.map((c, i) => (
              <li key={c.name} role="option" aria-selected={i === pick}>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => choose(c)} onMouseEnter={() => setPick(i)} className={cn('flex h-8 w-full items-center justify-between rounded-[8px] px-2.5 text-left transition-colors', i === pick ? 'bg-white/[0.06] text-text' : 'text-text-2')}>
                  <span className="num text-[12px]">{c.name}</span>
                  <span className="text-[11px] text-muted">{c.hint}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {blocked && (
          <p role="status" className="mb-2 rounded-[10px] border border-line px-3 py-2.5 text-[12.5px] text-text-2">
            {blocked}
          </p>
        )}
        {!blocked && (
          <div className="flex items-end gap-2 rounded-[14px] border border-line bg-white/[0.03] p-2 transition-colors focus-within:border-line-2">
            <span aria-hidden className="num select-none py-1 pl-1.5 text-[13px] leading-[20px] text-muted">
              ›
            </span>
            <textarea
              ref={input}
              id="coach-input"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={onKey}
              rows={1}
              maxLength={2000}
              placeholder="Ask your coach, or type / for commands"
              aria-label="Message the coach"
              className="thin-scroll max-h-32 min-h-[28px] flex-1 resize-none bg-transparent py-1 text-[13px] leading-[20px] text-text outline-none placeholder:text-muted"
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
})
