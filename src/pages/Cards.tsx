import { ChevronDown } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useHashRoute } from '../hooks/useHashRoute'
import { bySort, MAX, type Card } from '../lib/book'
import { cn } from '../lib/cn'
import { answerFor, kindFor, type Line } from '../lib/deck'
import { dayKey, dayLabel } from '../lib/format'
import { useLog } from '../lib/log'
import { KINDS, same, type KindKey } from '../lib/pushback'
import { useBook } from '../lib/store'
import { Button, Quiet } from '../ui'
import { Column, SideSwitch, Title } from './bare'
import { ALL_KINDS, curl } from './kinds'
import { Back, DeleteButton, Editable, SidePick } from './parts'
import type { Kind } from './QuickAdd'

type Group = KindKey | 'new' | 'unsorted' | 'plain'
const GROUPS: { key: Group; name: string }[] = [
  { key: 'unsorted', name: 'Which kind?' },
  ...ALL_KINDS.map((k) => ({ key: k as Group, name: KINDS[k].name })),
  { key: 'new', name: 'None of the five' },
  { key: 'plain', name: 'Keep out of practice' },
]
const SELECT = 'h-8 max-w-full cursor-pointer rounded-[8px] bg-transparent px-1 text-[13px] text-text-2 outline-none hover:text-text focus-visible:outline-2 focus-visible:outline-line-2 pointer-coarse:h-11'

/** The line in front, the answer behind a tap. */
function Row({ line, id, open, tools, children }: { line: string; id: string; open: boolean; tools: ReactNode; children: ReactNode }) {
  const [show, setShow] = useState(open)
  useEffect(() => {
    if (!open) return
    setShow(true)
    document.getElementById(id)?.scrollIntoView({ block: 'center' })
  }, [open, id])
  return (
    <li id={id}>
      <button type="button" aria-expanded={show} onClick={() => setShow(!show)} className="flex min-h-16 w-full items-center gap-3 py-3 text-left text-[18px] leading-snug text-text">
        <span className="min-w-0 flex-1 break-words">{line}</span>
        <ChevronDown aria-hidden size={18} className={cn('shrink-0 text-muted transition-transform', show && 'rotate-180')} />
      </button>
      {show && (
        <div className="pb-4">
          {children}
          <div className="mt-2 flex flex-wrap items-center gap-x-3">{tools}</div>
        </div>
      )}
    </li>
  )
}

/** Everything written out, for when you want to change it. */
export function AllCards({ add }: { add: (k: Kind) => void }) {
  const { book, view, side, patch, remove } = useBook()
  const { lines, sales, saveLine, forgetLine } = useLog()
  const { id } = useHashRoute()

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
        open={c.id === id}
        line={c.front}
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
        <div className="mb-3">
          <p className="text-[12px] text-muted">They say</p>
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
        </div>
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
        open={false}
        line={l.line}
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
        <Editable multiline label="your answer" value={a?.mine ? a.text : ''} placeholder="Nothing yet. Tap to write what you’d say." max={MAX.back} onSave={async (mine) => (saveLine(l.line, { mine }), true)} className="text-[15px] leading-relaxed text-text-2" />
      </Row>
    )
  }

  return (
    <Column>
      <div className="grid gap-1">
        <Back to={{ page: 'cards' }}>Practice</Back>
        <Title>All your cards</Title>
      </div>
      <SideSwitch />
      <Button onClick={() => add('card')} className="h-12 !rounded-full !text-[15px]">
        New card
      </Button>
      {cards.length + heard.length ? (
        <ul className="divide-y divide-line border-y border-line">
          {heard.map(real)}
          {cards.map(card)}
        </ul>
      ) : (
        <Quiet title="No cards yet">Write down something an owner says to you.</Quiet>
      )}
    </Column>
  )
}
