import { useEffect, useState } from 'react'
import { cn } from '../lib/cn'
import { dayKey, dayLabel } from '../lib/format'
import { useLog } from '../lib/log'
import { between, checkFix, CLOSING, COLD, count, DEFAULTS, openLoops, rates, scriptLock, trust, week, type ClosingResult, type ColdResult, type Logged, type Measure, type Studio } from '../lib/sales'
import { useBook } from '../lib/store'
import { Button, Field, Input, Select } from '../ui'
import { CoachReview } from './Coach'
import { LogCall } from './LogCall'
import { Column, Row, Rows, SideSwitch, Title } from './bare'
import { Back, Block, DeleteButton } from './parts'
import { Reveal } from './Pushback'
import type { Saved } from './QuickAdd'

const FULL = { month: 'short', day: 'numeric' } as const
const at = (d: string) => (d.length === 10 ? dayLabel(d, { weekday: 'short', ...FULL }) : new Date(d).toLocaleString('en-US', { weekday: 'short', ...FULL, hour: 'numeric', minute: '2-digit' }))
const label = (c: Logged) => (c.kind === 'closing' ? CLOSING[c.result as ClosingResult]?.label : COLD[c.result as ColdResult]?.label) ?? 'Call'

const HEIGHT = ['h-2', 'h-4', 'h-6', 'h-8', 'h-10']
const SHADE = ['bg-paper/35', 'bg-paper/50', 'bg-paper/65', 'bg-paper/80', 'bg-paper']

/** The week as thin marks, three blocks of twenty. Taller when the call got further. */
function Marks({ calls }: { calls: Logged[] }) {
  const w = week(calls, new Date())
  const mine = between(calls, w.from, w.to).filter((c) => c.kind !== 'closing').sort((a, b) => a.at.localeCompare(b.at))
  const blocks = Math.max(3, Math.ceil(mine.length / DEFAULTS.blockSize))
  return (
    <section aria-label="This week" className="panel p-5">
      <p className="text-[15px] text-text">
        {w.calls} of {DEFAULTS.weeklyCalls} this week
      </p>
      <div role="img" aria-label={`${w.calls} of ${DEFAULTS.weeklyCalls} calls, ${w.owners} reached the owner, ${w.booked} booked`} className="mt-4 grid grid-cols-3 gap-4 max-sm:gap-3">
        {Array.from({ length: blocks }, (_, b) => (
          <span key={b} className="flex h-10 items-end gap-[2px] border-b border-line-2">
            {Array.from({ length: DEFAULTS.blockSize }, (_, i) => {
              const c = mine[b * DEFAULTS.blockSize + i]
              const depth = c ? (COLD[c.result as ColdResult]?.depth ?? 0) : 0
              return <span key={i} className={cn('flex-1 rounded-t-[2px]', c ? cn(HEIGHT[depth], SHADE[depth]) : 'h-1 bg-white/10')} />
            })}
          </span>
        ))}
      </div>
      <p className="mt-3 text-[13px] text-text-2">Taller marks got further: front desk, owner, yes, booked.</p>
    </section>
  )
}

