import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Delta, GlassCard, HeadLink, Ticker } from '../../components'
import { fmtAmount } from '../../lib/actions'
import { cn } from '../../lib/cn'
import { inRange, pctChange, periodRange } from '../../lib/engine'
import { useStore } from '../../lib/store'
import { typeIcon } from '../../lib/typeMeta'
import { useUI } from '../../lib/ui'

/** Stacked "bank cards": one per activity type with this month's total. Click the stack to cycle. */
export function TypeCards({ className }: { className?: string }) {
  const s = useStore()
  const { navigate } = useUI()
  const [idx, setIdx] = useState(0)
  const cards = useMemo(() => {
    const r = periodRange('month')
    const cur = inRange(s.items, r.from, r.to)
    const prev = inRange(s.items, r.prevFrom, r.prevTo)
    return s.rules.types.map((t) => {
      const sum = (xs: typeof cur) => xs.reduce((a, i) => a + (i.type === t.id ? i.amount : 0), 0)
      const n = cur.filter((i) => i.type === t.id).length
      return { t, total: sum(cur), prev: sum(prev), n }
    })
  }, [s.items, s.rules.types])
  if (!cards.length) return null
  const order = cards.map((_, k) => cards[(idx + k) % cards.length]).slice(0, 3)

  return (
    <GlassCard title="My activity" meta={<HeadLink onClick={() => navigate('settings')}>Manage <ArrowRight className="size-3" /></HeadLink>} padding="lg" static className={className}>
      <button type="button" aria-label="Next card" onClick={() => setIdx((i) => (i + 1) % cards.length)} className="relative mt-6 block h-[226px] w-full text-left">
        <AnimatePresence initial={false}>
          {order.map((c, k) => {
            const Icon = typeIcon(c.t.id)
            return (
              <motion.div
                key={c.t.id}
                layout
                initial={{ opacity: 0, y: 30, scale: 0.9 }}
                animate={{ opacity: 1 - k * 0.3, y: k * -16, scale: 1 - k * 0.06 }}
                style={{ transformOrigin: 'top center', zIndex: 3 - k }}
                exit={{ opacity: 0, y: 40, scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                className={cn(
                  'absolute inset-x-0 bottom-0 h-[190px] overflow-hidden rounded-[22px] border p-5',
                  k === 0
                    ? 'border-white/[0.12] bg-[linear-gradient(140deg,#1c1c1f_0%,#0f0f11_55%,#070708_100%)] shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.08)]'
                    : 'border-white/[0.12] bg-[linear-gradient(140deg,#2a2a2e,#151517)]',
                )}
              >
                {k === 0 && (
                  <>
                    <span className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-[radial-gradient(circle,rgb(var(--accent-rgb)/0.22),transparent_65%)]" />
                    <span className="pointer-events-none absolute -bottom-24 left-10 size-56 rounded-full border border-white/[0.05]" />
                    <span className="pointer-events-none absolute -bottom-32 left-24 size-64 rounded-full border border-white/[0.04]" />
                    <div className="relative flex h-full flex-col">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2 text-[13px] font-medium text-text">
                          <span className="grid size-7 place-items-center rounded-full bg-white/[0.08]"><Icon className="size-3.5" /></span>
                          {c.t.label}
                        </span>
                        <span className="label !text-[9.5px]">THIS MONTH</span>
                      </div>
                      <p className="mt-auto text-[11.5px] text-muted">Total {c.t.unit}</p>
                      <div className="mt-1 flex items-end justify-between gap-2">
                        <Ticker value={c.total} format={(v) => fmtAmount(Math.round(v), c.t.unit)} className="font-mono text-[1.9rem] font-semibold leading-none tracking-[-0.03em] text-text" />
                        <Delta value={pctChange(c.total, c.prev)} />
                      </div>
                      <div className="mt-3 flex items-center justify-between font-mono text-[11px] text-muted">
                        <span>{c.n} {c.n === 1 ? 'session' : 'sessions'}</span>
                        <span>•••• {c.t.id.slice(0, 4).toUpperCase()}</span>
                      </div>
                    </div>
                  </>
                )}
              </motion.div>
            )
          })}
        </AnimatePresence>
      </button>
      <div className="mt-4 flex justify-center gap-1.5">
        {cards.map((c, k) => (
          <button key={c.t.id} type="button" aria-label={c.t.label} onClick={() => setIdx(k)} className={cn('h-1.5 rounded-full transition-all', k === idx ? 'w-5 bg-accent' : 'w-1.5 bg-white/20 hover:bg-white/40')} />
        ))}
      </div>
    </GlassCard>
  )
}
