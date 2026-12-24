import { useState } from 'react'
import { hrefFor } from '../hooks/useHashRoute'
import { useLevel } from '../hooks/useLevel'
import { partsOf, type Framework, type Level } from '../lib/book'
import { cn } from '../lib/cn'
import { useBook } from '../lib/store'
import { Button, Quiet, Segmented } from '../ui'
import { Column, Title } from './bare'
import { asTalk, asTips, Back, withBlanks } from './parts'
import { ReplyRow, Reveal } from './Pushback'

/** One script, one part at a time, in type you can read while talking. */
export function FrameworkRead({ framework: f }: { framework: Framework }) {
  const { view: book } = useBook()
  const [at, setAt] = useState(0)
  const { level: saved, setLevel, written } = useLevel(f.id)
  const level = written.some((l) => l.value === saved) ? saved : written[0]?.value
  const parts = partsOf(book, f.id, level)
  const i = Math.min(at, Math.max(0, parts.length - 1))
  const part = parts[i]
  const words = part?.say && <p className="mt-3 whitespace-pre-wrap break-words text-[18px] leading-[1.55] text-text">{withBlanks(part.say)}</p>
  const example = part?.example && (
    <div className="mt-4 rounded-[16px] bg-paper p-4 text-ink">
      <p className="text-[12px] text-ink/70">Example{f.example && `: ${f.example}`}</p>
      <div className="mt-1 whitespace-pre-wrap break-words text-[17px] leading-[1.5]">{asTalk(part.example)}</div>
    </div>
  )
  const tip = part?.tip && <div className="mt-4 whitespace-pre-wrap break-words text-[14px] leading-relaxed text-text-2">{asTips(part.tip)}</div>
  return (
    <Column className="max-w-[720px]">
      <div className="grid gap-1">
        <div className="flex items-center justify-between">
          <Back to={{ page: 'frameworks' }}>Scripts</Back>
          <a href={hrefFor({ page: 'framework', id: f.id, area: 'edit' })} className="inline-flex min-h-11 items-center text-[14px] text-text-2 hover:text-text">
            Change it
          </a>
        </div>
        <Title>{f.name}</Title>
      </div>
      {written.length > 1 && (
        <Segmented big id="call-level" label="Level" value={String(level)} onChange={(v) => (setLevel(Number(v) as Level), setAt(0))} options={written.map((l) => ({ value: String(l.value), label: l.label }))} />
      )}
      {!part ? (
        <Quiet title="Nothing in here yet">Tap “Change it” to write the first part.</Quiet>
      ) : (
        <section aria-label="Script" className="panel flex flex-col p-5">
          <ol className="flex gap-1.5">
            {parts.map((p, k) => (
              <li key={p.id} className="flex-1">
                <button type="button" aria-current={k === i ? 'step' : undefined} aria-label={`Part ${k + 1}: ${p.title}`} onClick={() => setAt(k)} className="flex min-h-11 w-full items-center">
                  <span aria-hidden className={cn('block h-1.5 w-full rounded-full', k <= i ? 'bg-paper' : 'bg-white/10')} />
                </button>
              </li>
            ))}
          </ol>
          <div className="mt-2 flex min-w-0 flex-col">
            <div className="min-h-[220px]" aria-live="polite">
              <h3 className="text-[14px] text-text-2">{part.title}</h3>
              {part.goal && <p className="mt-1 text-[15px] text-text-2">{part.goal}</p>}
              {/* the higher the level, the less it shows until you ask */}
              {level === 4 ? (part.say || part.tip) && <Reveal key={`w${part.id}`} label="Show the words">{words}{tip}</Reveal> : words}
              {part.example && (level >= 3 ? <Reveal key={`e${part.id}`} label="Show the example">{example}</Reveal> : example)}
              {level < 4 && tip}
              {part.replies.length > 0 && (
                <div key={part.id} className="mt-5 grid items-start gap-1.5">
                  {part.replies.map((r, k) => (
                    <ReplyRow key={k} {...r} />
                  ))}
                </div>
              )}
              {!part.say && !part.goal && !part.example && !part.tip && !part.replies.length && <p className="mt-2 text-[14px] text-muted">Nothing written here yet.</p>}
            </div>
            <div className="mt-6 grid grid-cols-2 gap-2.5">
              <Button className="h-12 !rounded-full !text-[15px]" disabled={i === 0} onClick={() => setAt(i - 1)}>
                Back
              </Button>
              <Button variant="primary" className="h-12 !rounded-full !text-[15px]" onClick={() => setAt(i + 1 < parts.length ? i + 1 : 0)}>
                {i + 1 < parts.length ? 'Next' : 'Start over'}
              </Button>
            </div>
          </div>
        </section>
      )}
    </Column>
  )
}
