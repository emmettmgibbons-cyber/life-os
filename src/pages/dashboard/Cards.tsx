import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Delta, Ticker } from '../../components'
import { fmtAmount } from '../../lib/actions'
import { cn } from '../../lib/cn'
import { inRange, pctChange, periodRange } from '../../lib/engine'
import { useStore } from '../../lib/store'
import { typeIcon } from '../../lib/typeMeta'
import { useUI } from '../../lib/ui'
import { Card, TextLink } from './kit'

/** Fintech card stack: one card per activity type with this month's total. Click to cycle. */
export function CardStack({ className }: { className?: string }) {
  const s = useStore()
  const { navigate } = useUI()
  const [idx, setIdx] = useState(0)
  const cards = useMemo(() => {
    const r = periodRange('month')
    const cur = inRange(s.items, r.from, r.to)
    const prev = inRange(s.items, r.prevFrom, r.prevTo)
    return s.rules.types.map((t) => {
      const mine = cur.filter((i) => i.type === t.id)
      return { t, total: mine.reduce((a, i) => a + i.amount, 0), prev: prev.reduce((a, i) => a + (i.type === t.id ? i.amount : 0), 0), n: mine.length }
    })
  }, [s.items, s.rules.types])
  if (!cards.length) return null
  const i0 = idx % cards.length
  const order = cards.map((_, k) => cards[(i0 + k) % cards.length]).slice(0, 3)
  const next = () => setIdx((i) => (i + 1) % cards.length)

  return (
    <Card title="My activity" meta={<TextLink onClick={() => navigate('settings')}>Manage <ArrowRight className="size-3.5" /></TextLink>} className={cn('flex flex-col', className)}>
      <div className="flex flex-1 flex-col justify-center">
        <button type="button" aria-label={`${order[0].t.label}: show next card`} onClick={next} disabled={cards.length < 2} className="relative mx-auto block h-[232px] w-full max-w-[400px] text-left">
          <AnimatePresence initial={false}>
            {order.map((c, k) => {
              const Icon = typeIcon(c.t.id)
              return (
                <motion.div
                  key={c.t.id}
                  initial={{ opacity: 0, y: 24, scale: 0.96 }}
                  animate={{ opacity: k === 0 ? 1 : 1 - k * 0.35, y: k * -14, scale: 1 - k * 0.04 }}
                  exit={{ opacity: 0, y: 40 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                  style={{ transformOrigin: 'top center', zIndex: 3 - k }}
                  className={cn(
                    'absolute inset-x-0 bottom-0 h-[196px] overflow-hidden rounded-[18px] border p-5',
                    k === 0 ? 'border-white/[0.12] bg-[linear-gradient(140deg,#1c1c1f_0%,#0f0f11_55%,#070708_100%)] shadow-[0_18px_24px_-16px_rgba(0,0,0,0.9)]' : 'border-white/[0.1] bg-[linear-gradient(140deg,#26262a,#141416)]',
                  )}
                >
                  {k === 0 && (
                    <>
                      <span className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-[radial-gradient(circle,rgb(var(--accent-rgb)/0.2),transparent_65%)]" />
                      <span className="pointer-events-none absolute -bottom-24 left-10 size-56 rounded-full border border-white/[0.05]" />
                      <span className="pointer-events-none absolute -bottom-32 left-24 size-64 rounded-full border border-white/[0.04]" />
                      <div className="relative flex h-full flex-col">
                        <div className="flex items-center justify-between">
                          <span className="flex min-w-0 items-center gap-2 text-[13.5px] font-medium text-text">
                            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white/[0.08]"><Icon className="size-3.5" /></span>
                            <span className="truncate" title={c.t.label}>{c.t.label}</span>
                          </span>
                          <span className="font-mono text-[10px] tracking-[0.14em] text-muted">THIS MONTH</span>
                        </div>
                        <div className="mt-auto flex items-end justify-between gap-2">
                          {c.total ? (
                            <Ticker value={c.total} format={(v) => fmtAmount(Math.round(v), c.t.unit)} className="text-[34px] font-semibold leading-none tracking-[-0.03em] text-text tnum" />
                          ) : (
                            <span className="text-[34px] font-semibold leading-none text-text/40">—</span>
                          )}
                          {(c.total > 0 || c.prev > 0) && <Delta value={pctChange(c.total, c.prev)} />}
                        </div>
                        <div className="mt-3 flex items-center justify-between font-mono text-[11px] text-muted">
                          <span>{c.n ? `${c.n} ${c.n === 1 ? 'session' : 'sessions'}` : 'Nothing this month'}</span>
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
        {cards.length > 1 && (
          <div className="mt-5 flex justify-center gap-1.5">
            {cards.map((c, k) => (
              <button key={c.t.id} type="button" aria-label={`Show ${c.t.label}`} aria-current={k === i0} onClick={() => setIdx(k)} className={cn('h-1.5 rounded-full transition-all duration-300', k === i0 ? 'w-5 bg-accent' : 'w-1.5 bg-white/20 hover:bg-white/40')} />
            ))}
          </div>
        )}
      </div>
    </Card>
  )
}
