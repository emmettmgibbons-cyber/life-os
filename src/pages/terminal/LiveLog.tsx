import { useEffect, useRef, useState } from 'react'
import { fmtX, multiplierFor, rankFor, SKILL_LABEL } from '../../lib/progress'
import { cn } from '../../lib/cn'
import { useStore } from '../../lib/store'
import { formatClock } from '../../lib/time'

type Level = 'sys' | 'xp' | 'warn' | 'dim' | 'ok'
type Line = { id: number; ts: number; tag: string; text: string; level: Level }

const MAX = 160
const r = (a: number, b: number) => a + Math.random() * (b - a)
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]

/** Background noise: the "system" doing system things. */
const NOISE: (() => [string, string, Level])[] = [
  () => ['KERNEL', `gc sweep: ${r(4, 28).toFixed(1)}MB reclaimed in ${Math.round(r(2, 14))}ms`, 'dim'],
  () => ['NEURAL', `epoch ${Math.round(r(4000, 9000))} · loss=${r(0.01, 0.06).toFixed(4)} · lr=0.0125`, 'dim'],
  () => ['NET', `heartbeat ok · ${Math.round(r(11, 48))}ms`, 'dim'],
  () => ['CACHE', `hit ratio ${r(94, 99.6).toFixed(1)}% · ${Math.round(r(1200, 4800))} keys`, 'dim'],
  () => ['SYS', `cpu ${Math.round(r(8, 46))}% · mem ${r(2.1, 3.4).toFixed(2)}G/8G · load ${r(0.2, 1.4).toFixed(2)}`, 'sys'],
  () => ['FS', `watch: ./logs (${Math.round(r(3, 9))} handles) · no changes`, 'dim'],
  () => ['CRON', 'quest generator idle · next run 00:00', 'dim'],
  () => ['XP_DAEMON', `indexing skills… ${pick(['ok', 'ok', 'ok', 'reindexed 4 vectors'])}`, 'sys'],
  () => ['AUTH', `token refreshed · expires in ${Math.round(r(40, 59))}m`, 'dim'],
  () => ['WARN', pick(['coffee levels below threshold', 'tab count > 40 detected', 'focus drift detected · recalibrating', 'notification queue muted']), 'warn'],
  () => ['BUILD', `incremental compile ${Math.round(r(80, 420))}ms · 0 errors`, 'ok'],
]

