import { AnimatePresence, motion } from 'framer-motion'
import { Ellipsis, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '../lib/cn'

export type NavLink<T extends string> = { id: T; label: string; icon: LucideIcon }

/** Top bar on wide screens. On a phone the pages move to a bar at the bottom, within thumb's reach. */
export function Nav<T extends string>({ links, active, onNavigate, middle, menu }: { links: NavLink<T>[]; active: string; onNavigate: (id: T) => void; middle?: ReactNode; menu?: ReactNode }) {
  return (
    <>
      <header className="glass-bar fixed inset-x-0 top-0 z-40 border-b border-line">
        <div className="mx-auto grid h-[var(--nav-h)] max-w-[calc(var(--page-max)+2*var(--page-x))] grid-cols-[1fr_auto] content-center items-center gap-x-6 gap-y-2.5 px-[var(--page-x)] sm:grid-cols-[1fr_auto_1fr]">
          <button type="button" onClick={() => onNavigate(links[0].id)} className="flex items-center gap-2.5 justify-self-start text-[14px] font-medium text-text" aria-label="Life OS home">
            <span aria-hidden className="relative h-[18px] w-[20px]">
              <span className="absolute inset-x-0 top-0 h-3 rounded-[4px] bg-card-1" />
              <span className="absolute inset-x-0 top-[3.5px] h-3 rounded-[4px] bg-card-2" />
              <span className="absolute inset-x-0 top-[7px] h-[11px] rounded-[4px] bg-paper" />
            </span>
            Life OS
          </button>
          <div className="max-sm:order-last max-sm:col-span-2">{middle}</div>
          <div className="justify-self-end">{menu}</div>
        </div>
      </header>
      <div className="mx-auto max-w-[calc(var(--page-max)+2*var(--page-x))] px-[var(--page-x)] pt-[calc(var(--nav-h)+20px)]">
          <nav aria-label="Pages" className="-ml-3 flex items-center gap-1 max-sm:hidden">
            {links.map((l) => {
              const on = l.id === active
              return (
                <button
                  key={l.id}
                  type="button"
                  aria-current={on ? 'page' : undefined}
                  onClick={() => onNavigate(l.id)}
                  className={cn('relative rounded-full px-3 py-1.5 text-[13px] transition-colors', on ? 'text-text' : 'text-muted hover:text-text-2')}
                >
                  {on && <motion.span layoutId="nav-pill" transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="absolute inset-0 rounded-full bg-white/[0.07]" />}
                  <span className="relative">{l.label}</span>
                </button>
              )
            })}
          </nav>
      </div>
      <nav aria-label="Pages" className="glass-bar fixed inset-x-0 bottom-0 z-40 grid border-t border-line pb-[env(safe-area-inset-bottom)] sm:hidden" style={{ gridTemplateColumns: `repeat(${links.length}, 1fr)` }}>
        {links.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" aria-current={id === active ? 'page' : undefined} onClick={() => onNavigate(id)} className={cn('flex h-14 flex-col items-center justify-center gap-1 text-[11px]', id === active ? 'text-text' : 'text-muted')}>
            <Icon aria-hidden size={18} strokeWidth={1.6} />
            {label}
          </button>
        ))}
      </nav>
    </>
  )
}

export type MenuItem = { label: string; onSelect: () => void; hint?: string }

/** The small quiet menu in the corner. Opens a short glass list. */
export function Menu({ items, label = 'Menu', header }: { items: MenuItem[]; label?: string; header?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn('grid size-8 place-items-center rounded-full text-muted transition-colors hover:bg-white/[0.06] hover:text-text-2', open && 'bg-white/[0.06] text-text-2')}
      >
        <Ellipsis size={16} strokeWidth={1.5} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="glass absolute right-0 top-10 w-52 origin-top-right !rounded-[14px] !bg-[rgb(22_22_24/0.86)] p-1.5"
          >
            {header && <div className="border-b border-line px-2.5 pb-2 pt-1.5 text-[12px] text-muted">{header}</div>}
            {items.map((it) => (
              <button
                key={it.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false)
                  it.onSelect()
                }}
                className="flex h-8 w-full items-center justify-between rounded-[8px] px-2.5 text-left text-[13px] text-text-2 transition-colors hover:bg-white/[0.06] hover:text-text"
              >
                {it.label}
                {it.hint && <span className="text-[11px] text-muted">{it.hint}</span>}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
