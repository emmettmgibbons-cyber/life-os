import { motion } from 'framer-motion'
import { Plus } from 'lucide-react'
import { useMemo } from 'react'
import { Ticker } from '../../components'
import { fmtAmount } from '../../lib/actions'
import { cn } from '../../lib/cn'
import { inRange, pctChange, periodRange } from '../../lib/engine'
import { useStore } from '../../lib/store'
import { useUI } from '../../lib/ui'
import { fmtHours, minutesOf } from './data'

const fmtDelta = (d: number | null) => (d === null ? 'new' : `${d > 0 ? '+' : ''}${d}%`)

const BANDS = ['bg-[#7d9bf4]', 'bg-[#f2a35e]', 'bg-[#c3a3ef]']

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
  const peek = 46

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
            className={cn('absolute inset-x-0 flex h-[120px] items-start justify-between rounded-[22px] px-5 pt-3.5 text-left text-[12.5px] font-medium text-white shadow-[0_-6px_16px_-8px_rgba(0,0,0,0.5)]', BANDS[k])}
            style={{ top: k * peek, zIndex: k + 1 }}
            aria-label={`Log ${b.t.label}`}
          >
            <span>{b.t.label}</span>
            <span className="tnum">{b.v ? fmtAmount(b.v, b.t.unit) : '—'}</span>
          </motion.button>
        ))}
        <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col rounded-[22px] bg-[#f4f4f6] p-5 text-[#111] shadow-[0_-8px_20px_-10px_rgba(0,0,0,0.6)]" style={{ top: bands.length * peek }}>
          <div className="flex items-start justify-between">
            <span className="text-[12.5px] text-black/60">{s.rules.types.length} activity types</span>
            <button type="button" onClick={() => navigate('settings')} className="text-[12px] font-medium text-black/60 hover:text-black">Manage</button>
          </div>
          <div className="mt-auto">
            <p className="flex items-center gap-1.5 text-[12px] text-black/55">
              Time this month{n ? ` · ${n} sessions` : ''}
              {(total > 0 || prev > 0) && <span className={cn('font-medium', total >= prev ? 'text-[#16a34a]' : 'text-[#dc2626]')}>{fmtDelta(pctChange(total, prev))}</span>}
            </p>
            {total ? <Ticker value={total} format={fmtHours} className="mt-1 block text-[30px] font-semibold leading-none tracking-[-0.03em] tnum" /> : <span className="mt-1 block text-[30px] font-semibold leading-none text-black/30">—</span>}
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => openPalette('log ')}
            aria-label="Log a session"
            className="absolute -right-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-[#6f8ff0] text-white shadow-[0_6px_14px_-4px_rgba(0,0,0,0.5)] ring-4 ring-black transition-colors hover:bg-[#5f80e6]"
          >
            <Plus className="size-5" />
          </motion.button>
        </div>
      </div>
    </section>
  )
}
