import { useMemo, useState } from 'react'
import { addDays, planText, readPlan, type Plan as Read, type Target } from '../../lib/road'
import { useRoad } from '../../lib/roadStore'
import { Button } from '../../ui'
import { AREA } from '../parts'
import { day, longMonth, skillName, type Say } from './bits'

/** What you pasted, in case you go back to the other chat for more. */
let pasted = ''

/** One block out to Claude, the new weeks back in, and a look before anything is saved. */
export function Plan({ target, today, say, close, saved }: { target: Target; today: string; say: Say; close: () => void; saved: () => void }) {
  const { road, addWeeks } = useRoad()
  const block = useMemo(() => planText(road, target, today), [road, target, today])
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null)
  const [back, setBack] = useState(pasted)
  const [error, setError] = useState('')
  const [plan, setPlan] = useState<Read | null>(null)
  const n = target.slots.length

  if (plan)
    return (
      <section className="panel p-5 sm:p-7">
        <h1 className="text-[22px]">{plan.title}</h1>
        <p className="mt-1 text-[14px] text-text-2">Nothing is saved yet. Your old weeks stay the way they are.</p>
        {plan.skipped.length > 0 && (
          <ul className="mt-3 grid gap-1 text-[13px] text-text-2">
            {plan.skipped.map((s) => (
              <li key={s}>Left out: {s}</li>
            ))}
          </ul>
        )}
        <ol className="mt-4 divide-y divide-line border-y border-line">
          {plan.weeks.map((w) => (
            <li key={w.start} className="py-4 text-[14px] leading-relaxed">
              <p className="text-[13px] text-text-2">
                {day(w.start)} to {day(addDays(w.start, 6))}. {skillName(road, w.skill)}
              </p>
              <h2 className="mt-0.5 text-[17px] text-text">{w.title}</h2>
              <p className="mt-1 text-text">{w.learn}</p>
              <dl className="mt-2 grid gap-1 text-text-2">
                {[['Practice it', w.drill], ['Use it', road.calling ? w.use : w.practice], ['You’ve got it when', w.got_it]].map(([k, v]) => (
                  <div key={k}>
                    <dt className="inline text-text">{k}: </dt>
                    <dd className="inline">{v}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ol>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button
            variant="primary"
            className="h-11 !px-6 !text-[14px]"
            onClick={() => {
              const undo = addWeeks(target.month, plan.title, plan.weeks)
              pasted = ''
              say({ text: plan.weeks.length === 1 ? 'One new week is on your road.' : `${plan.weeks.length} new weeks are on your road.`, undo })
              saved()
            }}
          >
            {plan.weeks.length === 1 ? 'Save this week' : 'Save these weeks'}
          </Button>
          <Button variant="ghost" onClick={() => setPlan(null)} className="h-11 !text-[14px]">
            Go back
          </Button>
        </div>
      </section>
    )
  return (
    <section className="panel grid gap-6 p-5 sm:p-7">
      <header>
        <h1 className="text-[22px]">Plan {longMonth(target.month.key)}</h1>
        <p className="mt-1 text-[14px] text-text-2">
          {n === 1 ? `One week, ${day(target.slots[0])}.` : `${n} weeks, ${day(target.slots[0])} to ${day(addDays(target.slots[n - 1], 6))}.`} {target.month.title}.
        </p>
      </header>
      <div>
        <h2 className="mb-2 text-[15px]">1. Copy this and give it to Claude in another chat</h2>
        <textarea readOnly aria-label="What to give Claude" rows={7} value={block} onFocus={(e) => e.currentTarget.select()} className={AREA} />
        <div className="mt-2 flex min-h-11 items-center gap-3">
          <Button
            variant={back.trim() ? 'quiet' : 'primary'}
            className="h-11 !px-6 !text-[14px]"
            onClick={() => navigator.clipboard.writeText(block).then(() => setCopied('yes'), () => setCopied('no'))}
          >
            Copy it
          </Button>
          <span role="status" className="text-[13px] text-text-2">
            {copied === 'yes' && 'Copied.'}
            {copied === 'no' && 'That didn’t work here. Tap the box and copy it by hand.'}
          </span>
        </div>
      </div>
      <div>
        <h2 className="mb-2 text-[15px]">2. Paste what Claude gives you back</h2>
        <textarea aria-label="What Claude gave you" rows={5} value={back} onChange={(e) => (setBack((pasted = e.target.value)), setError(''))} className={AREA} />
        {error && (
          <p role="alert" ref={(e) => e?.scrollIntoView({ block: 'center' })} className="mt-2 text-[14px] text-neg">
            {error}
          </p>
        )}
        <div className="mt-2 flex gap-2">
          <Button
            variant={back.trim() ? 'primary' : 'quiet'}
            disabled={!back.trim()}
            className="h-11 !px-6 !text-[14px]"
            onClick={() => {
              const r = readPlan(back, road, target)
              if (typeof r === 'string') return setError(r)
              setPlan(r)
              window.scrollTo(0, 0)
            }}
          >
            Show me the weeks
          </Button>
          <Button variant="ghost" onClick={close} className="h-11 !text-[14px]">
            Cancel
          </Button>
        </div>
      </div>
    </section>
  )
}