/** What happens next with one studio, and the few things that can change it. */
function StudioRow({ s }: { s: Studio }) {
  const { saveStudio } = useLog()
  const [form, setForm] = useState<'date' | 'promise' | null>(null)
  const [when, setWhen] = useState('')
  const [what, setWhat] = useState('')
  const next = s.promise ? `You said you’d ${s.promise.what || 'get back to them'}, ${at(s.promise.at)}` : s.closingAt ? `Call set for ${at(s.closingAt)}` : s.nextAt ? `Check in ${at(s.nextAt)}` : s.callbackAt ? `Call back ${at(s.callbackAt)}` : 'No next date yet'
  const done = () => {
    setForm(null)
    setWhen('')
    setWhat('')
  }
  const B = 'pointer-coarse:h-11'
  return (
    <li className="border-b border-line py-3.5 last:border-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <p className="text-[15px] text-text">
          {s.name}
          {s.owner && <span className="text-text-2">, {s.owner}</span>}
        </p>
        <p className={cn('text-[13px]', next.startsWith('No') ? 'text-text' : 'text-text-2')}>{next}</p>
      </div>
      <Reveal label="Update">
        <div className="mt-1 flex flex-wrap items-center gap-2">
          {s.sampleAcceptedAt && !s.sampleSentAt && (
            <Button size="sm" className={B} onClick={() => saveStudio({ ...s, sampleSentAt: new Date().toISOString() })}>
              They sent the email
            </Button>
          )}
          {s.promise && (
            <Button
              size="sm"
              className={B}
              onClick={() => {
                const { promise: _, ...rest } = s
                saveStudio(rest)
              }}
            >
              Promise kept
            </Button>
          )}
          <Button size="sm" className={B} onClick={() => setForm(form === 'date' ? null : 'date')}>
            Set the next day
          </Button>
          {!s.promise && (
            <Button size="sm" className={B} onClick={() => setForm(form === 'promise' ? null : 'promise')}>
              I promised something
            </Button>
          )}
          <DeleteNever onYes={() => saveStudio({ ...s, neverCall: true })} />
        </div>
        {form && (
          <form
            className="mt-3 flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (!when) return
              saveStudio(form === 'date' ? { ...s, nextAt: when } : { ...s, promise: { at: when, what: what.trim() } })
              done()
            }}
          >
            {form === 'promise' && (
              <span className="min-w-0 flex-1 basis-[200px]">
                <Field label="You said you’d…">
                  <Input value={what} maxLength={120} placeholder="send the recap" onChange={(e) => setWhat(e.target.value)} className="h-11 !text-[16px]" />
                </Field>
              </span>
            )}
            <Field label="Which day?">
              <Input type="date" value={when} onChange={(e) => setWhen(e.target.value)} className="h-11 !text-[16px]" />
            </Field>
            <Button type="submit" className="h-11" disabled={!when}>
              Save
            </Button>
          </form>
        )}
      </Reveal>
    </li>
  )
}
function DeleteNever({ onYes }: { onYes: () => void }) {
  const [sure, setSure] = useState(false)
  return (
    <Button size="sm" variant={sure ? 'danger' : 'ghost'} className="pointer-coarse:h-11" onClick={() => (sure ? onYes() : setSure(true))} onBlur={() => setSure(false)}>
      {sure ? 'Yes, never again' : 'Don’t call again'}
    </Button>
  )
}

const STEPS: { value: Measure; label: string }[] = [
  { value: 'owner', label: 'Getting to the owner' },
  { value: 'interest', label: 'Getting a yes to the free email' },
  { value: 'booking', label: 'Setting the next call' },
  { value: 'close', label: 'Asking for the yes' },
]

/** One line to try at one step, then an honest look at whether it did anything. */
function Trying() {
  const { sales, calls, saveSales } = useLog()
  const [step, setStep] = useState<Measure>(useBook().side === 'closing' ? 'close' : 'interest')
  const [words, setWords] = useState('')
  const f = checkFix(sales.fix, calls)
  const end = (verdict: string) => saveSales({ fix: null, pastFixes: [...sales.pastFixes, { words: sales.fix!.words, moment: sales.fix!.moment, verdict }] })
  const lock = scriptLock(sales.teamTouches)
  return (
    <Block title="The line you’re trying">
      {sales.fix && f ? (
        <>
          <p className="text-[18px] leading-snug text-text">“{sales.fix.words}”</p>
          <p className="mt-1 text-[13px] text-text-2">{sales.fix.moment}</p>
          <p className="mt-3 text-[14px] text-text">
            {f.verdict === 'open'
              ? f.chances ? `You said it on ${f.used} of ${f.chances} calls. ${f.goal - f.chances} more and we’ll look.` : `We’ll look after ${f.goal} calls where you had the chance.`
              : f.verdict === 'not_used' ? `You had ${f.chances} chances and said it ${f.used} times. It hasn’t had a real try yet.` : f.verdict === 'keep' ? `You said it ${f.used} times and it worked ${f.winsWhenUsed}. Keep it.` : `You said it ${f.used} times and it didn’t move anyone. Try another.`}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {f.verdict === 'keep' && <Button className="pointer-coarse:h-11" onClick={() => end('keep')}>Keep it and pick another</Button>}
            {f.verdict === 'not_used' && <Button className="pointer-coarse:h-11" onClick={() => saveSales({ fix: { ...sales.fix!, setAt: new Date().toISOString() } })}>Give it another five calls</Button>}
            {f.verdict !== 'keep' && <Button variant="ghost" className="pointer-coarse:h-11" onClick={() => end(f.verdict)}>Stop trying this one</Button>}
          </div>
        </>
      ) : (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (!words.trim()) return
            saveSales({ fix: { moment: STEPS.find((s) => s.value === step)!.label, words: words.trim(), measure: step, setAt: new Date().toISOString() } })
            setWords('')
          }}
        >
          <p className="text-[14px] text-text-2">Where do calls fall apart? Pick one line to try there. After five calls you’ll see if it did anything.</p>
          <Select aria-label="Where in the call" value={step} onChange={(e) => setStep(e.target.value as Measure)} className="h-11 !text-[15px]">
            {STEPS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
          <Input value={words} maxLength={200} aria-label="The line to try" placeholder="What will you say there?" onChange={(e) => setWords(e.target.value)} className="h-11 !text-[16px]" />
          <Button type="submit" className="h-11 self-start" disabled={!words.trim()}>
            Try this line
          </Button>
        </form>
      )}
      <p className="mt-4 border-t border-line pt-3 text-[13px] text-text-2">
        {!lock.known ? `Leave your opener and your offer alone until your team has ${DEFAULTS.scriptLockTouches} calls and messages. Type the team’s total in Settings to see how close you are.` : lock.locked ? `Leave your opener and your offer alone for now. ${lock.left} more team calls and messages first.` : 'Your team has enough calls to change the opener or the offer. One thing at a time.'}
      </p>
    </Block>
  )
}

