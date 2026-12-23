import { go, hrefFor } from '../hooks/useHashRoute'
import type { Framework } from '../lib/funnel'
import { useNotes } from '../lib/notes'
import { Button, Quiet } from '../ui'

/** Well-known starting points. Nothing is added until you pick one, and then it is yours to rewrite. */
const EXAMPLES: Omit<Framework, 'id'>[] = [
  { name: 'LAER', description: 'For any objection: understand it before you answer it.', steps: ['Listen: let them finish', 'Acknowledge: show you heard the concern', 'Explore: ask what is behind it', 'Respond: answer that, then check it helped'] },
  { name: 'Feel, felt, found', description: 'For doubt: someone like them had the same worry. Only use true stories.', steps: ['Feel: “I understand how you feel”', 'Felt: “Others have felt the same”', 'Found: “What they found was…”'] },
  { name: 'Isolate, then answer', description: 'For price and “let me think about it”: find the one real blocker.', steps: ['Agree that it is fair to raise', 'Ask: “Is that the only thing holding you back?”', 'Answer that one thing', 'Ask for the yes again'] },
]

export function Frameworks() {
  const api = useNotes()
  const { funnel, hasFrameworks } = api
  const spare = EXAMPLES.filter((e) => !funnel.frameworks.some((f) => f.name === e.name))

  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="text-[22px] text-text">Frameworks</h1>
        <p className="mt-1 text-[14px] text-muted">Write a framework once, then use it on any objection.</p>
      </header>

      {!hasFrameworks ? (
        <div className="panel p-5 text-[14px] leading-relaxed text-text-2">
          <p className="text-text">One step left to turn frameworks on</p>
          <p className="mt-1.5">
            In Supabase, open SQL Editor, paste the file <span className="num break-all text-[13px]">supabase/migrations/2026-12-23_frameworks.sql</span> from this project, press Run, then reload. Everything else already works.
          </p>
        </div>
      ) : (
        <>
          {funnel.frameworks.length ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {funnel.frameworks.map((x) => {
                const used = funnel.skills.filter((s) => s.framework_id === x.id)
                return (
                  <a key={x.id} href={hrefFor({ page: 'framework', id: x.id })} className="glass glass-hover flex min-h-[148px] flex-col p-5">
                    <h2 className="text-[16px] text-text">{x.name}</h2>
                    <ol className="mt-2 flex flex-col gap-1 text-[14px] leading-relaxed text-text-2">
                      {x.steps.slice(0, 5).map((s, i) => (
                        <li key={i} className="flex gap-2.5">
                          <span aria-hidden className="num text-muted">
                            {i + 1}
                          </span>
                          <span className="line-clamp-1 min-w-0">{s}</span>
                        </li>
                      ))}
                    </ol>
                    <p className="mt-auto pt-4 text-[12px] text-muted">{used.length ? `Used on ${used.map((s) => s.name).join(', ')}` : 'Not used yet'}</p>
                  </a>
                )
              })}
            </div>
          ) : (
            <Quiet title="No frameworks yet">Press Add to write your own, or start from one below.</Quiet>
          )}
          {spare.length > 0 && (
            <section>
              <h2 className="mb-3 text-[16px] text-text">Start from a common one</h2>
              <ul className="panel overflow-hidden">
                {spare.map((e) => (
                  <li key={e.name} className="flex items-center gap-4 border-b border-line px-5 py-3.5 last:border-0">
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] text-text">{e.name}</p>
                      <p className="mt-0.5 text-[13px] leading-relaxed text-muted">{e.description}</p>
                    </div>
                    <Button
                      aria-label={`Add ${e.name}`}
                      onClick={() => {
                        const added = api.addFramework(e)
                        if (added) go({ page: 'framework', id: added.id })
                      }}
                    >
                      Add
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  )
}
