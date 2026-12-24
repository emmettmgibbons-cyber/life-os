import { cn } from '../lib/cn'
import { useLog } from '../lib/log'
import { KINDS, mixUp, ORDER, progress } from '../lib/pushback'
import { curl, kindColor } from './kinds'

/** Which kinds work on lines you had never heard. Not how many cards you remember. */
export function Piles({ className }: { className?: string }) {
  const { tries } = useLog()
  const p = progress(tries)
  const mix = mixUp(tries)
  return (
    <section aria-label="Kinds you can handle" className={cn('panel p-5', className)}>
      <h2 className="text-[15px] text-text">Kinds you can handle</h2>
      <p className="mt-1 text-[13px] leading-relaxed text-text-2">A kind counts when it works on lines you haven’t heard before.</p>
      <ul className="mt-3">
        {ORDER.map((k) => (
          <li key={k} className="grid grid-cols-[36px_1fr_auto] items-center gap-3.5 border-t border-line py-2.5" style={kindColor(k)}>
            <span aria-hidden className="relative h-[38px]">
              {p[k].right ? (
                Array.from({ length: p[k].right }, (_, i) => <i key={i} className="absolute left-0 h-[22px] w-9 rounded-[6px] bg-(--k) shadow-[0_-1px_0_rgb(0_0_0/0.4)]" style={{ top: i * 4 }} />)
              ) : (
                <i className="absolute left-0 top-2 h-[22px] w-9 rounded-[6px] border border-line-2" />
              )}
            </span>
            <span className="text-[14px] text-text">{KINDS[k].name}</span>
            <span className={cn('text-right text-[13px]', p[k].known ? 'text-text' : 'text-text-2')}>{p[k].known ? 'You have this one' : p[k].fresh ? `${p[k].right} of ${p[k].of} new lines` : p[k].tried ? 'No new lines yet' : 'Not started'}</span>
          </li>
        ))}
      </ul>
      {mix && (
        <div className="mt-1 border-t border-line pt-4">
          <p className="text-[14px] text-text">
            You hear {KINDS[mix.heard].name} and think {KINDS[mix.thought].name}.
          </p>
          <p className="mt-0.5 text-[13px] text-text-2">{curl(KINDS[mix.heard].under)}</p>
        </div>
      )}
    </section>
  )
}
