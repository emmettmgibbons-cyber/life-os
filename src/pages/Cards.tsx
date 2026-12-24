import { ChevronDown, Plus } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useHashRoute } from '../hooks/useHashRoute'
import { bySort, MAX, SIDES, type Card } from '../lib/book'
import { cn } from '../lib/cn'
import { answerFor, kindFor, type Line } from '../lib/deck'
import { dayKey, dayLabel } from '../lib/format'
import { useLog } from '../lib/log'
import { KINDS, same, type KindKey } from '../lib/pushback'
import { useBook } from '../lib/store'
import { Button } from '../ui'
import { ALL_KINDS, curl, kindColor } from './kinds'
import { DeleteButton, Editable, SidePick } from './parts'
import { Piles } from './Piles'
import { PracticeCard } from './PracticeCard'
import type { Kind } from './QuickAdd'

type Group = KindKey | 'new' | 'unsorted' | 'plain'
const GROUPS: { key: Group; name: string; about?: string }[] = [
  { key: 'unsorted', name: 'Which kind?', about: 'Pick one for each and it joins that pile.' },
  ...ALL_KINDS.map((k) => ({ key: k as Group, name: KINDS[k].name })),
  { key: 'new', name: 'None of the five' },
  { key: 'plain', name: 'Not pushback', about: 'Facts and rules. These never come up in practice.' },
]
const SELECT = 'h-8 max-w-full cursor-pointer rounded-[8px] bg-transparent px-1 text-[13px] text-text-2 outline-none hover:text-text focus-visible:outline-2 focus-visible:outline-line-2 pointer-coarse:h-11'

/** The line in front, the answer behind a tap. */
function Row({ line, id, group, open, tools, children }: { line: ReactNode; id: string; group: Group; open: boolean; tools: ReactNode; children: ReactNode }) {
  const [show, setShow] = useState(open)
  useEffect(() => {
    if (!open) return
    setShow(true)
    document.getElementById(id)?.scrollIntoView({ block: 'center' })
  }, [open, id])
  return (
    <li id={id} className={cn('panel flex gap-4 p-4', open && '!border-white/30')} style={kindColor(group === 'plain' || group === 'unsorted' || group === 'new' ? null : group)}>
      <span aria-hidden className="w-1 shrink-0 rounded-full bg-(--k)" />
      <div className="min-w-0 flex-1">
        {line}
        <button type="button" aria-expanded={show} onClick={() => setShow(!show)} className="mt-1 flex h-8 items-center gap-1.5 text-[13px] text-text-2 hover:text-text pointer-coarse:h-11">
          {show ? 'Hide' : 'Show'} the answer <ChevronDown aria-hidden size={13} className={cn('transition-transform', show && 'rotate-180')} />
        </button>
        {show && children}
        <div className="mt-1 flex flex-wrap items-center gap-x-3">{tools}</div>
      </div>
    </li>
  )
}