function Settings() {
  const { sales, saveSales } = useLog()
  const [price, setPrice] = useState(sales.price)
  const [team, setTeam] = useState(sales.teamTouches === null ? '' : String(sales.teamTouches))
  // the saved values can arrive after the page does
  useEffect(() => setPrice(sales.price), [sales.price])
  useEffect(() => setTeam(sales.teamTouches === null ? '' : String(sales.teamTouches)), [sales.teamTouches])
  return (
    <Block title="Settings">
      <div className="flex flex-col gap-4">
        <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[14px] text-text">
          <input type="checkbox" checked={sales.ready} onChange={(e) => saveSales({ ready: e.target.checked })} className="mt-0.5 size-5 shrink-0 accent-[var(--color-paper)]" />
          <span>
            We’re cleared to call for real
            <span className="block text-[13px] text-text-2">Tick this once everything you need is in place. Until then this is a practice app, and nobody is behind.</span>
          </span>
        </label>
        <Field label="Your price, the way you’d say it">
          <Input value={price} maxLength={30} onChange={(e) => setPrice(e.target.value)} onBlur={() => price.trim() !== sales.price && saveSales({ price: price.trim() })} className="h-11 !text-[16px]" />
        </Field>
        <Field label="Calls and messages by the whole team so far">
          <Input value={team} inputMode="numeric" maxLength={6} onChange={(e) => setTeam(e.target.value.replace(/\D/g, ''))} onBlur={() => {
            const n = team === '' ? null : Number(team)
            if (n !== sales.teamTouches) saveSales({ teamTouches: n })
          }} className="h-11 !text-[16px]" />
        </Field>
      </div>
    </Block>
  )
}

