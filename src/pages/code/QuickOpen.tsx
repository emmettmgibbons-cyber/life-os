import { ChevronRight } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from '../../lib/cn'
import { baseName, PATHS } from './vfs'
import { FileGlyph } from './Views'

export type Command = { id: string; label: string; keys?: string; run: () => void }

type Item = { kind: 'file'; path: string; marks: number[] } | { kind: 'cmd'; cmd: Command; marks: number[] } | { kind: 'line'; line: number }

/** Subsequence match; lower score is better. */
function fuzzy(q: string, s: string): { score: number; marks: number[] } | null {
  if (!q) return { score: 0, marks: [] }
  const lq = q.toLowerCase()
  const ls = s.toLowerCase()
  const marks: number[] = []
  let j = 0
  let score = 0
  let last = -1
  for (let i = 0; i < ls.length && j < lq.length; i++) {
    if (ls[i] === lq[j]) {
      marks.push(i)
      score += last < 0 ? i : i - last - 1
      last = i
      j++
    }
  }
  return j === lq.length ? { score, marks } : null
}

function Marked({ text, marks, offset = 0 }: { text: string; marks: number[]; offset?: number }) {
  const set = new Set(marks.map((m) => m - offset))
  return (
    <>
      {[...text].map((c, i) =>
        set.has(i) ? (
          <span key={i} className="text-[var(--accent)]">
            {c}
          </span>
        ) : (
          c
        ),
      )}
    </>
  )
}

type Props = {
  initial: string
  recent: string[]
  commands: Command[]
  lineCount: number
  onOpen: (path: string) => void
  onLine: (line: number) => void
  onClose: () => void
}

export function QuickOpen({ initial, recent, commands, lineCount, onOpen, onLine, onClose }: Props) {
  const [q, setQ] = useState(initial)
  const [idx, setIdx] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => {
    input.current?.focus()
    const len = input.current?.value.length ?? 0
    input.current?.setSelectionRange(len, len)
  }, [])

  const items = useMemo((): Item[] => {
    if (q.startsWith(':')) {
      const n = parseInt(q.slice(1), 10)
      return Number.isFinite(n) ? [{ kind: 'line', line: Math.min(Math.max(1, n), lineCount) }] : []
    }
    if (q.startsWith('>')) {
      const t = q.slice(1).trim()
      return commands
        .map((cmd) => ({ cmd, m: fuzzy(t, cmd.label) }))
        .filter((x) => x.m)
        .sort((a, b) => a.m!.score - b.m!.score)
        .map((x) => ({ kind: 'cmd', cmd: x.cmd, marks: x.m!.marks }))
    }
    if (!q.trim()) {
      const rest = PATHS.filter((p) => !recent.includes(p))
      return [...recent.filter((p) => PATHS.includes(p)), ...rest].slice(0, 60).map((path) => ({ kind: 'file', path, marks: [] }))
    }
    const query = q.replace(/\s+/g, '')
    return PATHS.map((path) => {
      const name = baseName(path)
      const inName = fuzzy(query, name)
      if (inName) return { path, score: inName.score, marks: inName.marks.map((m) => m + path.length - name.length) }
      const inPath = fuzzy(query, path)
      return inPath ? { path, score: inPath.score + 100, marks: inPath.marks } : null
    })
      .filter((x): x is { path: string; score: number; marks: number[] } => !!x)
      .sort((a, b) => a.score - b.score || a.path.length - b.path.length)
      .slice(0, 60)
      .map((x) => ({ kind: 'file', path: x.path, marks: x.marks }))
  }, [q, recent, commands, lineCount])

  useEffect(() => setIdx(0), [q])
  useEffect(() => {
    list.current?.querySelector(`[data-i="${idx}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [idx])

  const choose = (it: Item | undefined) => {
    if (!it) return
    onClose()
    if (it.kind === 'file') onOpen(it.path)
    else if (it.kind === 'cmd') it.cmd.run()
    else onLine(it.line)
  }

  return (
    <div className="absolute inset-0 z-50" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-label="Quick open"
        className="absolute left-1/2 top-[44px] w-[min(560px,calc(100vw-24px))] -translate-x-1/2 border border-[var(--line-2)] bg-[var(--panel)]"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex h-[36px] items-center gap-2 border-b border-[var(--line)] px-3">
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose()
              else if (e.key === 'ArrowDown') {
                e.preventDefault()
                setIdx((i) => Math.min(items.length - 1, i + 1))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setIdx((i) => Math.max(0, i - 1))
              } else if (e.key === 'Enter') {
                e.preventDefault()
                choose(items[idx])
              }
            }}
            placeholder="Search files by name  ·  > for commands  ·  : to go to line"
            aria-label="Search files"
            aria-controls="ide-quick-list"
            spellCheck={false}
            className="min-w-0 flex-1 bg-transparent text-[13px] text-[var(--text)] outline-none placeholder:text-[var(--muted)]"
          />
        </div>
        <div ref={list} id="ide-quick-list" role="listbox" className="ide-scroll max-h-[min(360px,60vh)] overflow-y-auto py-1">
          {items.length === 0 && <p className="px-3 py-1.5 text-[12px] text-[var(--muted)]">{q.startsWith(':') ? `Type a line number between 1 and ${lineCount}` : 'No matching results'}</p>}
          {items.map((it, i) => (
            <div
              key={it.kind === 'file' ? it.path : it.kind === 'cmd' ? it.cmd.id : 'line'}
              data-i={i}
              role="option"
              aria-selected={i === idx}
              onMouseMove={() => setIdx(i)}
              onClick={() => choose(it)}
              className={cn('flex h-[26px] items-center gap-2 px-3 text-[13px]', i === idx ? 'bg-[var(--raised)] text-[var(--text)]' : 'text-[var(--text-2)]')}
            >
              {it.kind === 'file' && (
                <>
                  <FileGlyph path={it.path} />
                  <span className="shrink-0">
                    <Marked text={baseName(it.path)} marks={it.marks} offset={it.path.length - baseName(it.path).length} />
                  </span>
                  <span className="min-w-0 truncate text-[12px] text-[var(--muted)]">{it.path.split('/').slice(0, -1).join('/')}</span>
                  {!q && recent.includes(it.path) && i < recent.length && <span className="ml-auto shrink-0 text-[11px] text-[var(--muted)]">recently opened</span>}
                </>
              )}
              {it.kind === 'cmd' && (
                <>
                  <ChevronRight aria-hidden size={12} strokeWidth={1.5} className="shrink-0 text-[var(--muted)]" />
                  <span className="min-w-0 flex-1 truncate">
                    <Marked text={it.cmd.label} marks={it.marks} />
                  </span>
                  {it.cmd.keys && <kbd className="mono shrink-0 text-[11px] text-[var(--muted)]">{it.cmd.keys}</kbd>}
                </>
              )}
              {it.kind === 'line' && <span>Go to line {it.line}</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
