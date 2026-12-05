import { Sparkles, Zap } from 'lucide-react'
import { useState } from 'react'
import { Button, GlassCard, PageHeader, ProgressBar, StatNumber } from '../components'

const SWATCHES = [
  { name: 'Background', cls: 'bg-bg' },
  { name: 'Surface 1', cls: 'bg-surface-1' },
  { name: 'Surface 2', cls: 'bg-surface-2' },
  { name: 'Surface 3', cls: 'bg-surface-3' },
  { name: 'Text', cls: 'bg-text' },
  { name: 'Muted', cls: 'bg-muted' },
  { name: 'Accent', cls: 'bg-accent' },
]

/** Component reference sheet (reach it via ⌘K → "Open design kit"). */
export function DesignKit() {
  const [n, setN] = useState(1280)
  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <PageHeader eyebrow="DESIGN KIT" title="Components." sub="Everything the OS is built from. Night Shift swaps the accent live." />

      <section className="grid gap-3 sm:gap-4 lg:grid-cols-2">
        <GlassCard title="Buttons" meta="press + hold" padding="lg">
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary">Ship it</Button>
              <Button variant="glass">Committed</Button>
              <Button variant="ghost">Back to work</Button>
              <Button variant="glass" disabled>
                Disabled
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" size="sm">Small</Button>
              <Button variant="primary" size="md">Medium</Button>
              <Button variant="primary" size="lg" icon={<Zap />}>
                Large
              </Button>
              <Button size="icon" aria-label="Sparkles">
                <Sparkles className="size-4" />
              </Button>
            </div>
          </div>
        </GlassCard>

        <GlassCard title="Numbers" meta="ticker + delta" padding="lg">
          <div className="flex items-end justify-between gap-4">
            <StatNumber label="// MINUTES" value={n} accent size="xl" />
            <div className="flex gap-2">
              <Button size="sm" onClick={() => setN((v) => v + 45)}>+45</Button>
              <Button size="sm" onClick={() => setN((v) => v + 250)}>+250</Button>
            </div>
          </div>
          <ProgressBar className="mt-6" value={n % 1000} max={1000} label="progress.bar" />
        </GlassCard>

        <GlassCard title="Type" padding="lg">
          <p className="label">// STATUS · SESSION 0427 · BUILD v1.3.2</p>
          <p className="mt-3 text-3xl font-semibold tracking-[-0.04em]">Tight. Confident. Shipped.</p>
          <p className="mt-2 text-sm leading-relaxed text-muted">Inter for interface. Muted gray for everything secondary.</p>
          <pre className="mt-4 overflow-x-auto rounded-2xl border border-white/[0.06] bg-surface-1/80 p-4 font-mono text-[13px] leading-relaxed text-text/90">
            <span className="text-muted">$</span> log workout 45 <span className="text-accent">--ship</span>
            {'\n'}
            <span className="text-muted">✓</span> Logged: workout 45 min
          </pre>
        </GlassCard>

        <GlassCard title="Palette" meta="one accent" padding="lg">
          <div className="grid grid-cols-4 gap-3 sm:grid-cols-7">
            {SWATCHES.map((s) => (
              <div key={s.name} className="flex flex-col gap-2">
                <div className={`${s.cls} h-12 rounded-xl border border-white/10`} />
                <p className="label !text-[9px] !tracking-[0.1em]">{s.name}</p>
              </div>
            ))}
          </div>
        </GlassCard>
      </section>
    </div>
  )
}
