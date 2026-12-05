import { Cpu, MonitorDot, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { GlassCard, PageHeader, Toggle } from '../components'
import { useLocalStorage } from '../hooks/useLocalStorage'
import { cn } from '../lib/cn'
import { useStore, VERSION_PREFIX } from '../lib/store'
import { addDays, dayKey } from '../lib/time'
import { Console } from './terminal/Console'
import { Editor, FileTree } from './terminal/Editor'
import { LiveLog } from './terminal/LiveLog'
import { CrtOverlay, Heatmap, MatrixRain, Sparkline, Uptime, useFakeSeries } from './terminal/Widgets'

function Switch({ icon: Icon, label, on, onChange }: { icon: typeof Cpu; label: string; on: boolean; onChange: () => void }) {
  return (
    <button
      type="button"
      onClick={onChange}
      className={cn(
        'flex h-9 items-center gap-2 rounded-xl border px-3 text-[12.5px] transition-colors',
        on ? 'border-accent/35 bg-accent/[0.08] text-text' : 'border-white/[0.08] bg-white/[0.03] text-muted hover:text-text',
      )}
    >
      <Icon className={cn('size-3.5', on && 'text-accent')} />
      {label}
      <span className="pointer-events-none">
        <Toggle on={on} onChange={() => {}} label={label} />
      </span>
    </button>
  )
}

function SystemCard() {
  const s = useStore()
  const cpu = useFakeSeries(24, 14)
  const mem = useFakeSeries(46, 4, 40, 30, 80)
  const min14 = useMemo(() => {
    const today = dayKey(Date.now())
    const by = new Map<string, number>()
    for (const i of s.items) if (i.unit === 'minutes') by.set(i.date, (by.get(i.date) ?? 0) + i.amount)
    return Array.from({ length: 14 }, (_, k) => by.get(addDays(today, k - 13)) ?? 0)
  }, [s.items])

  return (
    <GlassCard title="System" meta={<span className="label !text-[9.5px]">pid 4127 · {VERSION_PREFIX}{s.build}</span>} padding="lg" tilt={1.5} className="lg:col-span-5">
      <div className="grid grid-cols-3 gap-4">
        <Sparkline label="cpu" data={cpu} value={`${Math.round(cpu.at(-1)!)}%`} />
        <Sparkline label="mem" data={mem} value={`${((mem.at(-1)! / 100) * 8).toFixed(2)}G`} />
        <Sparkline label="min · 14d" data={min14} max={Math.max(60, ...min14)} value={`${min14.at(-1)}m`} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-white/[0.06] pt-3 font-mono text-[11.5px] text-muted sm:grid-cols-4">
        <span>
          uptime <span className="text-text">
            <Uptime />
          </span>
        </span>
        <span>
          streak <span className="text-accent">{s.streak}d</span>
        </span>
        <span>
          week <span className="text-text">{Math.floor(s.weekMinutes / 60)}h{String(s.weekMinutes % 60).padStart(2, '0')}</span>
        </span>
        <span>
          entries <span className="text-text">{s.entries.length}</span>
        </span>
      </div>
    </GlassCard>
  )
}

export function TerminalPage() {
  const s = useStore()
  const [crt, setCrt] = useLocalStorage('term:crt', false)
  const [matrix, setMatrix] = useLocalStorage('term:matrix', false)
  const [path, setPath] = useState('src/core/neural_engine.ts')

  return (
    <div className={cn('flex flex-col gap-5 sm:gap-6', crt && 'crt')}>
      <PageHeader
        eyebrow="TERMINAL"
        title="Dev env."
        sub="Mostly for show. The shell at the bottom is real: try stats, log workout 45, week, types."
        actions={
          <>
            <Switch icon={MonitorDot} label="CRT" on={crt} onChange={() => setCrt(!crt)} />
            <Switch icon={Sparkles} label="Matrix" on={matrix} onChange={() => setMatrix(!matrix)} />
          </>
        }
      />

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <SystemCard />
        <GlassCard title="Activity" meta={<span className="label !text-[9.5px]">real data · entries per day</span>} padding="lg" tilt={1} className="min-w-0 lg:col-span-7">
          <Heatmap items={s.items} />
        </GlassCard>
      </section>

      {/* workspace: tree | editor | stdout */}
      <GlassCard static padding="none" className="crt-glow overflow-hidden">
        <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-2.5">
          <span className="flex gap-1.5" aria-hidden>
            <span className="size-2.5 rounded-full bg-white/15" />
            <span className="size-2.5 rounded-full bg-white/15" />
            <span className="size-2.5 rounded-full bg-accent/70" />
          </span>
          <span className="ml-2 truncate font-mono text-[11.5px] text-muted">~/life-os — workspace</span>
          <span className="ml-auto hidden font-mono text-[10.5px] text-muted/70 sm:inline">main ↑0 ↓0 · ● connected</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-[200px_minmax(0,1fr)] md:grid-rows-[460px_300px] lg:grid-cols-[210px_minmax(0,1fr)_minmax(300px,0.75fr)] lg:grid-rows-[480px]">
          <FileTree active={path} onOpen={setPath} className="h-[170px] border-b border-white/[0.06] md:h-auto md:border-b-0 md:border-r" />
          <Editor path={path} onPath={setPath} className="h-[360px] border-b border-white/[0.06] bg-black/25 md:h-auto md:border-b-0" />
          <LiveLog className="h-[280px] md:col-span-2 md:h-auto md:border-t md:border-white/[0.06] lg:col-span-1 lg:border-l lg:border-t-0" />
        </div>
      </GlassCard>

      <GlassCard
        static
        padding="none"
        title="zsh — life-os shell"
        meta={<span className="label !text-[9.5px]">help · ↑↓ history · tab</span>}
        className="crt-glow overflow-hidden"
        bodyClassName="!pt-1"
      >
        <Console className="h-[320px] bg-black/20" />
      </GlassCard>

      <MatrixRain on={matrix} />
      <CrtOverlay on={crt} />
    </div>
  )
}
