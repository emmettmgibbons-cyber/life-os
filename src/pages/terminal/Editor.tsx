import { useReducedMotion } from 'framer-motion'
import { ChevronRight, FileCode2, FileText, Folder, FolderOpen, Lock, Settings2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from '../../lib/cn'
import { FILES, LANG_LABEL, TOK_CLASS, tokenize, TREE, type FakeFile, type TreeNode } from './files'

const LINE = 20 // px, matches leading-5
const TYPED = FILES.filter((f) => f.typed)

/** Stub content for decoy files in the tree. */
function fileFor(path: string): FakeFile {
  const real = FILES.find((f) => f.path === path)
  if (real) return real
  const ext = path.split('.').pop()
  const lang = ext === 'rs' ? 'rs' : 'ts'
  const kb = ((path.length * 37) % 90) / 10 + 1.2
  return { path, lang, code: `// ${path}\n// ${kb.toFixed(1)} KB · read-only\n// mounted from /opt/life-os/vendor (checksum ok)\n` }
}

/* ───────── File tree ───────── */
function Node({ n, depth, active, onOpen }: { n: TreeNode; depth: number; active: string; onOpen: (p: string) => void }) {
  const [open, setOpen] = useState(depth < 2 || active.startsWith(n.path + '/'))
  const isDir = !!n.children
  const on = active === n.path
  const Icon = isDir ? (open ? FolderOpen : Folder) : /\.(ya?ml|toml)$/.test(n.name) ? Settings2 : /\.md$/.test(n.name) ? FileText : FileCode2
  const known = isDir || FILES.some((f) => f.path === n.path)
  return (
    <li>
      <button
        type="button"
        onClick={() => (isDir ? setOpen((o) => !o) : onOpen(n.path))}
        aria-expanded={isDir ? open : undefined}
        className={cn(
          'group/n flex w-full items-center gap-1.5 rounded-md py-[3px] pr-2 text-left font-mono text-[12px] transition-colors',
          on ? 'bg-accent/[0.1] text-accent' : 'text-text/70 hover:bg-white/[0.04] hover:text-text',
        )}
        style={{ paddingLeft: 6 + depth * 12 }}
      >
        {isDir ? <ChevronRight className={cn('size-3 shrink-0 text-muted transition-transform', open && 'rotate-90')} /> : <span className="w-3 shrink-0" />}
        <Icon className={cn('size-3.5 shrink-0', on ? 'text-accent' : isDir ? 'text-muted' : 'text-muted/80 group-hover/n:text-text/80')} />
        <span className="truncate">{n.name}</span>
        {!known && <Lock className="ml-auto size-2.5 shrink-0 text-muted/50" />}
      </button>
      {isDir && open && (
        <ul>
          {n.children!.map((c) => (
            <Node key={c.path} n={c} depth={depth + 1} active={active} onOpen={onOpen} />
          ))}
        </ul>
      )}
    </li>
  )
}

export function FileTree({ active, onOpen, className }: { active: string; onOpen: (p: string) => void; className?: string }) {
  return (
    <div className={cn('flex min-h-0 flex-col', className)}>
      <p className="label flex items-center justify-between px-3 pb-2 pt-3 !text-[9.5px]">
        <span>// explorer</span>
        <span className="text-muted/60">life-os</span>
      </p>
      <ul className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-1.5 pb-3">
        {TREE.map((n) => (
          <Node key={n.path} n={n} depth={0} active={active} onOpen={onOpen} />
        ))}
      </ul>
    </div>
  )
}

/* ───────── Editor: types the open file on its own, then moves to the next one ───────── */
export function Editor({ path, onPath, className }: { path: string; onPath: (p: string) => void; className?: string }) {
  const reduce = useReducedMotion()
  const file = useMemo(() => fileFor(path), [path])
  const toks = useMemo(() => tokenize(file.code, file.lang), [file])
  const [n, setN] = useState(0)
  const scroller = useRef<HTMLDivElement>(null)
  const userScrolled = useRef(0)

  // typing loop
  useEffect(() => {
    const code = file.code
    if (reduce) {
      setN(code.length)
      return
    }
    let i = 0
    let timer: ReturnType<typeof setTimeout>
    setN(0)
    const tick = () => {
      if (i >= code.length) {
        // hold, then open the next typed file
        timer = setTimeout(() => {
          const idx = TYPED.findIndex((f) => f.path === file.path)
          onPath(TYPED[(idx + 1) % TYPED.length].path)
        }, 2600)
        return
      }
      let step = 1 + (Math.random() < 0.35 ? 1 : 0) + (Math.random() < 0.12 ? 2 : 0)
      // indentation after a newline appears at once, like an editor auto-indent
      if (code[i] === '\n') {
        step = 1
        while (code[i + step] === ' ' || code[i + step] === '\t') step++
      }
      i = Math.min(code.length, i + step)
      setN(i)
      const ch = code[i - 1]
      const delay = ch === '\n' ? 110 + Math.random() * 140 : Math.random() < 0.015 ? 550 + Math.random() * 500 : 26 + Math.random() * 38
      timer = setTimeout(tick, delay)
    }
    timer = setTimeout(tick, 400)
    return () => clearTimeout(timer)
  }, [file, reduce, onPath])

  const typed = file.code.slice(0, n)
  const lines = typed.split('\n')
  const caretLine = lines.length
  const caretCol = lines[lines.length - 1].length + 1
  const total = file.code.split('\n').length
  const done = n >= file.code.length

  // follow the caret unless the user scrolled in the last few seconds
  useEffect(() => {
    const el = scroller.current
    if (!el || Date.now() - userScrolled.current < 3000) return
    const target = caretLine * LINE - el.clientHeight + LINE * 3
    if (target > el.scrollTop || caretLine * LINE < el.scrollTop) el.scrollTop = Math.max(0, target)
  }, [caretLine])

  // render tokens up to n characters
  const out: React.ReactNode[] = []
  let used = 0
  for (let k = 0; k < toks.length && used < n; k++) {
    const t = toks[k]
    const v = t.v.length + used > n ? t.v.slice(0, n - used) : t.v
    used += v.length
    out.push(
      t.t === 'ws' ? (
        v
      ) : (
        <span key={k} className={TOK_CLASS[t.t]}>
          {v}
        </span>
      ),
    )
  }

  return (
    <div className={cn('flex min-h-0 flex-col', className)}>
      {/* tabs */}
      <div className="no-scrollbar flex shrink-0 overflow-x-auto border-b border-white/[0.06]">
        {[...new Set([...TYPED.map((f) => f.path), path])].map((p) => {
          const on = p === path
          return (
            <button
              key={p}
              type="button"
              onClick={() => onPath(p)}
              className={cn(
                'relative flex shrink-0 items-center gap-1.5 border-r border-white/[0.05] px-3 py-2 font-mono text-[11.5px] transition-colors',
                on ? 'bg-white/[0.04] text-text' : 'text-muted hover:text-text',
              )}
            >
              {on && <span className="absolute inset-x-0 top-0 h-px bg-accent shadow-[0_0_8px_rgb(var(--accent-rgb)/0.9)]" />}
              {p.split('/').pop()}
              {on && !done && <span className="size-1.5 rounded-full bg-accent/80" title="unsaved" />}
            </button>
          )
        })}
      </div>
      <p className="shrink-0 truncate px-4 pt-2 font-mono text-[10.5px] text-muted/70">{file.path.split('/').join(' › ')}</p>

      {/* code */}
      <div
        ref={scroller}
        onWheel={() => (userScrolled.current = Date.now())}
        onTouchMove={() => (userScrolled.current = Date.now())}
        className="no-scrollbar relative min-h-0 flex-1 overflow-auto py-2 font-mono text-[12.5px] leading-5"
      >
        <span aria-hidden className="pointer-events-none absolute inset-x-0 bg-white/[0.035]" style={{ top: 8 + (caretLine - 1) * LINE, height: LINE }} />
        <div className="relative flex min-w-max">
          <div aria-hidden className="sticky left-0 z-[1] w-11 shrink-0 select-none bg-[rgba(10,10,12,0.85)] pr-3 text-right text-muted/40">
            {Array.from({ length: Math.max(caretLine, 1) }, (_, i) => (
              <div key={i} className={i + 1 === caretLine ? 'text-text/70' : undefined}>
                {i + 1}
              </div>
            ))}
          </div>
          <pre className="whitespace-pre pl-3 pr-6 [tab-size:4]" aria-label={`${file.path} source`}>
            <code>
              {out}
              <span className="blink ml-px inline-block h-[15px] w-[7px] translate-y-[3px] bg-accent/90" aria-hidden />
            </code>
          </pre>
        </div>
      </div>

      {/* status bar */}
      <div className="flex shrink-0 items-center gap-3 border-t border-white/[0.06] px-3 py-1.5 font-mono text-[10.5px] text-muted">
        <span className={cn('flex items-center gap-1.5', done ? 'text-muted' : 'text-accent')}>
          <span className={cn('size-1.5 rounded-full', done ? 'bg-muted/60' : 'blink bg-accent')} />
          {done ? 'saved' : 'writing'}
        </span>
        <span>
          Ln {caretLine}, Col {caretCol}
        </span>
        <span className="hidden sm:inline">
          {caretLine}/{total} lines
        </span>
        <span className="ml-auto">{LANG_LABEL[file.lang]}</span>
        <span className="hidden sm:inline">UTF-8</span>
      </div>
    </div>
  )
}
