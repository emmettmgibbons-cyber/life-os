import { Check, Copy, Download } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useData } from '../lib/data'
import { moneyRound, today } from '../lib/format'
import { incomeSummary, positions, summarize } from '../lib/portfolio'
import { usePrices } from '../lib/prices'
import { CARD_H, CARD_W, drawCard, type CardInput, type CardStat } from '../lib/shareCard'
import { Button, Input, Segmented, Skeleton } from '../ui'

const HANDLE_KEY = 'life-os:share-handle'

/** Turn the numbers into an image for X, Threads or a story. Nothing is uploaded: the image is made in the browser. */
export function Share() {
  const { holdings, income, settings, ready } = useData()
  const prices = usePrices()
  const canvas = useRef<HTMLCanvasElement>(null)
  const [stat, setStat] = useState<CardStat>('month')
  const [handle, setHandle] = useState(() => localStorage.getItem(HANDLE_KEY) ?? '')
  const [copied, setCopied] = useState(false)
  const [fontsReady, setFontsReady] = useState(false)

  const inc = useMemo(() => incomeSummary(income, today(), 6), [income])
  const gain = useMemo(() => {
    const pos = positions(holdings, prices)
    return pos.some((p) => p.priced) ? summarize(pos).gain : 0
  }, [holdings, prices])

  const card = useMemo<CardInput>(() => {
    const months = inc.byMonth
    const prev = months.length > 1 ? months[months.length - 2].total : 0
    const base = { stat, handle, bars: months.map((m) => ({ month: m.month, total: m.total })) }
    if (stat === 'allTime') return { ...base, label: 'Made all time', value: moneyRound(inc.allTime), sub: `${moneyRound(inc.month)} this month` }
    if (stat === 'goal') {
      const goal = settings.savings_goal ?? 0
      const made = Math.max(0, gain + inc.allTime)
      return { ...base, label: 'Savings goal', value: moneyRound(made), sub: goal ? `of ${moneyRound(goal)}` : 'No goal set yet', progress: goal ? made / goal : 0 }
    }
    const change = prev > 0 ? Math.round(((inc.month - prev) / prev) * 100) : null
    const monthName = new Date().toLocaleDateString('en-US', { month: 'long' })
    return { ...base, label: `Made in ${monthName}`, value: moneyRound(inc.month), sub: change === null ? 'Building in public' : `${change >= 0 ? '+' : ''}${change}% vs last month` }
  }, [stat, handle, inc, settings.savings_goal, gain])

  useEffect(() => {
    document.fonts.ready.then(() => setFontsReady(true))
  }, [])

  useEffect(() => {
    if (canvas.current && ready && fontsReady) drawCard(canvas.current, card)
  }, [card, ready, fontsReady])

  useEffect(() => {
    localStorage.setItem(HANDLE_KEY, handle)
  }, [handle])

  const blob = () => new Promise<Blob | null>((r) => canvas.current?.toBlob(r, 'image/png') ?? r(null))

  const download = async () => {
    const b = await blob()
    if (!b) return
    const a = document.createElement('a')
    a.href = URL.createObjectURL(b)
    a.download = `life-os-${stat}-${today()}.png`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const copy = async () => {
    const b = await blob()
    if (!b || !navigator.clipboard?.write) return download()
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })])
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  return (
    <div className="mx-auto flex max-w-[920px] flex-col gap-6">
      <header>
        <h1 className="text-[24px] text-text">Share</h1>
        <p className="mt-1.5 text-[13px] text-muted">Post your numbers. The image is made on this device; nothing is uploaded.</p>
      </header>

      <div className="flex flex-wrap items-end gap-4">
        <Segmented
          id="share-stat"
          label="Number to share"
          value={stat}
          onChange={setStat}
          options={[
            { value: 'month', label: 'This month' },
            { value: 'allTime', label: 'All time' },
            { value: 'goal', label: 'Savings goal' },
          ]}
        />
        <label className="flex min-w-[200px] flex-1 flex-col gap-1.5 text-[12px] text-muted">
          Your handle
          <Input value={handle} maxLength={40} placeholder="@yourname" onChange={(e) => setHandle(e.target.value)} />
        </label>
      </div>

      <div className="glass sheen overflow-hidden !p-0">
        {!ready && <Skeleton className="aspect-[16/9] w-full" />}
        <canvas ref={canvas} aria-label="Share image preview" className={ready ? 'block h-auto w-full' : 'hidden'} style={{ aspectRatio: `${CARD_W}/${CARD_H}` }} />
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={copy} disabled={!ready}>
          {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy image'}
        </Button>
        <Button onClick={download} disabled={!ready}>
          <Download size={14} /> Download PNG
        </Button>
      </div>
    </div>
  )
}
