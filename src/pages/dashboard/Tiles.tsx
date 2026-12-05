import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { useMemo } from 'react'
import { cn } from '../../lib/cn'
import { useStore } from '../../lib/store'
import { typeIcon } from '../../lib/typeMeta'
import { useUI } from '../../lib/ui'
import { partOfDay, PASTELS } from './kit'

/** Claude Console "Models" row: pastel illustration tiles, the only big color on the page. */
export function ActivityTiles() {
  const s = useStore()
  const { navigate, openPalette } = useUI()
  const reduce = useReducedMotion()
  const info = useMemo(() => {
    const counts = s.rules.types.map((t) => s.items.filter((i) => i.type === t.id))
    const top = Math.max(0, ...counts.map((c) => c.length))
    return s.rules.types.map((t, k) => {
      const its = counts[k]
      const tags: string[] = []
      if (its.length && its.length === top) tags.push('Most logged')
      tags.push(t.unit[0].toUpperCase() + t.unit.slice(1))
      const pod = partOfDay(its)
      tags.push(pod ?? 'No entries yet')
      return { t, tags }
    })
  }, [s.items, s.rules.types])

  return (
    <section className="flex flex-col gap-4 pt-2" aria-labelledby="tiles-h">
      <div className="flex items-center justify-between">
        <h2 id="tiles-h" className="text-[17px] font-medium tracking-[-0.01em]">Your activities</h2>
        <button type="button" onClick={() => navigate('log')} className="inline-flex items-center gap-1 text-[13px] font-medium text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent">
          Compare <ArrowRight className="size-3.5" />
        </button>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {info.map(({ t, tags }, k) => {
          const Icon = typeIcon(t.id)
          return (
            <motion.button
              key={t.id}
              type="button"
              onClick={() => openPalette(`log ${t.id} `)}
              aria-label={`Log ${t.label}`}
              whileHover={reduce ? undefined : { y: -2 }}
              transition={{ type: 'spring', stiffness: 300, damping: 25 }}
              className="panel panel-hover group flex flex-col overflow-hidden text-left"
            >
              <span className={cn('grid h-[132px] place-items-center', PASTELS[k % PASTELS.length])}>
                <Icon className="size-14 text-black/75" strokeWidth={1.1} />
              </span>
              <span className="flex flex-1 flex-col gap-3 p-5">
                <span className="flex items-center gap-2">
                  <span className="truncate text-[16px] font-medium text-text" title={t.label}>{t.label}</span>
                  {!t.builtin && <span className="rounded-full bg-accent/[0.12] px-2 py-0.5 text-[11px] font-medium text-accent">New</span>}
                </span>
                <span className="flex flex-wrap gap-1.5">
                  {tags.map((g) => (
                    <span key={g} className="rounded-full bg-surface-3 px-2.5 py-1 text-[12px] text-text/75">{g}</span>
                  ))}
                </span>
              </span>
            </motion.button>
          )
        })}
      </div>
    </section>
  )
}
