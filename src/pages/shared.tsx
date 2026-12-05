import { motion } from 'framer-motion'
import { RotateCcw } from 'lucide-react'
import type { LogEntry } from '../lib/store'
import { formatClock } from '../lib/time'

export const EMPTY_COPY = 'No commits yet. Get to work.'

export function EmptyState({ children = EMPTY_COPY }: { children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
      <span className="font-mono text-xs text-muted/60">$ git log</span>
      <p className="font-mono text-sm text-muted">{children}</p>
    </div>
  )
}

/** One commit row: hash · kind · note · +xp · time. */
export function CommitRow({ entry, onRevert }: { entry: LogEntry; onRevert?: () => void }) {
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ type: 'spring', stiffness: 400, damping: 34 }}
      className="group/row flex items-center gap-3 rounded-xl px-2 py-2 font-mono text-[12.5px] transition-colors hover:bg-white/[0.03]"
    >
      <span className="text-muted/70">{entry.hash}</span>
      <span className="truncate text-text">
        {entry.kind}
        {entry.note && <span className="text-muted"> — {entry.note}</span>}
      </span>
      <span className="ml-auto shrink-0 text-accent">+{entry.xp}xp</span>
      <span className="w-[3.2rem] shrink-0 text-right text-muted/70">{formatClock(new Date(entry.ts), false)}</span>
      {onRevert && (
        <button
          type="button"
          onClick={onRevert}
          aria-label={`Revert ${entry.kind}`}
          title="Revert"
          className="grid size-6 shrink-0 place-items-center rounded-md text-muted/0 transition-colors hover:bg-white/[0.06] hover:!text-text group-hover/row:text-muted focus-visible:text-muted"
        >
          <RotateCcw className="size-3" />
        </button>
      )}
    </motion.li>
  )
}
