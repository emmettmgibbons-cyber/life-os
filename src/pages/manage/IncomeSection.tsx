import { useState, type FormEvent } from 'react'
import { useData } from '../../lib/data'
import { dayLabel, money, today } from '../../lib/format'
import type { Income, IncomeKind } from '../../lib/types'
import { Button, Field, Input, Quiet, Select } from '../../ui'
import { RowActions, Section, TD, TH } from './parts'

type Draft = { id: string | null; amount: string; date: string; kind: IncomeKind; note: string }
const blank = (): Draft => ({ id: null, amount: '', date: today(), kind: 'sale', note: '' })
const KIND: Record<IncomeKind, string> = { sale: 'Sale', other: 'Other income' }

export function IncomeSection() {
  const { income, addIncome, updateIncome, deleteIncome } = useData()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const set = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d))
  const edit = (i: Income) => {
    setError(null)
    setDraft({ id: i.id, amount: String(i.amount), date: i.date, kind: i.kind, note: i.note })
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!draft) return
    const amount = Math.round(Number(draft.amount) * 100) / 100
    if (!(amount > 0)) return setError('Enter an amount above zero.')
    if (!draft.date) return setError('Pick a date.')
    setBusy(true)
    setError(null)
    try {
      const row = { amount, date: draft.date, kind: draft.kind, note: draft.note.trim() }
      if (draft.id) await updateIncome(draft.id, row)
      else await addIncome(row)
      setDraft(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Section
      title="Income"
      hint="Money from sales and anything else you earned."
      action={
        !draft && (
          <Button variant="primary" onClick={() => (setError(null), setDraft(blank()))}>
            Add income
          </Button>
        )
      }
    >
      {draft && (
        <form onSubmit={submit} className="border-b border-line p-5">
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_2fr]">
            <Field label="Amount (USD)">
              <Input autoFocus inputMode="decimal" type="number" step="0.01" min="0" placeholder="250.00" value={draft.amount} onChange={(e) => set({ amount: e.target.value })} className="num" />
            </Field>
            <Field label="Date">
              <Input type="date" value={draft.date} onChange={(e) => set({ date: e.target.value })} className="num" />
            </Field>
            <Field label="Type">
              <Select value={draft.kind} onChange={(e) => set({ kind: e.target.value as IncomeKind })}>
                <option value="sale">Sale</option>
                <option value="other">Other income</option>
              </Select>
            </Field>
            <Field label="Note (optional)">
              <Input placeholder="What it was for" maxLength={140} value={draft.note} onChange={(e) => set({ note: e.target.value })} />
            </Field>
          </div>
          <div className="mt-4 flex items-center gap-2">
            <Button type="submit" variant="primary" disabled={busy}>
              {busy ? 'Saving…' : draft.id ? 'Save changes' : 'Add income'}
            </Button>
            <Button variant="ghost" onClick={() => setDraft(null)}>
              Cancel
            </Button>
            {error && <span role="alert" className="text-[12px] text-neg">{error}</span>}
          </div>
        </form>
      )}
      {income.length === 0 ? (
        !draft && <Quiet title="No income yet">Add a sale or other income and it shows up under Money made.</Quiet>
      ) : (
        <div className="thin-scroll max-h-[420px] overflow-auto">
          <table className="w-full min-w-[520px]">
            <thead>
              <tr className="border-b border-line">
                <th className={TH}>Date</th>
                <th className={TH}>Type</th>
                <th className={TH}>Note</th>
                <th className={`${TH} text-right`}>Amount</th>
                <th className={TH} />
              </tr>
            </thead>
            <tbody>
              {income.map((i) => (
                <tr key={i.id} className="border-b border-line last:border-0">
                  <td className={`${TD} whitespace-nowrap`}>{dayLabel(i.date)}</td>
                  <td className={`${TD} whitespace-nowrap`}>{KIND[i.kind]}</td>
                  <td className={`${TD} max-w-[280px] truncate text-muted`}>{i.note}</td>
                  <td className={`${TD} num text-right text-text`}>{money(i.amount)}</td>
                  <td className={`${TD} w-[150px]`}>
                    <RowActions label={`${money(i.amount)} on ${dayLabel(i.date)}`} onEdit={() => edit(i)} onDelete={() => deleteIncome(i.id)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  )
}
