import { Braces, ChevronRight, CornerDownLeft, FileCode2, GitBranch, GitCommitHorizontal, Hash, Play, RotateCcw, Undo2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { baseName, BRANCH, GIT_LOG, load, loadAll, PATHS, type TreeNode } from './vfs'

export type Marker = 'M' | 'A' | 'D' | undefined

export function FileGlyph({ path, className }: { path: string; className?: string }) {
  const ext = path.split('.').pop()
  const Icon = ext === 'css' ? Hash : ext === 'json' ? Braces : FileCode2
  const color = ext === 'css' ? '#ddbfff' : ext === 'json' ? '#99ffe4' : ext === 'tsx' || ext === 'jsx' ? '#ffc799' : '#a0a0a0'
  return <Icon aria-hidden size={13} strokeWidth={1.5} className={cn('shrink-0 opacity-80', className)} style={{ color }} />
}

export function SideHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex h-[35px] shrink-0 items-center justify-between pl-4 pr-2">
      <span className="text-[11px] text-[var(--muted)]">{title}</span>
      <div className="flex items-center gap-0.5">{children}</div>
    </div>
  )
}

export function IconBtn({ label, onClick, children, active }: { label: string; onClick: () => void; children: ReactNode; active?: boolean }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'grid h-[22px] min-w-[22px] place-items-center rounded-[3px] px-1 text-[var(--muted)] hover:bg-[var(--raised)] hover:text-[var(--text-2)]',
        active && 'bg-[var(--raised)] text-[var(--text)]',
      )}
    >
      {children}
    </button>
  )
}

/* ---------------------------------------------------------------- explorer */

type ExplorerProps = {
  tree: TreeNode[]
  active?: string
  expanded: string[]
  setExpanded: (fn: (x: string[]) => string[]) => void
  onOpen: (path: string) => void
  marker: (path: string) => Marker
}