/** Practice first. Everything written out is below, for when you want to change it. */
export function Cards({ add }: { add: (k: Kind) => void }) {
  const { book, view, side, patch, remove } = useBook()
  const { lines, sales, saveLine, forgetLine } = useLog()
  const { id } = useHashRoute()
  const [open, setOpen] = useState(Boolean(id))
  useEffect(() => {
    if (id) setOpen(true)
  }, [id])

  const groupOf = (text: string): Group => {
    if (lines.get(same(text))?.plain) return 'plain'
    const k = kindFor(lines, text)
    return k === undefined ? 'unsorted' : (k ?? 'new')
  }
  const cards = bySort(view.cards)
  const onCard = new Set(book.cards.map((c) => same(c.front)))
  const heard = [...lines.values()].filter((l) => l.source === 'call' && !onCard.has(same(l.line)) && (!l.call || l.call === side)).sort((a, b) => b.at.localeCompare(a.at))

  const sort = (text: string, call: Card['side'], g: string) => saveLine(text, g === 'plain' ? { plain: true } : { plain: false, kind: g === 'new' ? null : (g as KindKey) }, call)
  const kindSelect = (text: string, call: Card['side']) => (
    <select aria-label={`Kind of “${text}”`} value={groupOf(text)} onChange={(e) => sort(text, call, e.target.value)} className={cn(SELECT, '-ml-1')}>
      {GROUPS.map((g) => (
        <option key={g.key} value={g.key} disabled={g.key === 'unsorted'}>
          {g.name}
        </option>
      ))}
    </select>
  )
  const card = (c: Card) => {
    const a = answerFor(c.front, book, lines, sales)
    const changed = c.back.trim() !== a?.text
    return (
      <Row
        key={c.id}
        id={`card-${c.id}`}
        group={groupOf(c.front)}
        open={c.id === id}
        line={
          <h3>
            <Editable
              label="what they say"
              value={c.front}
              max={MAX.front}
              onSave={async (front) => {
                if (!front) return true
                const l = lines.get(same(c.front))
                const ok = await patch('cards', c.id, { front })
                // what is known about the line goes with it, in its new words
                if (ok && l && same(front) !== same(c.front)) saveLine(front, { kind: l.kind, plain: l.plain, mine: l.mine, source: l.source === 'kit' ? 'card' : l.source }, c.side)
                return ok
              }}
              className="text-[16px] leading-snug text-text"
            />
          </h3>
        }
        tools={
          <>
            {kindSelect(c.front, c.side)}
            <SidePick label={`“${c.front}”`} value={c.side} onChange={(s) => patch('cards', c.id, { side: s })} />
            <span className="ml-auto">
              <DeleteButton label={`“${c.front}”`} onDelete={() => remove('cards', c.id)} />
            </span>
          </>
        }
      >
        {a && changed && groupOf(c.front) !== 'plain' && (
          <div className="mb-2">
            <p className="text-[12px] text-muted">{a.mine ? 'The answer you kept' : 'One way it could sound'}</p>
            <p className="text-[15px] leading-relaxed text-text">{a.mine ? a.text : curl(a.text)}</p>
          </div>
        )}
        {a && changed && groupOf(c.front) !== 'plain' && <p className="text-[12px] text-muted">On the card</p>}
        <Editable multiline label="what you say" value={c.back} placeholder="What would you say back?" max={MAX.back} onSave={(back) => patch('cards', c.id, { back })} className="text-[15px] leading-relaxed text-text-2" />
      </Row>
    )
  }
  const real = (l: Line) => {
    const a = answerFor(l.line, book, lines, sales)
    return (
      <Row
        key={l.id}
        id={`line-${l.id}`}
        group={groupOf(l.line)}
        open={false}
        line={<h3 className="text-[16px] leading-snug text-text">{l.line}</h3>}
        tools={
          <>
            {kindSelect(l.line, l.call)}
            <span className="text-[12px] text-muted">From a call, {dayLabel(dayKey(l.at), { month: 'short', day: 'numeric' })}</span>
            <span className="ml-auto">
              <DeleteButton label={`“${l.line}”`} onDelete={() => forgetLine(l.id)} />
            </span>
          </>
        }
      >
        <Editable multiline label="your answer" value={a?.mine ? a.text : ''} placeholder="Nothing yet. Try it on the practice card first, then keep what you said." max={MAX.back} onSave={async (mine) => (saveLine(l.line, { mine }), true)} className="text-[15px] leading-relaxed text-text-2" />
      </Row>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] leading-tight text-text">Cards</h1>
          <p className="mt-1 text-[14px] text-text-2">Agree, ask, return. Say it out loud, your own way.</p>
        </div>
        <Button onClick={() => add('card')} className="pointer-coarse:h-11">
          <Plus aria-hidden size={14} /> New card
        </Button>
      </header>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <PracticeCard onAdd={() => add('card')} />
        <Piles className="lg:mt-11" />
      </div>
      <section aria-label="All your cards">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="panel flex min-h-14 w-full items-center gap-3 px-5 text-left text-[15px] text-text transition-colors hover:border-line-2">
          All your cards
          <span className="text-[13px] text-text-2">{cards.length + heard.length} for {SIDES.find((s) => s.value === side)?.label.toLowerCase()}</span>
          <ChevronDown aria-hidden size={16} className={cn('ml-auto text-muted transition-transform', open && 'rotate-180')} />
        </button>
        {open &&
          GROUPS.map((g) => {
            const mine = cards.filter((c) => groupOf(c.front) === g.key)
            const theirs = heard.filter((l) => groupOf(l.line) === g.key)
            if (!mine.length && !theirs.length) return null
            return (
              <section key={g.key} aria-label={g.name} className="mt-6">
                <h2 className="text-[15px] text-text">
                  {g.name} <span className="text-[13px] text-muted">{mine.length + theirs.length}</span>
                </h2>
                {g.about && <p className="mt-0.5 text-[13px] text-text-2">{g.about}</p>}
                <ul className="mt-3 grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-2">
                  {theirs.map(real)}
                  {mine.map(card)}
                </ul>
              </section>
            )
          })}
      </section>
    </div>
  )
}
