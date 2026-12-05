import { motion } from 'framer-motion'
import { Plus } from 'lucide-react'
import { useMemo } from 'react'
import { Delta, Ticker } from '../../components'
import { fmtAmount } from '../../lib/actions'
import { cn } from '../../lib/cn'
import { inRange, pctChange, periodRange } from '../../lib/engine'
import { useStore } from '../../lib/store'
import { useUI } from '../../lib/ui'
import { fmtHours, minutesOf } from './data'

const BANDS = ['bg-[#2c2c2c]', 'bg-[#242424]', 'bg-[#1d1d1d]']

/** Wallet stack: one band per activity type peeking above a front "balance" card. */
export function CardStack({ className }: { className?: string }) {
  const s = useStore()
  const { openPalette, navigate } = useUI()
  const { bands, total, prev, n } = useMemo(() => {
    const r = periodRange('month')
    const cur = inRange(s.items, r.from, r.to)
    const bands = s.rules.types
      .map((t) => ({ t, v: cur.reduce((a, i) => a + (i.type === t.id ? i.amount : 0), 0) }))
      .sort((a, b) => b.v - a.v)
      .slice(0, 3)
    return { bands, total: minutesOf(cur), prev: minutesOf(inRange(s.items, r.prevFrom, r.prevTo)), n: cur.length }
  }, [s.items, s.rules.types])
  const peek = 52

  return (
    <section className={cn('relative min-w-0', className)} aria-label="This month by activity">
      <div className="relative h-full min-h-[300px]">
        {bands.map((b, k) => (
          <motion.button
            key={b.t.id}
            type="button"
            onClick={() => openPalette(`log ${b.t.id} `)}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: k * 0.06, type: 'spring', stiffness: 300, damping: 28 }}
            className={cn('absolute inset-x-0 flex h-[120px] items-start pt-4 justify-between rounded-[18px] border border-white/[0.07] px-5 text-left text-[13px]', BANDS[k])}
            style={{ top: k * peek, zIndex: k + 1 }}
            aria-label={`Log ${b.t.label}`}
          >
            <span className="font-medium text-text/90">{b.t.label}</span>
            <span className="text-text/70 tnum">{b.v ? fmtAmount(b.v, b.t.unit) : '—'}</span>
          </motion.button>
        ))}
        <div className="panel absolute inset-x-0 bottom-0 z-10 flex flex-col p-5" style={{ top: bands.length * peek }}>
          <div className="flex items-start justify-between">
            <span className="text-[13px] text-muted">{s.rules.types.length} activity types</span>
            <button type="button" onClick={() => navigate('settings')} className="text-[12.5px] text-text/80 hover:text-text">Manage</button>
          </div>
          <div className="mt-auto flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[12.5px] text-muted">Time this month{n ? ` · ${n} sessions` : ''}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                {total ? <Ticker value={total} format={fmtHours} className="text-[30px] font-semibold leading-none tracking-[-0.03em] tnum" /> : <span className="text-[30px] font-semibold leading-none text-text/40">—</span>}
                {(total > 0 || prev > 0) && <Delta value={pctChange(total, prev)} />}
              </div>
            </div>
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => openPalette('log ')}
              aria-label="Log a session"
              className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-black transition-colors hover:bg-white"
            >
              <Plus className="size-5" />
            </motion.button>
          </div>
        </div>
      </div>
    </section>
  )
}
