import { ChevronDown, TriangleAlert, X } from 'lucide-react'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { fmtAmount } from '../../lib/actions'
import { cn } from '../../lib/cn'
import { useStore } from '../../lib/store'
import { Shell } from './Shell'
import { baseName } from './vfs'
import { FileGlyph } from './Views'

export type PanelTab = 'terminal' | 'problems' | 'output' | 'ports'
export type Problem = { path: string; line: number; col: number; text: string; tag: string }
export type OutLine = { ts: number; src: string; text: string }

const TABS: [PanelTab, string][] = [
  ['terminal', 'Terminal'],
  ['problems', 'Problems'],
  ['output', 'Output'],
  ['ports', 'Ports'],
]

const time = (t: number) => new Date(t).toLocaleTimeString([], { hour12: false })

type Props = {
  tab: PanelTab
  setTab: (t: PanelTab) => void
  onHide: () => void
  problems: Problem[]
  output: OutLine[]
  onOpen: (path: string) => void
  onReveal: (path: string, line: number, col: number, len: number) => void
  exec: { cmd: string; n: number } | null
}

export function Panel({ tab, setTab, onHide, problems, output, onOpen, onReveal, exec }: Props) {
  return (
    <section aria-label="Panel" className="flex h-full min-h-0 flex-col bg-[var(--panel)]">
      <div className="flex h-[32px] shrink-0 items-center justify-between pl-2 pr-2">
        <div role="tablist" aria-label="Panel views" className="flex h-full items-stretch">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={cn('relative flex items-center gap-1.5 px-2.5 text-[12px]', tab === id ? 'text-[var(--text)]' : 'text-[var(--muted)] hover:text-[var(--text-2)]')}
            >
              {label}
              {id === 'problems' && problems.length > 0 && <span className="mono text-[11px] text-[var(--muted)]">{problems.length}</span>}
              {tab === id && <span aria-hidden className="absolute bottom-[5px] left-2.5 right-2.5 h-px bg-[var(--text)]" />}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-0.5 text-[var(--muted)]">
          <button type="button" aria-label="Hide panel (Ctrl+J)" title="Hide panel  Ctrl J" onClick={onHide} className="grid size-[22px] place-items-center rounded-[3px] hover:bg-[var(--raised)] hover:text-[var(--text-2)]">
            <ChevronDown size={14} strokeWidth={1.5} />
          </button>
          <button type="button" aria-label="Close panel" title="Close panel" onClick={onHide} className="grid size-[22px] place-items-center rounded-[3px] hover:bg-[var(--raised)] hover:text-[var(--text-2)]">
            <X size={14} strokeWidth={1.5} />
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1">
        {/* the shell stays mounted so its history survives tab switches */}
        <Shell className={cn('h-full', tab !== 'terminal' && 'hidden')} onOpen={onOpen} exec={exec} />
        {tab === 'problems' && <Problems problems={problems} onReveal={onReveal} />}
        {tab === 'output' && <Output lines={output} />}
        {tab === 'ports' && <Ports />}
      </div>
    </section>
  )
}

function Scroll({ children, follow }: { children: ReactNode; follow?: unknown }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (follow !== undefined && ref.current) ref.current.scrollTop = ref.current.scrollHeight
  }, [follow])
  return (
    <div ref={ref} className="ide-scroll h-full overflow-auto pb-2">
      {children}
    </div>
  )
}

function Problems({ problems, onReveal }: { problems: Problem[]; onReveal: Props['onReveal'] }) {
  const groups = useMemo(() => {
    const g = new Map<string, Problem[]>()
    for (const p of problems) g.set(p.path, [...(g.get(p.path) ?? []), p])
    return [...g]
  }, [problems])
  if (!problems.length) return <p className="px-4 py-1 text-[12px] text-[var(--muted)]">No problems have been detected in the workspace.</p>
  return (
    <Scroll>
      {groups.map(([path, ps]) => (
        <div key={path}>
          <div className="flex h-[22px] items-center gap-1.5 px-4 text-[13px] text-[var(--text-2)]">
            <FileGlyph path={path} />
            {baseName(path)}
            <span className="text-[11px] text-[var(--muted)]">{path.split('/').slice(0, -1).join('/')}</span>
            <span className="mono text-[11px] text-[var(--muted)]">{ps.length}</span>
          </div>
          {ps.map((p) => (
            <button
              key={`${p.line}:${p.col}`}
              type="button"
              onClick={() => onReveal(p.path, p.line, p.col, p.tag.length)}
              className="ide-tree-row flex h-[22px] w-full items-center gap-2 pl-9 pr-4 text-left text-[12px]"
            >
              <TriangleAlert aria-hidden size={12} strokeWidth={1.5} className="shrink-0 text-[var(--accent)]" />
              <span className="min-w-0 flex-1 truncate text-[var(--text-2)]">{p.text}</span>
              <span className="mono shrink-0 text-[11px] text-[var(--muted)]">
                [Ln {p.line}, Col {p.col}]
              </span>
            </button>
          ))}
        </div>
      ))}
    </Scroll>
  )
}

function Output({ lines }: { lines: OutLine[] }) {
  const s = useStore()
  const all = useMemo(() => {
    const committed = [...s.items]
      .sort((a, b) => a.ts - b.ts)
      .slice(-40)
      .map((i): OutLine => ({ ts: i.ts, src: 'life-os', text: `committed ${i.hash} · ${i.label} ${fmtAmount(i.amount, i.unit)}${i.note ? ` · ${i.note}` : ''}` }))
    return [...committed, ...lines].sort((a, b) => a.ts - b.ts)
  }, [s.items, lines])
  return (
    <Scroll follow={all.length}>
      <div className="mono px-4 text-[12px] leading-[1.6]">
        {all.length === 0 && <p className="text-[var(--muted)]">No output yet.</p>}
        {all.map((l, i) => (
          <div key={i} className="whitespace-pre-wrap break-words">
            <span className="text-[var(--muted)]">{time(l.ts)} </span>
            <span className="text-[var(--muted)]">[{l.src}] </span>
            <span className="text-[var(--text-2)]">{l.text}</span>
          </div>
        ))}
      </div>
    </Scroll>
  )
}

function Ports() {
  const port = location.port || (location.protocol === 'https:' ? '443' : '80')
  const proc = location.port === '5173' ? 'vite dev' : location.port === '4173' ? 'vite preview' : 'static host'
  return (
    <Scroll>
      <table className="w-full text-left text-[12px]">
        <thead>
          <tr className="text-[11px] text-[var(--muted)]">
            <th className="h-[24px] px-4 font-normal">Port</th>
            <th className="font-normal">Forwarded address</th>
            <th className="hidden font-normal sm:table-cell">Running process</th>
            <th className="hidden pr-4 font-normal md:table-cell">Origin</th>
          </tr>
        </thead>
        <tbody>
          <tr className="mono border-t border-[var(--line)] text-[var(--text-2)]">
            <td className="h-[26px] px-4">
              <span className="mr-2 inline-block size-[6px] rounded-full bg-[var(--ok)]" aria-label="Running" />
              {port}
            </td>
            <td className="truncate">{location.host}</td>
            <td className="hidden sm:table-cell">{proc}</td>
            <td className="hidden pr-4 text-[var(--muted)] md:table-cell">{location.protocol.replace(':', '')}</td>
          </tr>
        </tbody>
      </table>
    </Scroll>
  )
}
