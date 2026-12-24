import { useId, useRef, useState } from 'react'
import { cn } from '../lib/cn'
import { kindFor } from '../lib/deck'
import { useLog } from '../lib/log'
import { same } from '../lib/pushback'
import { COLD, dayKey, addDays, type ClosingResult, type ColdResult, type Logged, type Studio } from '../lib/sales'
import { useBook } from '../lib/store'
import { isListening } from '../lib/voice'
import { Button, Field, Input, Voice } from '../ui'
import { AREA, GROW } from './parts'

type Result = ColdResult | ClosingResult
/** "They said yes" is one button. It is booked once there is a day and a time. */
type Pick = Result | 'other' | 'yes'
const PICK = 'min-h-16 rounded-[18px] border px-4 py-2 text-[18px] font-medium transition-colors'
const OTHER: [ColdResult, string][] = [
  ['front_desk', 'Front desk'],
  ['hung_up', 'Hung up early'],
  ['bad_fit', 'Not a fit'],
  ['bad_number', 'Bad number'],
  ['never_call', 'Don’t call again'],
]
const SAID: Record<Result, string> = { no_answer: 'No answer', bad_number: 'Bad number', front_desk: 'Front desk', hung_up: 'Hung up early', owner_no: 'Owner said no', bad_fit: 'Not a fit', never_call: 'Won’t call them again', interested: 'Yes, no date', booked: 'Booked', closed: 'Closed', no: 'Clear no', dated: 'Not yet, with a date', undated: 'Not yet' }
const REACH = { owner: 1, interest: 2, booking: 3, close: 9 }

