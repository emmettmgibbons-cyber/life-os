import { Flame, Minus, Plus, RotateCcw, Sparkles, Trophy, Zap } from 'lucide-react'
import { Button, GlassCard, ProgressBar, StatNumber } from '../components'
import { useLocalStorage } from '../hooks/useLocalStorage'

const XP_PER_LEVEL = 1000

const SWATCHES = [
  { name: 'Background', hex: '#000000', cls: 'bg-bg' },
  { name: 'Surface 1', hex: '#0d0d0f', cls: 'bg-surface-1' },
  { name: 'Surface 2', hex: '#161618', cls: 'bg-surface-2' },
  { name: 'Surface 3', hex: '#1f1f22', cls: 'bg-surface-3' },
  { name: 'Text', hex: '#f2f2f2', cls: 'bg-text' },
  { name: 'Muted', hex: '#8a8a8f', cls: 'bg-muted' },
  { name: 'Accent', hex: '#22d3ee', cls: 'bg-accent' },
]

type Quest = { id: string; label: string; value: number; max: number }

const DEFAULT_QUESTS: Quest[] = [
  { id: 'deep', label: 'Deep work (min)', value: 75, max: 120 },
  { id: 'read', label: 'Pages read', value: 18, max: 30 },
  { id: 'move', label: 'Steps', value: 6420, max: 10000 },
  { id: 'water', label: 'Water (glasses)', value: 5, max: 8 },
]