export function Explorer({ tree, active, expanded, setExpanded, onOpen, marker }: ExplorerProps) {
  const open = useMemo(() => new Set(expanded), [expanded])
  const dirty = useMemo(() => {
    const s = new Set<string>()
    for (const p of PATHS)
      if (marker(p)) {
        const parts = p.split('/')
        for (let i = 1; i < parts.length; i++) s.add(parts.slice(0, i).join('/'))
      }
    return s
  }, [marker])

  const rows: { node: TreeNode; depth: number }[] = []
  const walk = (nodes: TreeNode[], depth: number) => {
    for (const n of nodes) {
      rows.push({ node: n, depth })
      if (n.dir && open.has(n.path)) walk(n.children, depth + 1)
    }
  }
  walk(tree, 0)

  const toggle = (p: string) => setExpanded((x) => (x.includes(p) ? x.filter((y) => y !== p) : [...x, p]))

  return (
    <div role="tree" aria-label="Files" className="pb-4">
      {rows.map(({ node, depth }) => {
        const m = node.dir ? undefined : marker(node.path)
        const isActive = node.path === active
        return (
          <button
            key={node.path}
            type="button"
            role="treeitem"
            aria-expanded={node.dir ? open.has(node.path) : undefined}
            aria-selected={isActive}
            onClick={() => (node.dir ? toggle(node.path) : onOpen(node.path))}
            className={cn(
              'ide-tree-row relative flex h-[22px] w-full items-center gap-1.5 pr-3 text-left text-[13px]',
              isActive ? 'bg-[var(--raised)] text-[var(--text)]' : 'text-[var(--text-2)]',
            )}
            style={{ paddingLeft: 10 + depth * 12 }}
          >
            {Array.from({ length: depth }, (_, k) => (
              <span key={k} aria-hidden className="absolute bottom-0 top-0 w-px bg-[var(--line)]" style={{ left: 16 + k * 12 }} />
            ))}
            {node.dir ? (
              <ChevronRight aria-hidden size={12} strokeWidth={1.5} className={cn('shrink-0 text-[var(--muted)] transition-transform duration-100', open.has(node.path) && 'rotate-90')} />
            ) : (
              <FileGlyph path={node.path} className="ml-[1px]" />
            )}
            <span className="min-w-0 flex-1 truncate">{node.name}</span>
            {m && <span className="mono text-[11px] text-[var(--text-2)]">{m}</span>}
            {node.dir && dirty.has(node.path) && !open.has(node.path) && <span aria-label="Contains changes" className="size-[5px] rounded-full bg-[var(--text-2)]" />}
          </button>
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------------ search */

type Hit = { path: string; line: number; col: number; len: number; text: string }

export function SearchView({ content, onReveal, autoFocus }: { content: (p: string) => string | undefined; onReveal: (path: string, line: number, col: number, len: number) => void; autoFocus: number }) {
  const [q, setQ] = useState('')
  const [caseSense, setCase] = useState(false)
  const [regex, setRegex] = useState(false)
  const [ready, setReady] = useState(false)
  const [collapsed, setCollapsed] = useState<string[]>([])
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    loadAll().then(() => setReady(true))
  }, [])
  useEffect(() => {
    input.current?.focus()
    input.current?.select()
  }, [autoFocus])

  const [deferred, setDeferred] = useState(q)
  useEffect(() => {
    const id = setTimeout(() => setDeferred(q), 120)
    return () => clearTimeout(id)
  }, [q])

  const { hits, error } = useMemo(() => {
    const out: Hit[] = []
    if (!ready || deferred.length < 2) return { hits: out, error: '' }
    let re: RegExp
    try {
      re = new RegExp(regex ? deferred : deferred.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), caseSense ? 'g' : 'gi')
    } catch {
      return { hits: out, error: 'Invalid regular expression' }
    }
    for (const p of PATHS) {
      const text = content(p)
      if (!text) continue
      const lines = text.split('\n')
      for (let i = 0; i < lines.length && out.length < 500; i++) {
        re.lastIndex = 0
        let m: RegExpExecArray | null
        while ((m = re.exec(lines[i])) && out.length < 500) {
          if (!m[0].length) break
          out.push({ path: p, line: i + 1, col: m.index + 1, len: m[0].length, text: lines[i] })
        }
      }
    }
    return { hits: out, error: '' }
  }, [deferred, caseSense, regex, ready, content])

  const groups = useMemo(() => {
    const g = new Map<string, Hit[]>()
    for (const h of hits) g.set(h.path, [...(g.get(h.path) ?? []), h])
    return [...g]
  }, [hits])

  return (
    <div className="flex min-h-0 flex-col">
      <div className="px-3 pb-2">
        <div className="flex h-[26px] items-center border border-[var(--line-2)] bg-[var(--editor)] pl-2 pr-1 focus-within:border-[#333]">
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search"
            aria-label="Search in files"
            spellCheck={false}
            className="min-w-0 flex-1 bg-transparent text-[13px] text-[var(--text)] outline-none placeholder:text-[var(--muted)]"
          />
          <IconBtn label="Match case" onClick={() => setCase((v) => !v)} active={caseSense}>
            <span className="mono text-[11px]">Aa</span>
          </IconBtn>
          <IconBtn label="Use regular expression" onClick={() => setRegex((v) => !v)} active={regex}>
            <span className="mono text-[11px]">.*</span>
          </IconBtn>
        </div>
        <p className="mt-2 text-[11px] text-[var(--muted)]">
          {error
            ? <span className="text-[var(--err)]">{error}</span>
            : !ready
              ? 'Indexing files…'
              : deferred.length < 2
                ? `${PATHS.length} files indexed`
                : hits.length
                  ? `${hits.length}${hits.length >= 500 ? '+' : ''} results in ${groups.length} files`
                  : 'No results'}
        </p>
      </div>
      <div className="pb-4">
        {groups.map(([path, hs]) => {
          const shut = collapsed.includes(path)
          return (
            <div key={path}>
              <button
                type="button"
                onClick={() => setCollapsed((c) => (shut ? c.filter((x) => x !== path) : [...c, path]))}
                className="ide-tree-row flex h-[22px] w-full items-center gap-1.5 px-2 text-left text-[13px] text-[var(--text-2)]"
              >
                <ChevronRight aria-hidden size={12} strokeWidth={1.5} className={cn('shrink-0 text-[var(--muted)]', !shut && 'rotate-90')} />
                <FileGlyph path={path} />
                <span className="truncate">{baseName(path)}</span>
                <span className="min-w-0 truncate text-[11px] text-[var(--muted)]">{path.split('/').slice(0, -1).join('/')}</span>
                <span className="mono ml-auto pl-2 text-[11px] text-[var(--muted)]">{hs.length}</span>
              </button>
              {!shut &&
                hs.map((h) => {
                  const lead = Math.max(0, h.col - 1 - 24)
                  const pre = h.text.slice(lead, h.col - 1).trimStart()
                  return (
                    <button
                      key={`${h.line}:${h.col}`}
                      type="button"
                      onClick={() => onReveal(h.path, h.line, h.col, h.len)}
                      className="ide-tree-row mono flex h-[22px] w-full items-center gap-2 pl-8 pr-3 text-left text-[12px] text-[var(--muted)]"
                    >
                      <span className="min-w-0 flex-1 truncate">
                        {lead > 0 && '…'}
                        {pre}
                        <span className="text-[var(--accent)] underline decoration-[var(--accent)]/40 underline-offset-2">{h.text.slice(h.col - 1, h.col - 1 + h.len)}</span>
                        <span className="text-[var(--text-2)]">{h.text.slice(h.col - 1 + h.len, h.col + 80)}</span>
                      </span>
                      <span className="shrink-0 text-[11px]">{h.line}</span>
                    </button>
                  )
                })}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ---------------------------------------------------------- source control */

const ago = (t: number) => {
  const s = Math.max(1, (Date.now() - t) / 1000)
  if (s < 3600) return `${Math.round(s / 60)}m`
  if (s < 86400) return `${Math.round(s / 3600)}h`
  return `${Math.round(s / 86400)}d`
}

export function GitView({ changes, onOpen, onDiscard }: { changes: { path: string; m: 'M' | 'A' | 'D'; local: boolean }[]; onOpen: (p: string) => void; onDiscard: (p: string) => void }) {
  return (
    <div className="pb-4 text-[13px]">
      <div className="flex h-[26px] items-center gap-2 px-4 text-[var(--text-2)]">
        <GitBranch aria-hidden size={13} strokeWidth={1.5} className="shrink-0 text-[var(--muted)]" />
        <span className="mono truncate text-[12px]">{BRANCH}</span>
      </div>

      <p className="mt-3 px-4 text-[11px] text-[var(--muted)]">Changes · {changes.length}</p>
      {changes.length === 0 && <p className="px-4 pt-1 text-[12px] text-[var(--muted)]">Working tree clean.</p>}
      {changes.map((c) => (
        <div key={c.path} className="ide-tree-row group flex h-[22px] items-center gap-1.5 pl-4 pr-2">
          <button type="button" disabled={c.m === 'D'} onClick={() => onOpen(c.path)} className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-[var(--text-2)]">
            <FileGlyph path={c.path} />
            <span className={cn('truncate', c.m === 'D' && 'text-[var(--muted)] line-through decoration-[var(--muted)]')}>{baseName(c.path)}</span>
            <span className="min-w-0 truncate text-[11px] text-[var(--muted)]">{c.path.split('/').slice(0, -1).join('/')}</span>
          </button>
          {c.local && (
            <span className="hidden group-hover:block">
              <IconBtn label={`Discard changes in ${baseName(c.path)}`} onClick={() => onDiscard(c.path)}>
                <Undo2 size={12} strokeWidth={1.5} />
              </IconBtn>
            </span>
          )}
          <span className="mono w-3 text-right text-[11px] text-[var(--text-2)]">{c.m}</span>
        </div>
      ))}

      <p className="mt-4 px-4 text-[11px] text-[var(--muted)]">Recent commits</p>
      {GIT_LOG.length === 0 && <p className="px-4 pt-1 text-[12px] text-[var(--muted)]">No history in this build.</p>}
      {GIT_LOG.map((c) => (
        <div key={c.hash} className="flex items-start gap-2 px-4 py-[3px]" title={new Date(c.time).toLocaleString()}>
          <GitCommitHorizontal aria-hidden size={13} strokeWidth={1.5} className="mt-[2px] shrink-0 text-[var(--muted)]" />
          <span className="line-clamp-2 min-w-0 flex-1 text-[12px] leading-[1.45] text-[var(--text-2)]">{c.subject}</span>
          <span className="mono shrink-0 text-[11px] text-[var(--muted)]">{c.hash}</span>
          <span className="mono w-7 shrink-0 text-right text-[11px] text-[var(--muted)]">{ago(c.time)}</span>
        </div>
      ))}
    </div>
  )
}

/* --------------------------------------------------------------------- run */

const SHELL_TASKS = [
  ['stats', 'Totals, streak, month vs goal'],
  ['week', 'Time per day, last 7 days'],
  ['types', 'Activity types and totals'],
  ['git log', 'Recent commits'],
] as const

export function RunView({ onRun }: { onRun: (cmd: string) => void }) {
  const [scripts, setScripts] = useState<[string, string][]>([])
  useEffect(() => {
    load('package.json').then((t) => {
      try {
        setScripts(Object.entries(JSON.parse(t).scripts ?? {}))
      } catch {
        setScripts([])
      }
    })
  }, [])
  const Row = ({ cmd, desc }: { cmd: string; desc: string }) => (
    <button type="button" onClick={() => onRun(cmd)} className="ide-tree-row group flex h-[26px] w-full items-center gap-2 px-4 text-left">
      <Play aria-hidden size={11} strokeWidth={1.5} className="shrink-0 text-[var(--muted)] group-hover:text-[var(--accent)]" />
      <span className="mono shrink-0 text-[12px] text-[var(--text-2)]">{cmd}</span>
      <span className="min-w-0 truncate text-[11px] text-[var(--muted)]">{desc}</span>
    </button>
  )
  return (
    <div className="pb-4">
      <p className="px-4 pb-1 text-[11px] text-[var(--muted)]">npm scripts</p>
      {scripts.map(([k, v]) => (
        <Row key={k} cmd={`npm run ${k}`} desc={v} />
      ))}
      <p className="mt-4 px-4 pb-1 text-[11px] text-[var(--muted)]">Shell</p>
      {SHELL_TASKS.map(([cmd, desc]) => (
        <Row key={cmd} cmd={cmd} desc={desc} />
      ))}
      <p className="mt-4 flex items-center gap-1.5 px-4 text-[11px] text-[var(--muted)]">
        <CornerDownLeft size={11} strokeWidth={1.5} /> Runs in the terminal panel
      </p>
    </div>
  )
}

/* ---------------------------------------------------------------- settings */

export type Prefs = { minimap: boolean; blink: boolean; fontSize: number }

function Check({ on, label, onToggle }: { on: boolean; label: string; onToggle: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={onToggle} className="ide-tree-row flex h-[28px] w-full items-center justify-between px-4 text-left text-[13px] text-[var(--text-2)]">
      {label}
      <span className={cn('grid size-[14px] place-items-center border', on ? 'border-[var(--text-2)]' : 'border-[var(--line-2)]')}>
        {on && <span className="size-[6px] bg-[var(--text)]" />}
      </span>
    </button>
  )
}

export function SettingsView({ prefs, setPrefs, onResetLayout }: { prefs: Prefs; setPrefs: (fn: (p: Prefs) => Prefs) => void; onResetLayout: () => void }) {
  return (
    <div className="pb-4">
      <p className="px-4 pb-1 text-[11px] text-[var(--muted)]">Editor</p>
      <Check label="Minimap" on={prefs.minimap} onToggle={() => setPrefs((p) => ({ ...p, minimap: !p.minimap }))} />
      <Check label="Cursor blink" on={prefs.blink} onToggle={() => setPrefs((p) => ({ ...p, blink: !p.blink }))} />
      <div className="flex h-[28px] items-center justify-between px-4 text-[13px] text-[var(--text-2)]">
        Font size
        <div className="flex border border-[var(--line-2)]" role="radiogroup" aria-label="Font size">
          {[12, 13, 14].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={prefs.fontSize === n}
              onClick={() => setPrefs((p) => ({ ...p, fontSize: n }))}
              className={cn('mono h-[20px] w-[28px] text-[11px]', prefs.fontSize === n ? 'bg-[var(--raised)] text-[var(--text)]' : 'text-[var(--muted)] hover:text-[var(--text-2)]')}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-4 px-4 pb-1 text-[11px] text-[var(--muted)]">Workbench</p>
      <button type="button" onClick={onResetLayout} className="ide-tree-row flex h-[28px] w-full items-center gap-2 px-4 text-left text-[13px] text-[var(--text-2)]">
        <RotateCcw aria-hidden size={12} strokeWidth={1.5} className="text-[var(--muted)]" /> Reset layout
      </button>
      <p className="mt-4 px-4 text-[11px] leading-[1.6] text-[var(--muted)]">
        Saved edits live in this browser only. The repository is never written to.
      </p>
    </div>
  )
}
