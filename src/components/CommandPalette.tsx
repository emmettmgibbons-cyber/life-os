import { AnimatePresence, motion } from 'framer-motion'
import { CornerDownLeft, Moon, Settings2, Plus, Search, Terminal, Trash2, UserRound, Volume2, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { fmtAmount, matchType, parseLog, useActions } from '../lib/actions'
import { SKILL_LABEL } from '../lib/progress'
import { cn } from '../lib/cn'
import { useStore } from '../lib/store'
import { useUI } from '../lib/ui'
import { NAV } from './Sidebar'

type Item = {
  id: string
  group: string
  label: string
  hint?: string
  icon: LucideIcon
  keywords?: string
  /** execute and close */
  run?: () => void
  /** put this text in the input instead of running */
  fill?: string
  disabled?: boolean
}

const EXAMPLES = ['log workout 45', 'log reading 20 pages', 'log coding 90', 'log sales 60']

type Props = { open: boolean; prefill: string; onClose: () => void; openId: number }

export function CommandPalette({ open, prefill, onClose, openId }: Props) {
  return <AnimatePresence>{open && <PaletteBody key={openId} prefill={prefill} onClose={onClose} />}</AnimatePresence>
}

/** Mounted fresh on every open, so state starts from `prefill` with no reset effect racing the keyboard. */
function PaletteBody({ prefill, onClose }: Pick<Props, 'prefill' | 'onClose'>) {
  const [q, setQ] = useState(prefill)
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const actions = useActions()
  const { settings, rules } = useStore()
  const { navigate } = useUI()

  const items = useMemo<Item[]>(() => {
    const query = q.trim().toLowerCase()
    const out: Item[] = []

    const rename = q.trim().match(/^name\s+(.+)$/i)
    const parsed = rename ? null : parseLog(query)
    if (rename) {
      out.push({ id: 'rename', group: 'Profile', label: `Set name to “${rename[1].trim()}”`, icon: UserRound, run: () => actions.rename(rename[1]) })
    } else if (parsed) {
      const t = matchType(rules.types, parsed.type)
      const unit = t?.unit ?? 'minutes'
      out.push({
        id: 'log',
        group: 'Commit',
        label: `Log ${t?.label ?? parsed.type} · ${fmtAmount(parsed.amount, unit)}${parsed.note ? ` · “${parsed.note}”` : ''}`,
        hint: t ? `+${Math.round(parsed.amount * t.xpPerUnit)}xp · ${SKILL_LABEL[t.skill]}` : 'new type',
        icon: Plus,
        run: () => actions.log({ type: parsed.type, amount: parsed.amount, note: parsed.note }),
      })
    } else if (/^log\b/.test(query)) {
      out.push({
        id: 'log-usage',
        group: 'Commit',
        label: 'log <type> <amount> [unit] [note]',
        hint: 'e.g. log workout 45',
        icon: Terminal,
        disabled: true,
      })
    }

    const nav: Item[] = [
      ...NAV.map((n) => ({
        id: `go-${n.id}`,
        group: 'Navigate',
        label: `Go to ${n.label}`,
        icon: n.icon,
        keywords: n.id,
        run: () => navigate(n.id),
      })),
      { id: 'go-settings', group: 'Navigate', label: 'Open settings', icon: Settings2, keywords: 'xp rules rates types export import', run: () => navigate('settings') },
      { id: 'go-kit', group: 'Navigate', label: 'Open design kit', icon: Terminal, keywords: 'components system ui', run: () => navigate('kit') },
    ]
    const sys: Item[] = [
      {
        id: 'night',
        group: 'System',
        label: settings.nightShift ? 'Disable Night Shift' : 'Enable Night Shift',
        icon: Moon,
        keywords: 'dark amber warm theme',
        run: actions.toggleNightShift,
      },
      {
        id: 'sound',
        group: 'System',
        label: settings.sound ? 'Mute sounds' : 'Unmute sounds',
        icon: Volume2,
        keywords: 'audio click volume',
        run: actions.toggleSound,
      },
      { id: 'wipe', group: 'System', label: 'Wipe all data', icon: Trash2, keywords: 'reset clear delete', run: actions.wipe },
      { id: 'name', group: 'System', label: 'Rename… (type “name Alex”)', icon: UserRound, keywords: 'profile user', fill: 'name ' },
    ]
    const tries: Item[] = EXAMPLES.map((e) => ({ id: e, group: 'Try', label: e, icon: Terminal, fill: e }))

    const match = (i: Item) => !query || `${i.label} ${i.keywords ?? ''}`.toLowerCase().includes(query)
    if (!query) out.push(...tries)
    out.push(...nav.filter(match), ...sys.filter(match))
    return out
  }, [q, actions, navigate, settings.nightShift, settings.sound, rules])

  const selectable = items.filter((i) => !i.disabled)
  const current = selectable[Math.min(active, selectable.length - 1)]

  const exec = (item?: Item) => {
    if (!item || item.disabled) return
    if (item.fill) {
      setQ(item.fill)
      setActive(0)
      inputRef.current?.focus()
      return
    }
    item.run?.()
    onClose()
  }

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => (a + 1) % Math.max(1, selectable.length))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => (a - 1 + selectable.length) % Math.max(1, selectable.length))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      exec(current)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    }
  }

  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active])

  let lastGroup = ''

  return (
        <motion.div
          className="fixed inset-0 z-[80] flex items-start justify-center bg-black/55 px-3 pt-[12vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            role="dialog"
            aria-label="Command palette"
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 520, damping: 34 }}
            className="glass w-full max-w-xl overflow-hidden !bg-[rgba(14,14,16,0.72)] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9),0_0_0_1px_rgb(var(--accent-rgb)/0.05),inset_0_1px_0_rgba(255,255,255,0.1)]"
          >
            <div className="flex items-center gap-3 border-b border-white/[0.06] px-4">
              <Search className="size-4 shrink-0 text-muted" />
              <input
                ref={inputRef}
                autoFocus
                value={q}
                onChange={(e) => {
                  setQ(e.target.value)
                  setActive(0)
                }}
                onKeyDown={onKey}
                placeholder="Jump to a page or log anything…"
                spellCheck={false}
                autoComplete="off"
                className="h-14 w-full bg-transparent text-[15px] text-text placeholder:text-muted/70 focus:outline-none"
                aria-activedescendant={current?.id}
              />
              <kbd className="label shrink-0 rounded border border-white/10 px-1.5 py-0.5 !text-[9px]">ESC</kbd>
            </div>

            <div ref={listRef} role="listbox" className="no-scrollbar max-h-[min(380px,55vh)] overflow-y-auto p-2">
              {items.length === 0 && <p className="px-3 py-6 text-center font-mono text-xs text-muted">No match. Try “log workout 45”.</p>}
              {items.map((item) => {
                const showGroup = item.group !== lastGroup
                lastGroup = item.group
                const isActive = item === current
                const Icon = item.icon
                return (
                  <div key={item.id}>
                    {showGroup && <p className="label px-3 pb-1.5 pt-3 !text-[9.5px]">// {item.group}</p>}
                    <button
                      id={item.id}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      aria-disabled={item.disabled}
                      data-active={isActive}
                      onMouseEnter={() => !item.disabled && setActive(selectable.indexOf(item))}
                      onClick={() => exec(item)}
                      className={cn(
                        'relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors',
                        item.disabled ? 'cursor-default text-muted' : isActive ? 'text-text' : 'text-text/75',
                      )}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="palette-active"
                          transition={{ type: 'spring', stiffness: 600, damping: 40 }}
                          className="absolute inset-0 rounded-xl border border-white/[0.07] bg-white/[0.05]"
                        />
                      )}
                      <Icon className={cn('relative size-4 shrink-0', isActive && item.id === 'log' ? 'text-accent' : 'text-muted')} />
                      <span className={cn('relative truncate', (item.group === 'Try' || item.disabled) && 'font-mono text-[13px]')}>{item.label}</span>
                      {item.hint && <span className="relative ml-auto shrink-0 font-mono text-xs text-accent">{item.hint}</span>}
                      {isActive && !item.hint && <CornerDownLeft className="relative ml-auto size-3.5 shrink-0 text-muted" />}
                    </button>
                  </div>
                )
              })}
            </div>

            <div className="label flex items-center gap-4 border-t border-white/[0.06] px-4 py-2.5 !text-[9.5px]">
              <span>↵ run</span>
              <span>↑↓ move</span>
              <span className="ml-auto">log &lt;thing&gt; &lt;min&gt;</span>
            </div>
          </motion.div>
        </motion.div>
  )
}
