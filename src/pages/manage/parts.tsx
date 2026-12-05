import { Pencil, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button, Card } from '../../ui'

export function Section({ title, hint, action, children }: { title: string; hint?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-[16px] text-text">{title}</h2>
          {hint && <p className="mt-1 text-[13px] text-muted">{hint}</p>}
        </div>
        {action}
      </div>
      <Card pad={false} className="overflow-hidden">
        {children}
      </Card>
    </section>
  )
}

/** Edit and delete for one row; delete asks once before it happens. */
export function RowActions({ label, onEdit, onDelete }: { label: string; onEdit: () => void; onDelete: () => Promise<void> }) {
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  if (confirm)
    return (
      <div className="flex items-center justify-end gap-1.5">
        <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>
          Keep
        </Button>
        <Button
          size="sm"
          variant="danger"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            try {
              await onDelete()
            } finally {
              setBusy(false)
              setConfirm(false)
            }
          }}
        >
          Delete
        </Button>
      </div>
    )
  return (
    <div className="flex items-center justify-end gap-0.5">
      <button type="button" aria-label={`Edit ${label}`} onClick={onEdit} className="grid size-8 place-items-center rounded-[8px] text-muted hover:bg-white/[0.06] hover:text-text">
        <Pencil size={14} strokeWidth={1.5} />
      </button>
      <button type="button" aria-label={`Delete ${label}`} onClick={() => setConfirm(true)} className="grid size-8 place-items-center rounded-[8px] text-muted hover:bg-white/[0.06] hover:text-neg">
        <Trash2 size={14} strokeWidth={1.5} />
      </button>
    </div>
  )
}

export const TH = 'h-10 px-5 text-left text-[12px] font-normal text-muted'
export const TD = 'h-12 px-5 text-[13px] text-text-2'