function greeting() {
  const h = new Date().getHours()
  return h < 5 ? 'Late night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

export function DesignDemo() {
  const [xp, setXp] = useLocalStorage('demo.xp', 2340)
  const [streak, setStreak] = useLocalStorage('demo.streak', 12)
  const [quests, setQuests] = useLocalStorage<Quest[]>('demo.quests', DEFAULT_QUESTS)

  const level = Math.floor(xp / XP_PER_LEVEL) + 1
  const into = xp % XP_PER_LEVEL

  const bumpQuest = (id: string, dir: 1 | -1) =>
    setQuests((qs) =>
      qs.map((q) => {
        if (q.id !== id) return q
        const step = Math.max(1, Math.round(q.max / 10))
        return { ...q, value: Math.min(q.max, Math.max(0, q.value + dir * step)) }
      }),
    )

  const reset = () => {
    setXp(2340)
    setStreak(12)
    setQuests(DEFAULT_QUESTS)
  }

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      {/* ── Header ── */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted">
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            {greeting()}. <span className="text-muted">Design system check.</span>
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" icon={<RotateCcw />} onClick={reset}>
            Reset demo
          </Button>
          <Button variant="primary" icon={<Zap />} onClick={() => setXp((v) => v + 250)}>
            +250 XP
          </Button>
        </div>
      </header>

      {/* ── Stat row ── */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <GlassCard>
          <StatNumber label="Level" value={level} accent size="lg" />
        </GlassCard>
        <GlassCard>
          <StatNumber label="Total XP" value={xp} accent size="lg" />
        </GlassCard>
        <GlassCard>
          <div className="flex items-start justify-between">
            <StatNumber label="Streak" value={streak} suffix="d" size="lg" />
            <Flame className="size-5 text-muted" />
          </div>
        </GlassCard>
        <GlassCard>
          <StatNumber label="Net worth" value={48210.55} prefix="$" decimals={2} size="md" className="[&>span:last-child]:text-2xl sm:[&>span:last-child]:text-3xl" />
        </GlassCard>
      </section>

      {/* ── Level + quests ── */}
      <section className="grid gap-3 sm:gap-4 lg:grid-cols-5">
        <GlassCard className="lg:col-span-3" padding="lg">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm text-muted">Level progress</p>
              <div className="mt-3 flex items-baseline gap-3">
                <StatNumber value={into} accent size="xl" />
                <span className="font-mono text-sm text-muted">/ {XP_PER_LEVEL} XP</span>
              </div>
            </div>
            <div className="grid size-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.04]">
              <Trophy className="size-5 text-accent" />
            </div>
          </div>

          <ProgressBar
            className="mt-6"
            value={into}
            max={XP_PER_LEVEL}
            size="lg"
            label={`Level ${level} → ${level + 1}`}
            valueText={`${Math.round((into / XP_PER_LEVEL) * 100)}%`}
          />

          <div className="mt-6 flex flex-wrap gap-2">
            <Button size="sm" icon={<Plus />} onClick={() => setXp((v) => v + 10)}>
              10 XP
            </Button>
            <Button size="sm" icon={<Plus />} onClick={() => setXp((v) => v + 100)}>
              100 XP
            </Button>
            <Button size="sm" icon={<Sparkles />} onClick={() => setStreak((s) => s + 1)}>
              Extend streak
            </Button>
            <Button size="sm" variant="ghost" icon={<Minus />} onClick={() => setXp((v) => Math.max(0, v - 100))}>
              100 XP
            </Button>
          </div>
        </GlassCard>

        <GlassCard className="lg:col-span-2" padding="lg">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted">Daily quests</p>
            <span className="font-mono text-xs text-muted">
              {quests.filter((q) => q.value >= q.max).length}/{quests.length} done
            </span>
          </div>
          <ul className="mt-5 flex flex-col gap-5">
            {quests.map((q) => (
              <li key={q.id} className="flex items-end gap-3">
                <ProgressBar className="flex-1" value={q.value} max={q.max} label={q.label} size="sm" />
                <div className="flex gap-1">
                  <Button size="icon" variant="ghost" className="!size-7 !rounded-lg" aria-label={`Decrease ${q.label}`} onClick={() => bumpQuest(q.id, -1)}>
                    <Minus className="size-3.5" />
                  </Button>
                  <Button size="icon" variant="glass" className="!size-7 !rounded-lg" aria-label={`Increase ${q.label}`} onClick={() => bumpQuest(q.id, 1)}>
                    <Plus className="size-3.5" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </GlassCard>
      </section>

      {/* ── Buttons + type ── */}
      <section className="grid gap-3 sm:gap-4 lg:grid-cols-2">
        <GlassCard padding="lg">
          <p className="text-sm text-muted">Buttons — press and hold to feel the squish</p>
          <div className="mt-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary">Primary</Button>
              <Button variant="glass">Glass</Button>
              <Button variant="ghost">Ghost</Button>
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

        <GlassCard padding="lg">
          <p className="text-sm text-muted">Typography</p>
          <div className="mt-5 flex flex-col gap-3">
            <p className="text-2xl font-semibold tracking-tight">Inter — the interface voice.</p>
            <p className="text-sm leading-relaxed text-muted">
              Secondary copy sits in muted gray so the accent only ever means one thing: progress.
            </p>
            <pre className="mt-1 overflow-x-auto rounded-2xl border border-white/[0.06] bg-surface-1/80 p-4 font-mono text-[13px] leading-relaxed text-text/90">
              <span className="text-muted">$</span> lifeos quest complete <span className="text-accent">--xp 250</span>
              {'\n'}
              <span className="text-muted">→</span> level 3 · 0123456789
            </pre>
          </div>
        </GlassCard>
      </section>

      {/* ── Palette ── */}
      <GlassCard padding="lg" tilt={2}>
        <p className="text-sm text-muted">Palette — one accent, nothing else bright</p>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {SWATCHES.map((s) => (
            <div key={s.name} className="flex flex-col gap-2">
              <div className={`${s.cls} h-16 rounded-2xl border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]`} />
              <div>
                <p className="text-xs text-text">{s.name}</p>
                <p className="font-mono text-[11px] uppercase text-muted">{s.hex}</p>
              </div>
            </div>
          ))}
        </div>
      </GlassCard>
    </div>
  )
}