export function Calls({ view, onSaved }: { view?: string; onSaved: (s: Saved) => void }) {
  const { side } = useBook()
  const { calls, studios, sales, dropCall, saveStudio } = useLog()
  const [all, setAll] = useState(false)
  const now = new Date()
  const open = sales.ready && dayKey(now) >= DEFAULTS.outreachStarts
  const t = trust(calls)
  const loops = openLoops(studios, now)
  const live = studios
    .filter((s) => !s.neverCall && !['client', 'no', 'new', 'tried'].includes(s.stage))
    .sort((a, b) => Number(loops.includes(b)) - Number(loops.includes(a)) || (a.promise?.at ?? a.closingAt ?? a.nextAt ?? a.callbackAt ?? '9').localeCompare(b.promise?.at ?? b.closingAt ?? b.nextAt ?? b.callbackAt ?? '9'))
  const never = studios.filter((s) => s.neverCall)
  const mine = [...calls].reverse().filter((c) => (c.kind === 'closing') === (side === 'closing'))
  const steps = rates(count(calls)).filter((r) => (r.key === 'close') === (side === 'closing'))

  if (view === 'people')
    return (
      <Column>
        <div className="grid gap-1">
          <Back to={{ page: 'calls' }}>Calls</Back>
          <Title>People to call back</Title>
        </div>
        <Block title="Studios">
          {live.length ? (
            <ul className="-my-2">
              {live.map((s) => (
                <StudioRow key={s.id} s={s} />
              ))}
            </ul>
          ) : (
            <p className="text-[14px] text-text-2">Nobody yet. When an owner says yes, or gives you a day to call back, they show up here with what’s next.</p>
          )}
          {never.length > 0 && (
            <Reveal label={`Don’t call (${never.length})`} className="mt-3">
              <ul>
                {never.map((s) => (
                  <li key={s.id} className="flex min-h-11 items-center justify-between gap-3 text-[14px] text-text-2">
                    {s.name}
                    <Button size="sm" variant="ghost" className="pointer-coarse:h-11" onClick={() => saveStudio({ ...s, neverCall: false })}>
                      That was a mistake
                    </Button>
                  </li>
                ))}
              </ul>
            </Reveal>
          )}
        </Block>
      </Column>
    )
  if (view === 'more')
    return (
      <Column>
        <div className="grid gap-1">
          <Back to={{ page: 'calls' }}>Calls</Back>
          <Title>Past calls and settings</Title>
        </div>
        <SideSwitch />
      <Block title="Past calls">
        {mine.length ? (
          <>
            <ul className="-my-1">
              {mine.slice(0, all ? undefined : 8).map((c) => (
                <li key={c.id} className="flex items-start gap-3 border-b border-line py-2.5 last:border-0">
                  <span className="w-[136px] max-sm:w-[76px] shrink-0 pt-0.5 text-[13px] text-text-2">{new Date(c.at).toLocaleString('en-US', { ...FULL, hour: 'numeric', minute: '2-digit' })}</span>
                  <span className="min-w-0 flex-1 text-[14px] text-text">
                    {label(c)}
                    {c.studio && <span className="text-text-2">, {c.studio}</span>}
                    {c.theirWords && <span className="mt-0.5 block break-words text-text-2">“{c.theirWords}”</span>}
                  </span>
                  <DeleteButton label="this call" onDelete={() => dropCall(c.id)} />
                </li>
              ))}
            </ul>
            {mine.length > 8 && !all && (
              <Button variant="ghost" className="mt-2" onClick={() => setAll(true)}>
                Show all {mine.length}
              </Button>
            )}
          </>
        ) : (
          <p className="text-[14px] text-text-2">Nothing yet. Log one on the Calls page, even if nobody picked up.</p>
        )}
      </Block>
        {open && side === 'cold' && <Marks calls={calls} />}
        <Block title="Where calls stop">
          <dl>
            {steps.map((r) => (
              <div key={r.key} className="flex items-baseline justify-between gap-4 border-b border-line py-2.5 last:border-0">
                <dt className="text-[14px] text-text-2">{r.name[0].toUpperCase() + r.name.slice(1)}</dt>
                <dd className={cn('text-[14px]', r.of ? 'text-text' : 'text-muted')}>{r.text}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-[13px] leading-relaxed text-text-2">{side === 'closing' ? 'A yes counts once it’s signed.' : t.level === 'too early' ? `You’ve talked to ${t.owners} ${t.owners === 1 ? 'owner' : 'owners'}. Give it ${t.need} more before you trust these. That number is a guess, not science.` : t.level === 'possible' ? 'Enough to see a pattern, not enough to be sure.' : 'Enough calls to trust these.'}</p>
        </Block>
        <CoachReview />
        <Trying />
        <Settings />
      </Column>
    )
  return (
    <Column>
      <SideSwitch />
      <section aria-label="Log a call" className="grid gap-5">
        <Title>What happened?</Title>
        <LogCall onSaved={(text, undo) => onSaved({ text, undo })} />
      </section>
      <Rows label="More">
        <Row to={{ page: 'calls', id: 'people' }} side={live.length || undefined}>
          People to call back
        </Row>
        <Row to={{ page: 'frameworks' }}>What do I say?</Row>
        <Row to={{ page: 'calls', id: 'more' }}>Past calls and settings</Row>
      </Rows>
      {!open && side === 'cold' && <p className="text-[14px] text-text-2">Real calls {dayKey(now) < DEFAULTS.outreachStarts ? `start ${dayLabel(DEFAULTS.outreachStarts, { month: 'long', day: 'numeric' })}` : 'start when you say you’re cleared, in settings'}. Nothing is due before then.</p>}
    </Column>
  )
}
