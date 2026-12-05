import { useState, type FormEvent } from 'react'
import { useData } from '../../lib/data'
import { dayLabel, money, shares as fmtShares, today } from '../../lib/format'
import type { Holding } from '../../lib/types'
import { Button, Field, Input, Quiet } from '../../ui'
import { RowActions, Section, TD, TH } from './parts'

type Draft = { id: string | null; ticker: string; shares: string; buy_date: string; buy_price: string }
const blank = (): Draft => ({ id: null, ticker: '', shares: '', buy_date: today(), buy_price: '' })

export function Holdings() {
  const { holdings, addHolding, updateHolding, deleteHolding } = useData()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const set = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d))
  const edit = (h: Holding) => {
    setError(null)
    setDraft({ id: h.id, ticker: h.ticker, shares: String(h.shares), buy_date: h.buy_date, buy_price: String(h.buy_price) })
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!draft) return
    const ticker = draft.ticker.trim().toUpperCase()
    const sh = Number(draft.shares)
    const price = Number(draft.buy_price)
    if (!/^[A-Z0-9.-]{1,12}$/.test(ticker)) return setError('Use the stock symbol, for example AAPL.')
    if (!(sh > 0)) return setError('Shares must be more than zero.')
    if (!(price >= 0) || draft.buy_price === '') return setError('Enter the price you paid per share.')
    if (!draft.buy_date || draft.buy_date > today()) return setError('The buy date cannot be in the future.')
    setBusy(true)
    setError(null)
    try {
      const row = { ticker, shares: sh, buy_date: draft.buy_date, buy_price: price }
      if (draft.id) await updateHolding(draft.id, row)
      else await addHolding(row)
      setDraft(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Section
      title="Stock holdings"
      hint="One row per purchase. Buying the same stock twice is two rows."
      action={
        !draft && (
          <Button variant="primary" onClick={() => (setError(null), setDraft(blank()))}>
            Add holding
          </Button>
        )
      }
    >
      {draft && (
        <form onSubmit={submit} className="border-b border-line p-5">
          <div className="grid gap-3 sm:grid-cols-4">
            <Field label="Ticker">
              <Input autoFocus placeholder="AAPL" value={draft.ticker} onChange={(e) => set({ ticker: e.target.value.toUpperCase() })} maxLength={12} className="num" />
            </Field>
            <Field label="Shares">
              <Input inputMode="decimal" type="number" step="any" min="0" placeholder="10" value={draft.shares} onChange={(e) => set({ shares: e.target.value })} className="num" />
            </Field>
            <Field label="Buy date">
              <Input type="date" max={today()} value={draft.buy_date} onChange={(e) => set({ buy_date: e.target.value })} className="num" />
            </Field>
            <Field label="Buy price per share">
              <Input inputMode="decimal" type="number" step="any" min="0" placeholder="150.00" value={draft.buy_price} onChange={(e) => set({ buy_price: e.target.value })} className="num" />
            </Field>
          </div>
          <div className="mt-4 flex items-center gap-2">
            <Button type="submit" variant="primary" disabled={busy}>
              {busy ? 'Saving…' : draft.id ? 'Save changes' : 'Add holding'}
            </Button>
            <Button variant="ghost" onClick={() => setDraft(null)}>
              Cancel
            </Button>
            {error && <span role="alert" className="text-[12px] text-neg">{error}</span>}
          </div>
        </form>
      )}
      {holdings.length === 0 ? (
        !draft && <Quiet title="No holdings yet">Add your first purchase and the dashboard builds from it.</Quiet>
      ) : (
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[560px]">
            <thead>
              <tr className="border-b border-line">
                <th className={TH}>Ticker</th>
                <th className={`${TH} text-right`}>Shares</th>
                <th className={TH}>Bought</th>
                <th className={`${TH} text-right`}>Buy price</th>
                <th className={`${TH} text-right`}>Cost</th>
                <th className={TH} />
              </tr>
            </thead>
            <tbody>
              {holdings.map((h) => (
                <tr key={h.id} className="border-b border-line last:border-0">
                  <td className={`${TD} num text-text`}>{h.ticker}</td>
                  <td className={`${TD} num text-right`}>{fmtShares(h.shares)}</td>
                  <td className={TD}>{dayLabel(h.buy_date)}</td>
                  <td className={`${TD} num text-right`}>{money(h.buy_price)}</td>
                  <td className={`${TD} num text-right`}>{money(h.shares * h.buy_price)}</td>
                  <td className={`${TD} w-[150px]`}>
                    <RowActions label={`${h.ticker} bought ${dayLabel(h.buy_date)}`} onEdit={() => edit(h)} onDelete={() => deleteHolding(h.id)} />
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
