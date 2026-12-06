import { motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from '../../lib/cn'

export type PaletteItem = { group: string; code: string; label: string; run: () => void }

/** Ctrl/Cmd+K: jump to a stage or skill, switch view, or run a coach command. */
export function Palette({ items, onClose }: { items: PaletteItem[]; onClose: () => void }) {
  const [q, setQ] = useState('')
  const [pick, setPick] = useState(0)
  const list = useRef<HTMLUListElement>(null)
  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return items.filter((it) => words.every((w) => `${it.group} ${it.code} ${it.label}`.toLowerCase().includes(w))).slice(0, 60)
  }, [items, q])

  useEffect(() => setPick(0), [q])
  useEffect(() => {
    list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })
  }, [pick])

  const go = (it: PaletteItem | undefined) => {
    if (!it) return
    onClose()
    it.run()
  }

  return (
    <motion.div className="absolute inset-0 z-50 flex items-start justify-center bg-bg/60 px-4 pt-[12vh]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <motion.div
        role="dialog"
        aria-label="Command palette"
        initial={{ y: -6, scale: 0.98 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: -6, scale: 0.98 }}
        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
        className="glass w-full max-w-[520px] overflow-hidden !rounded-[16px] !bg-[rgb(22_22_24/0.86)]"
      >
        <div className="flex items-center gap-2 border-b border-line px-4">
          <span aria-hidden className="num select-none text-[13px] text-muted">
            ›
          </span>
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault()
                if (shown.length) setPick((p) => (p + (e.key === 'ArrowDown' ? 1 : shown.length - 1)) % shown.length)
              } else if (e.key === 'Enter') {
                e.preventDefault()
                go(shown[pick])
              }
            }}
            placeholder="Jump to a stage or skill, or run a command"
            aria-label="Search commands"
            role="combobox"
            aria-expanded
            aria-controls="palette-list"
            className="h-11 min-w-0 flex-1 bg-transparent text-[13px] text-text outline-none placeholder:text-muted"
          />
          <span className="num text-[11px] text-muted">esc</span>
        </div>
        <ul id="palette-list" ref={list} role="listbox" className="thin-scroll max-h-[320px] overflow-y-auto p-1.5">
          {shown.map((it, i) => (
            <li key={`${it.group}:${it.code}`} role="option" aria-selected={i === pick}>
              <button type="button" onClick={() => go(it)} onMouseMove={() => setPick(i)} className={cn('flex h-8 w-full items-center gap-3 rounded-[8px] px-2.5 text-left transition-colors', i === pick ? 'bg-white/[0.06]' : '')}>
                <span className="w-10 shrink-0 text-[11px] text-muted">{it.group}</span>
                <span className={cn('num min-w-0 truncate text-[12px]', i === pick ? 'text-text' : 'text-text-2')}>{it.code}</span>
                <span className="ml-auto shrink-0 truncate text-[12px] text-muted">{it.label}</span>
              </button>
            </li>
          ))}
          {shown.length === 0 && <li className="px-2.5 py-3 text-[12px] text-muted">Nothing matches.</li>}
        </ul>
      </motion.div>
    </motion.div>
  )
}