export function LiveLog({ className }: { className?: string }) {
  const s = useStore()
  const [lines, setLines] = useState<Line[]>([])
  const seq = useRef(0)
  const box = useRef<HTMLDivElement>(null)
  const pinned = useRef(true)
  const seen = useRef<Set<string> | null>(null)
  const prevLevel = useRef(s.player.level)
  const prevBadges = useRef(s.achievements.filter((a) => a.earned).length)
  const live = useRef(s)
  live.current = s

  const push = (tag: string, text: string, level: Level, ts = Date.now()) =>
    setLines((ls) => [...ls.slice(-(MAX - 1)), { id: ++seq.current, ts, tag, text, level }])

  const commitLine = (i: (typeof s.items)[number]): [string, string, Level] =>
    i.quest
      ? ['QUEST', `'${i.quest.title}' cleared +${i.xp}xp`, 'xp']
      : ['XP_DAEMON', `${i.type}.log committed +${i.xp}xp${i.mult > 1 ? ` (${fmtX(i.mult)})` : ''} · ${i.hash}`, 'xp']

  // boot sequence + replay of recent real commits
  useEffect(() => {
    const boot: [string, string, Level][] = [
      ['BOOT', 'life-os kernel 1.3 · x86_64 · 8 cores', 'sys'],
      ['BOOT', 'mounting /logs … ok', 'ok'],
      ['BOOT', `loading ${live.current.entries.length} entries · ${live.current.rules.types.length} activity types`, 'ok'],
      ['XP_DAEMON', 'started · pid 4127', 'ok'],
    ]
    const recent = live.current.items.slice(0, 8).reverse()
    seen.current = new Set(live.current.items.map((i) => i.id))
    const now = Date.now()
    setLines([
      ...boot.map(([tag, text, level], k) => ({ id: ++seq.current, ts: now - 4000 + k * 150, tag, text, level })),
      ...recent.map((i) => {
        const [tag, text, level] = commitLine(i)
        return { id: ++seq.current, ts: i.ts, tag, text, level }
      }),
    ])
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // real activity as it happens
  useEffect(() => {
    if (!seen.current) return
    for (const i of [...s.items].reverse()) {
      if (seen.current.has(i.id)) continue
      seen.current.add(i.id)
      push(...commitLine(i))
    }
    if (s.player.level > prevLevel.current) push('RELEASE', `level ${s.player.level} tagged · ${rankFor(s.player.level).title}`, 'xp')
    prevLevel.current = s.player.level
    const badges = s.achievements.filter((a) => a.earned)
    if (badges.length > prevBadges.current) push('ACHV', `unlocked: ${badges.map((a) => a.title).slice(-1)[0]}`, 'xp')
    prevBadges.current = badges.length
  }, [s.items, s.player.level, s.achievements]) // eslint-disable-line react-hooks/exhaustive-deps

  // the stream: mostly noise, every few lines a real status line
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>
    let k = 0
    const tick = () => {
      const st = live.current
      k++
      if (k % 4 === 0) {
        const m = multiplierFor(st.streak)
        const real: [string, string, Level][] = [
          ['SYS', `streak integrity: ${st.streak}d${st.rules.streakMultiplier ? ` · multiplier ${fmtX(m.x)}` : ''}${st.todayItems.length ? '' : ' · at risk'}`, st.todayItems.length || !st.streak ? 'sys' : 'warn'],
          ['SYS', `level ${st.player.level} · ${st.player.into}/${st.player.need}xp (${Math.round((st.player.into / st.player.need) * 100)}%)`, 'sys'],
          ['QUEST', `${st.todayQuests.filter((q) => q.done).length}/${st.todayQuests.length} daily quests complete`, 'sys'],
          ['SYS', `today: +${st.todayXp}xp across ${st.todayItems.length} commits`, 'sys'],
          ['SKILL', st.skills.map((x) => `${SKILL_LABEL[x.id].slice(0, 3).toLowerCase()}=${x.level}`).join(' '), 'sys'],
        ]
        push(...pick(real))
      } else push(...pick(NOISE)())
      t = setTimeout(tick, r(700, 2300))
    }
    t = setTimeout(tick, 900)
    return () => clearTimeout(t)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // stick to the bottom unless the user scrolled up
  useEffect(() => {
    const el = box.current
    if (el && pinned.current) el.scrollTop = el.scrollHeight
  }, [lines])

  return (
    <div className={cn('flex min-h-0 flex-col', className)}>
      <p className="label flex items-center justify-between border-b border-white/[0.06] px-3 py-2.5 !text-[9.5px]">
        <span className="flex items-center gap-1.5">
          <span className="blink size-1.5 rounded-full bg-accent" /> // stdout · tail -f system.log
        </span>
        <span className="text-muted/60">{lines.length} lines</span>
      </p>
      <div
        ref={box}
        onScroll={(e) => {
          const el = e.currentTarget
          pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24
        }}
        className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-3 py-2 font-mono text-[11.5px] leading-[1.65]"
        role="log"
        aria-live="off"
      >
        {lines.map((l) => (
          <div key={l.id} className="flex gap-2 whitespace-pre-wrap break-words">
            <span className="shrink-0 text-muted/45">{formatClock(new Date(l.ts))}</span>
            <span className="min-w-0">
              <span className={cn(l.level === 'xp' ? 'text-accent' : l.level === 'warn' ? 'text-text' : l.level === 'ok' ? 'text-text/80' : 'text-muted/80')}>[{l.tag}]</span>{' '}
              <span className={cn(l.level === 'xp' ? 'text-accent text-glow' : l.level === 'dim' ? 'text-muted/70' : l.level === 'warn' ? 'text-text/90' : 'text-text/75')}>{l.text}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