const localNow = () => {
  const d = new Date()
  return `${dayKey(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function YesNo({ label, value, onChange }: { label: string; value: boolean | null; onChange: (v: boolean) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center justify-between gap-3">
      <span className="min-w-0 flex-1 text-[14px] text-text">{label}</span>
      <span className="flex gap-2">
        {[true, false].map((v) => (
          <button key={String(v)} type="button" aria-pressed={value === v} onClick={() => onChange(v)} className={cn('h-11 rounded-full border px-5 text-[14px]', value === v ? 'border-text bg-text text-bg' : 'border-line-2 text-text hover:bg-white/[0.06]')}>
            {v ? 'Yes' : 'No'}
          </button>
        ))}
      </span>
    </div>
  )
}

/** One tap when nobody picks up. A few more only when there is something worth keeping. */
export function LogCall({ about, onSaved }: { about?: Studio; onSaved: (text: string, undo: () => void) => void }) {
  const { side } = useBook()
  const { studios, lines, sales, saveCall } = useLog()
  const list = useId()
  const [name, setName] = useState(about?.name ?? '')
  const [owner, setOwner] = useState(about?.owner ?? '')
  const [result, setResult] = useState<Pick | null>(null)
  const [words, setWords] = useState('')
  const [when, setWhen] = useState('')
  const [used, setUsed] = useState<boolean | null>(null)
  const [signed, setSigned] = useState<boolean | null>(null)
  const [sent, setSent] = useState<boolean | null>(null)
  const [problem, setProblem] = useState('')
  const [naming, setNaming] = useState(Boolean(about))
  const time = useRef<HTMLDivElement>(null)
  const last = useRef<{ r: Result | null; at: number }>({ r: null, at: 0 })

  const studio = studios.find((s) => s.name.trim().toLowerCase() === name.trim().toLowerCase())
  const guess = words.trim() ? kindFor(lines, words) : undefined
  const fix = sales.fix
  const real = (p: Pick | null) => (p === 'yes' ? (when ? 'booked' : 'interested') : p) as Result | 'other' | null
  const outcome = real(result)
  const asksFix = Boolean(fix && outcome && outcome !== 'other' && (side === 'closing' ? fix.measure === 'close' : (COLD[outcome as ColdResult]?.depth ?? 0) >= REACH[fix.measure]))
  // a line for getting past the desk is only judged fairly if the misses are asked about too
  const triesOwner = fix?.measure === 'owner'
  const needsTime = result === 'dated'

  const detail = result && result !== 'other' ? result : null
  const wantsWords = detail && !['yes', 'never_call', 'closed'].includes(detail)

  const pick = (r: Pick) => {
    setProblem('')
    // each outcome asks for its own date
    if (result !== r) setWhen('')
    setResult(result === r ? null : r)
  }
  const save = (r: Result) => {
    if (r === 'never_call' && !name.trim()) return setProblem('Which studio? Type the name below so it never comes up again.')
    // a day with no time reads as empty, and would be saved as no date at all
    if (outcome === r && time.current?.querySelector('input')?.validity.badInput) return setProblem('Pick the day and the time, or clear both.')
    if (r === 'dated' && !when) return setProblem('Pick the day and time, or tap “Not yet, no date.”')
    if (r === 'closed' && signed === null) return setProblem('Is the agreement signed? It counts once it is.')
    if (studio?.neverCall && r !== 'never_call') return setProblem(`${studio.name} asked not to be called again. Leave this one alone.`)
    // a double tap is one call
    if (last.current.r === r && Date.now() - last.current.at < 700) return
    last.current = { r, at: Date.now() }
    const detailed = outcome === r
    const said = detailed && wantsWords ? words.trim() : ''
    const next = detailed && when ? (needsTime || result === 'yes' ? new Date(when).toISOString() : when) : null
    const asked = detailed && asksFix ? used : null
    const call: Omit<Logged, 'id' | 'at'> = {
      kind: side === 'closing' ? 'closing' : studio && !['new', 'tried'].includes(studio.stage) ? 'follow_up' : 'cold',
      result: r,
      ...(name.trim() && { studio: name.trim() }),
      ...(studio && { studioId: studio.id }),
      ...(owner.trim() && { owner: owner.trim() }),
      ...(said && { theirWords: said }),
      ...(asked !== null && { usedFix: asked }),
      ...(r === 'closed' && { signed: signed === true }),
      ...(side === 'closing' && sent !== null && { sampleWasSent: sent }),
    }
    // a yes is not pushback
    const push = ['owner_no', 'no', 'undated', 'dated'].includes(r)
    const undo = saveCall(call, { next, side, line: said && push ? { text: said, kind: guess } : undefined })
    const card = said && push && !lines.has(same(said)) ? ' What they said is now a card.' : ''
    setName('')
    setOwner('')
    setResult(null)
    setNaming(false)
    setWords('')
    setWhen('')
    setUsed(null)
    setSigned(null)
    setSent(null)
    setProblem('')
    onSaved(`${SAID[r]}${name.trim() ? `, ${name.trim()}` : ''}. Saved.${card}`, undo)
  }

  const big = (r: Pick, label: string, now = false) => (
    <button key={r} type="button" aria-pressed={now ? undefined : result === r} onClick={() => (now ? save(r as Result) : pick(r))} className={cn(PICK, result === r ? 'border-text bg-text text-bg' : 'border-line-2 text-text hover:bg-white/[0.06]')}>
      {label}
    </button>
  )

  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label="What happened?" className="grid gap-3">
        {side === 'cold' ? (
          <>
            {big('no_answer', 'No answer', true)}
            {big('owner_no', 'They said no')}
            {big('yes', 'They said yes')}
            <button type="button" aria-expanded={result === 'other'} onClick={() => pick('other')} className={cn(PICK, result === 'other' ? 'border-text bg-text text-bg' : 'border-line-2 text-text hover:bg-white/[0.06]')}>
              Something else
            </button>
          </>
        ) : (
          <>
            {big('closed', 'Closed')}
            {big('no', 'Clear no')}
            {big('dated', 'Not yet, has a date')}
            {big('undated', 'Not yet, no date')}
          </>
        )}
      </div>
      {result === 'other' && (
        <div role="group" aria-label="What kind?" className="flex flex-wrap gap-2">
          {OTHER.map(([r, label]) => (
            <Button key={r} onClick={() => ((r === 'hung_up' || r === 'front_desk') && triesOwner ? pick(r) : r === 'never_call' ? pick(r) : save(r))} className="h-11">
              {label}
            </Button>
          ))}
        </div>
      )}
      {!result && !naming && (
        <button type="button" onClick={() => setNaming(true)} className="min-h-11 self-center text-[14px] text-text-2 underline underline-offset-4 hover:text-text">
          Add the studio’s name first
        </button>
      )}
      {(result || naming) && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Which studio? (you can skip this)">
            <Input list={list} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} className="h-11 !text-[16px]" />
          </Field>
          {name.trim() && (
            <Field label="Owner’s name, if you got it">
              <Input value={owner || studio?.owner || ''} maxLength={120} onChange={(e) => setOwner(e.target.value)} className="h-11 !text-[16px]" />
            </Field>
          )}
          <datalist id={list}>
            {studios.filter((s) => !s.neverCall).map((s) => (
              <option key={s.id} value={s.name} />
            ))}
          </datalist>
        </div>
      )}

      {detail && (
        <div className="flex flex-col gap-4 rounded-[16px] bg-white/[0.04] p-4">
          {wantsWords && (
            <>
              <Voice label="what they said" small>
                <Field label="What did they say? In their words.">
                  <textarea autoFocus rows={2} value={words} maxLength={300} onChange={(e) => setWords(e.target.value.replace(/\n/g, ' '))} className={cn(AREA, '!text-[16px]')} style={GROW} />
                </Field>
              </Voice>
              {['owner_no', 'no', 'undated', 'dated'].includes(detail) && words.trim() && <p className="text-[13px] text-text-2">It becomes a card.</p>}
            </>
          )}
          {(needsTime || result === 'yes') && (
            <div ref={time}>
              <Field label={needsTime ? 'Day and time' : 'When do you talk next? (leave it empty if you didn’t set a time)'}>
                <Input type="datetime-local" min={localNow()} value={when} onChange={(e) => (setWhen(e.target.value), setProblem(''))} className="h-11 !text-[16px]" />
              </Field>
            </div>
          )}
          {detail === 'owner_no' && (
            <Field label="Did they give you a day to try again? (if not, skip it)">
              <Input type="date" min={dayKey(addDays(new Date(), 1))} value={when} onChange={(e) => setWhen(e.target.value)} className="h-11 !text-[16px]" />
            </Field>
          )}
          {detail === 'closed' && <YesNo label="Is the agreement signed?" value={signed} onChange={(v) => (setSigned(v), setProblem(''))} />}
          {side === 'closing' && !studio?.sampleSentAt && <YesNo label="Had they sent the free email? (skip if you’re not sure)" value={sent} onChange={setSent} />}
          {asksFix && <YesNo label={`Did you say your line? “${fix!.words}”`} value={used} onChange={setUsed} />}
          <Button variant="primary" className="h-12 !text-[15px]" onClick={(e) => {
            const area = e.currentTarget.parentElement?.querySelector('textarea')
            if (area && isListening(area)) return setProblem('Press the microphone to stop first, so nothing gets lost.')
            save(real(detail) as Result)
          }}>
            {detail === 'never_call' ? 'Never call them again' : 'Save call'}
          </Button>
        </div>
      )}
      {problem && (
        <p role="alert" className="text-[14px] text-neg">
          {problem}
        </p>
      )}
    </div>
  )
}
