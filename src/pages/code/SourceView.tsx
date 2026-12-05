import { ChevronRight, File, Folder } from 'lucide-react'
import { useEffect, useState } from 'react'
import { cn } from '../../lib/cn'
import { Skeleton } from '../../ui'
import { tokenize, type Tok } from './highlight'
import { langOf, load, PATHS, TREE, type TreeNode } from './vfs'

const START = PATHS.includes('src/pages/Dashboard.tsx') ? 'src/pages/Dashboard.tsx' : PATHS[0]

function Tree({ nodes, depth, open, toggle, active, onPick }: { nodes: TreeNode[]; depth: number; open: Set<string>; toggle: (p: string) => void; active: string; onPick: (p: string) => void }) {
  return (
    <ul role={depth === 0 ? 'tree' : 'group'}>
      {nodes.map((n) => {
        const isOpen = open.has(n.path)
        return (
          <li key={n.path} role="treeitem" aria-expanded={n.dir ? isOpen : undefined} aria-selected={!n.dir && n.path === active}>
            <button
              type="button"
              onClick={() => (n.dir ? toggle(n.path) : onPick(n.path))}
              style={{ paddingLeft: 12 + depth * 14 }}
              className={cn(
                'flex h-[28px] w-full items-center gap-1.5 pr-3 text-left text-[12.5px] transition-colors',
                !n.dir && n.path === active ? 'bg-white/[0.06] text-text' : 'text-text-2 hover:bg-white/[0.03] hover:text-text',
              )}
            >
              {n.dir ? <ChevronRight aria-hidden size={12} strokeWidth={1.5} className={cn('shrink-0 text-muted transition-transform', isOpen && 'rotate-90')} /> : <span className="w-3 shrink-0" />}
              {n.dir ? <Folder aria-hidden size={13} strokeWidth={1.5} className="shrink-0 text-muted" /> : <File aria-hidden size={13} strokeWidth={1.5} className="shrink-0 text-muted" />}
              <span className="truncate">{n.name}</span>
            </button>
            {n.dir && isOpen && <Tree nodes={n.children} depth={depth + 1} open={open} toggle={toggle} active={active} onPick={onPick} />}
          </li>
        )
      })}
    </ul>
  )
}

const parents = (path: string) => path.split('/').slice(0, -1).map((_, i, a) => a.slice(0, i + 1).join('/'))

/** Read-only view of this app's real source: file tree, line numbers, syntax colours. */
export function SourceView() {
  const [path, setPath] = useState(START)
  const [open, setOpen] = useState(() => new Set(parents(START)))
  const [text, setText] = useState<string | null>(null)
  const [toks, setToks] = useState<Tok[][] | null>(null)
  const [treeOpen, setTreeOpen] = useState(false) // phones: the tree is a drawer

  useEffect(() => {
    let alive = true
    setText(null)
    setToks(null)
    load(path).then((t) => {
      if (!alive) return
      setText(t)
      tokenize(t, langOf(path)).then(
        (k) => alive && setToks(k),
        () => {}, // plain text is still shown if colouring fails
      )
    })
    return () => {
      alive = false
    }
  }, [path])

  const toggle = (p: string) =>
    setOpen((s) => {
      const n = new Set(s)
      if (n.has(p)) n.delete(p)
      else n.add(p)
      return n
    })
  const lines = text?.split('\n') ?? []
  const gutter = String(lines.length).length

  return (
    <div className="flex h-full min-h-0">
      <aside className={cn('thin-scroll w-[240px] shrink-0 overflow-y-auto border-r border-line py-2 max-md:absolute max-md:inset-y-0 max-md:left-0 max-md:z-10 max-md:bg-surface-1', !treeOpen && 'max-md:hidden')} aria-label="Files">
        <Tree
          nodes={TREE}
          depth={0}
          open={open}
          toggle={toggle}
          active={path}
          onPick={(p) => {
            setPath(p)
            setTreeOpen(false)
          }}
        />
      </aside>
      <section className="flex min-w-0 flex-1 flex-col" aria-label={`Source of ${path}`}>
        <header className="flex h-10 shrink-0 items-center gap-3 border-b border-line px-4">
          <button type="button" className="rounded-[6px] border border-line px-2 py-0.5 text-[12px] text-text-2 md:hidden" onClick={() => setTreeOpen((v) => !v)} aria-expanded={treeOpen}>
            Files
          </button>
          <span className="num min-w-0 truncate text-[12px] text-text-2">{path}</span>
          <span className="ml-auto shrink-0 text-[11px] text-muted">{text === null ? '' : `${lines.length} lines · `}read only</span>
        </header>
        <div className="thin-scroll min-h-0 flex-1 overflow-auto py-3" tabIndex={0}>
          {text === null ? (
            <div className="flex flex-col gap-2.5 px-4">
              {[60, 42, 75, 30, 55, 68, 24].map((w, i) => (
                <div key={i} style={{ width: `${w}%` }}>
                  <Skeleton className="h-3" />
                </div>
              ))}
            </div>
          ) : (
            <pre className="num min-w-max text-[12.5px] leading-[20px]" style={{ letterSpacing: 0 }}>
              {lines.map((line, i) => (
                <div key={i} className="flex hover:bg-white/[0.025]">
                  <span aria-hidden className="sticky left-0 shrink-0 select-none bg-surface-1 pl-4 pr-4 text-right text-muted/70" style={{ width: `calc(${gutter}ch + 32px)` }}>
                    {i + 1}
                  </span>
                  <code className="pr-6 text-text">
                    {toks?.[i]
                      ? toks[i].map((tk, j) => (
                          <span key={j} style={{ color: tk.c, fontStyle: tk.i ? 'italic' : undefined }}>
                            {tk.t}
                          </span>
                        ))
                      : line}
                    {'\n'}
                  </code>
                </div>
              ))}
            </pre>
          )}
        </div>
      </section>
    </div>
  )
}
