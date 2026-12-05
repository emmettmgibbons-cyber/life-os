import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import './code.css'
import { ChevronRight, ChevronsDownUp, CircleX, Files, GitBranch, Minus, Play, Plus, Search, Settings, TriangleAlert, X, type LucideIcon } from 'lucide-react'
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type DragEvent, type PointerEvent as RPointerEvent } from 'react'
import type { HighlighterCore } from 'shiki/core'
import { useLocalStorage } from '../../hooks/useLocalStorage'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { cn } from '../../lib/cn'
import { useUI } from '../../lib/ui'
import { CodeEditor, type Cursor, type Reveal, type ViewState } from './Editor'
import { highlighter } from './highlight'
import { Panel, type OutLine, type PanelTab, type Problem } from './Panel'
import { QuickOpen, type Command } from './QuickOpen'
import { baseName, BRANCH, GIT_STATUS, LANG_LABEL, langOf, load, loadAll, PATHS, PROJECT, TREE } from './vfs'
import { Explorer, FileGlyph, GitView, IconBtn, RunView, SearchView, SettingsView, SideHeader, type Marker, type Prefs } from './Views'

type View = 'files' | 'search' | 'git' | 'run' | 'settings'
type Layout = { sideW: number; sideOpen: boolean; view: View; panelH: number; panelOpen: boolean; panelTab: PanelTab }

const RAIL: [View, LucideIcon, string, string][] = [
  ['files', Files, 'Explorer', 'Ctrl Shift E'],
  ['search', Search, 'Search', 'Ctrl Shift F'],
  ['git', GitBranch, 'Source control', 'Ctrl Shift G'],
  ['run', Play, 'Run', ''],
]
const VIEW_TITLE: Record<View, string> = { files: 'Explorer', search: 'Search', git: 'Source control', run: 'Run', settings: 'Settings' }

const isSmallScreen = () => window.matchMedia('(max-width: 767px)').matches
const defaultLayout = (): Layout => ({ sideW: 240, sideOpen: !isSmallScreen(), view: 'files', panelH: 220, panelOpen: !isSmallScreen(), panelTab: 'terminal' })
const DEFAULT_TABS = { tabs: ['src/pages/Dashboard.tsx', 'src/App.tsx', 'src/index.css'], active: 'src/pages/Dashboard.tsx' as string | null }
const DEFAULT_PREFS: Prefs = { minimap: true, blink: true, fontSize: 13 }
const DECL = /^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:function\*?\s+(\w+)|(?:const|let)\s+(\w+)\s*(?::[^=]+)?=\s*(?:memo\(|forwardRef\(|useCallback\(|async\s*)?(?:\(|function\b|\w+\s*=>)|class\s+(\w+)|(?:type|interface)\s+(\w+))/
const NOTE = /(?:\/\/|\/\*|^\s*\*)\s*(TODO|FIXME|HACK|XXX)\b:?\s*(.*)$/
const MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
const MOD = MAC ? '⌘' : 'Ctrl'

/** Enclosing declarations of a line, outermost first. */
function symbolsAt(lines: string[], line: number): string[] {
  const out: string[] = []
  let target = Infinity
  for (let i = Math.min(line, lines.length - 1); i >= 0; i--) {
    const l = lines[i]
    if (!l.trim()) continue
    const ind = l.length - l.trimStart().length
    if (i !== line && ind >= target) continue
    const m = DECL.exec(l)
    if (m && (i === line || ind < target)) out.unshift(m[1] ?? m[2] ?? m[3] ?? m[4])
    target = Math.min(target, ind)
    if (target === 0 && i !== line) break
  }
  return out.slice(-2)
}

function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 5000)
    return () => clearInterval(id)
  }, [])
  return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function drag(e: RPointerEvent, onMove: (dx: number, dy: number) => void, setActive: (b: boolean) => void) {
  e.preventDefault()
  const x0 = e.clientX
  const y0 = e.clientY
  setActive(true)
  const move = (ev: PointerEvent) => onMove(ev.clientX - x0, ev.clientY - y0)
  const up = () => {
    setActive(false)
    document.body.style.cursor = ''
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
}

export default function CodePage() {
  const { navigate } = useUI()
  const small = useMediaQuery('(max-width: 767px)')
  const [layout, setLayout] = useLocalStorage<Layout>('code:layout', defaultLayout())
  const [tabState, setTabState] = useLocalStorage('code:tabs', DEFAULT_TABS)
  const [prefs, setPrefs] = useLocalStorage<Prefs>('code:prefs', DEFAULT_PREFS)
  const [saved, setSaved] = useLocalStorage<Record<string, string>>('code:saved', {})
  const [expanded, setExpanded] = useLocalStorage<string[]>('code:expanded', ['src', 'src/pages'])
  const [dirty, setDirty] = useState<Record<string, string>>({})
  const [loaded, setLoaded] = useState<Record<string, string>>({})
  const [hl, setHl] = useState<HighlighterCore | null>(null)
  const [cursor, setCursor] = useState<Cursor>({ line: 1, col: 1, sel: 0 })
  const [reveal, setReveal] = useState<{ path: string; r: Reveal } | null>(null)
  const [quick, setQuick] = useState<{ initial: string; n: number } | null>(null)
  const [exec, setExec] = useState<{ cmd: string; n: number } | null>(null)
  const [output, setOutput] = useState<OutLine[]>([])
  const [searchFocus, setSearchFocus] = useState(0)
  const [sashSide, setSashSide] = useState(false)
  const [sashPanel, setSashPanel] = useState(false)
  const [dragTab, setDragTab] = useState<string | null>(null)
  const closed = useRef<string[]>([])
  const views = useRef<Record<string, ViewState>>({})
  const seq = useRef(0)
  const body = useRef<HTMLDivElement>(null)
  const clock = useClock()

  const tabs = useMemo(() => tabState.tabs.filter((p) => PATHS.includes(p)), [tabState.tabs])
  const active = tabState.active && tabs.includes(tabState.active) ? tabState.active : (tabs[0] ?? null)
  const sideOpen = layout.sideOpen
  const log = useCallback((src: string, text: string) => setOutput((o) => [...o.slice(-200), { ts: Date.now(), src, text }]), [])

  // fonts, highlighter, and every file in the background (search + problems)
  useEffect(() => {
    highlighter().then((h) => {
      setHl(h)
      log('shiki', `loaded ${h.getLoadedLanguages().length} grammars · theme life-os-vesper`)
    })
    loadAll().then((all) => {
      setLoaded(Object.fromEntries(all))
      log('vfs', `indexed ${all.length} files from ${PROJECT}`)
    })
  }, [log])
  useEffect(() => {
    if (active && loaded[active] === undefined) load(active).then((t) => setLoaded((l) => ({ ...l, [active]: t })))
  }, [active, loaded])

  const original = useCallback((p: string) => loaded[p], [loaded])
  const content = useCallback((p: string) => dirty[p] ?? saved[p] ?? loaded[p], [dirty, saved, loaded])
  // search + problems read a deferred copy so typing never waits on a workspace scan
  const lazyDirty = useDeferredValue(dirty)
  const lazyContent = useCallback((p: string) => lazyDirty[p] ?? saved[p] ?? loaded[p], [lazyDirty, saved, loaded])
  const marker = useCallback((p: string): Marker => (dirty[p] !== undefined || saved[p] !== undefined ? 'M' : GIT_STATUS[p]), [dirty, saved])

  const problems = useMemo(() => {
    const out: Problem[] = []
    for (const p of PATHS) {
      const text = lazyContent(p)
      if (!text) continue
      text.split('\n').forEach((l, i) => {
        const m = NOTE.exec(l)
        if (m) out.push({ path: p, line: i + 1, col: (m.index ?? 0) + m[0].indexOf(m[1]) + 1, tag: m[1], text: `${m[1]}${m[2] ? `: ${m[2].replace(/\*\/\s*$/, '').trim()}` : ''}` })
      })
    }
    return out
  }, [lazyContent])

  /* ------------------------------------------------------------ actions */

  const setL = useCallback((patch: Partial<Layout> | ((l: Layout) => Partial<Layout>)) => setLayout((l) => ({ ...l, ...(typeof patch === 'function' ? patch(l) : patch) })), [setLayout])

  const open = useCallback(
    (path: string) => {
      setTabState((s) => ({ tabs: s.tabs.includes(path) ? s.tabs : [...s.tabs, path], active: path }))
      if (isSmallScreen()) setL({ sideOpen: false })
    },
    [setTabState, setL],
  )

  const revealAt = useCallback(
    (path: string, line: number, col: number, len = 0) => {
      open(path)
      setReveal({ path, r: { line, col, len, n: ++seq.current } })
    },
    [open],
  )

  const close = useCallback(
    (path: string | null) => {
      if (!path) return
      closed.current = [...closed.current.filter((p) => p !== path), path].slice(-20)
      setTabState((s) => {
        const i = s.tabs.indexOf(path)
        const next = s.tabs.filter((p) => p !== path)
        const act = s.active === path ? (next[i] ?? next[i - 1] ?? null) : s.active
        return { tabs: next, active: act }
      })
    },
    [setTabState],
  )

  const reopen = useCallback(() => {
    const p = closed.current.pop()
    if (p) open(p)
  }, [open])

  const save = useCallback(
    (path: string | null) => {
      if (!path || dirty[path] === undefined) return
      const text = dirty[path]
      setSaved((s) => {
        const n = { ...s }
        if (text === original(path)) delete n[path]
        else n[path] = text
        return n
      })
      setDirty((d) => {
        const n = { ...d }
        delete n[path]
        return n
      })
      log('fs', `saved ${path} · ${new Blob([text]).size} bytes · stored in this browser`)
    },
    [dirty, original, setSaved, log],
  )

  const discard = useCallback(
    (path: string) => {
      setSaved((s) => {
        const n = { ...s }
        delete n[path]
        return n
      })
      setDirty((d) => {
        const n = { ...d }
        delete n[path]
        return n
      })
      delete views.current[path]
      log('git', `discarded changes in ${path}`)
    },
    [setSaved, log],
  )

  const showView = useCallback(
    (v: View) => {
      setL((l) => (l.view === v && l.sideOpen ? { sideOpen: false } : { view: v, sideOpen: true }))
      if (v === 'search') setSearchFocus((n) => n + 1)
    },
    [setL],
  )

  const run = useCallback(
    (cmd: string) => {
      setL({ panelOpen: true, panelTab: 'terminal' })
      setExec({ cmd, n: ++seq.current })
      log('task', `> ${cmd}`)
    },
    [setL, log],
  )

  const cycle = useCallback(
    (d: number) => {
      if (!active || tabs.length < 2) return
      const i = tabs.indexOf(active)
      setTabState((s) => ({ ...s, active: tabs[(i + d + tabs.length) % tabs.length] }))
    },
    [active, tabs, setTabState],
  )

  const toggleSide = useCallback(() => setL((l) => ({ sideOpen: !l.sideOpen })), [setL])
  const togglePanel = useCallback(() => setL((l) => ({ panelOpen: !l.panelOpen })), [setL])
  const openQuick = useCallback((initial = '') => setQuick({ initial, n: ++seq.current }), [])

  const commands: Command[] = useMemo(
    () => [
      { id: 'side', label: 'View: Toggle sidebar', keys: `${MOD} B`, run: toggleSide },
      { id: 'panel', label: 'View: Toggle panel', keys: `${MOD} J`, run: togglePanel },
      { id: 'explorer', label: 'View: Show explorer', keys: `${MOD} Shift E`, run: () => setL({ view: 'files', sideOpen: true }) },
      { id: 'search', label: 'Search: Find in files', keys: `${MOD} Shift F`, run: () => showView('search') },
      { id: 'git', label: 'View: Show source control', keys: `${MOD} Shift G`, run: () => setL({ view: 'git', sideOpen: true }) },
      { id: 'run', label: 'View: Show run and tasks', run: () => setL({ view: 'run', sideOpen: true }) },
      { id: 'terminal', label: 'Terminal: Focus terminal', keys: 'Ctrl `', run: () => setL({ panelOpen: true, panelTab: 'terminal' }) },
      { id: 'problems', label: 'View: Show problems', run: () => setL({ panelOpen: true, panelTab: 'problems' }) },
      { id: 'minimap', label: 'Editor: Toggle minimap', run: () => setPrefs((p) => ({ ...p, minimap: !p.minimap })) },
      { id: 'blink', label: 'Editor: Toggle cursor blink', run: () => setPrefs((p) => ({ ...p, blink: !p.blink })) },
      { id: 'goto', label: 'Go to line…', keys: `${MOD} G`, run: () => openQuick(':') },
      { id: 'save', label: 'File: Save', keys: `${MOD} S`, run: () => save(active) },
      { id: 'revert', label: 'File: Revert file', run: () => active && discard(active) },
      { id: 'close', label: 'View: Close editor', keys: 'Alt W', run: () => close(active) },
      { id: 'reopen', label: 'View: Reopen closed editor', keys: 'Alt Shift T', run: reopen },
      { id: 'build', label: 'Tasks: Run build', run: () => run('npm run build') },
      { id: 'reset', label: 'View: Reset layout', run: () => setLayout(defaultLayout()) },
      { id: 'home', label: 'Go to dashboard', run: () => navigate('dashboard') },
    ],
    [toggleSide, togglePanel, setL, showView, setPrefs, openQuick, save, active, discard, close, reopen, run, setLayout, navigate],
  )

  /* ---------------------------------------------------------- shortcuts */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      const mod = e.metaKey || e.ctrlKey
      const k = e.key.toLowerCase()
      const hit = (fn: () => void) => {
        e.preventDefault()
        fn()
      }
      if (mod && e.shiftKey && k === 'p') return hit(() => openQuick('>'))
      if (mod && e.shiftKey && k === 'f') return hit(() => {
          setL({ view: 'search', sideOpen: true })
          setSearchFocus((n) => n + 1)
        })
      if (mod && e.shiftKey && k === 'e') return hit(() => setL({ view: 'files', sideOpen: true }))
      if (mod && e.shiftKey && k === 'g') return hit(() => setL({ view: 'git', sideOpen: true }))
      if ((mod || e.altKey) && e.shiftKey && k === 't') return hit(reopen)
      if (mod && (k === 'k' || k === 'p')) return hit(() => openQuick(''))
      if (mod && k === 'g') return hit(() => openQuick(':'))
      if (mod && k === 'b') return hit(toggleSide)
      if (mod && k === 'j') return hit(togglePanel)
      if (e.ctrlKey && e.code === 'Backquote') return hit(() => setL((l) => ({ panelOpen: !(l.panelOpen && l.panelTab === 'terminal'), panelTab: 'terminal' })))
      if (mod && k === 's') return hit(() => save(active))
      if ((mod || e.altKey) && !e.shiftKey && e.code === 'KeyW') return hit(() => close(active))
      if (e.altKey && e.code === 'BracketRight') return hit(() => cycle(1))
      if (e.altKey && e.code === 'BracketLeft') return hit(() => cycle(-1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openQuick, setL, reopen, toggleSide, togglePanel, save, close, active, cycle])

  /* ------------------------------------------------------------- tabs dnd */

  const onTabDragOver = (e: DragEvent, over: string) => {
    if (!dragTab) return
    e.preventDefault()
    if (over === dragTab) return
    setTabState((s) => {
      const t = s.tabs.filter((p) => p !== dragTab)
      t.splice(s.tabs.indexOf(over), 0, dragTab)
      return { ...s, tabs: t }
    })
  }

  /* ----------------------------------------------------------- derived */

  const value = active ? content(active) : undefined
  const lang = active ? langOf(active) : 'typescript'
  const lines = useMemo(() => (value ?? '').split('\n'), [value])
  const symbols = useMemo(() => symbolsAt(lines, cursor.line - 1), [lines, cursor.line])
  const changes = useMemo(() => {
    const m = new Map<string, { path: string; m: 'M' | 'A' | 'D'; local: boolean }>()
    for (const [p, s] of Object.entries(GIT_STATUS)) m.set(p, { path: p, m: s, local: false })
    for (const p of [...Object.keys(saved), ...Object.keys(dirty)]) m.set(p, { path: p, m: GIT_STATUS[p] === 'A' ? 'A' : 'M', local: true })
    return [...m.values()].sort((a, b) => a.path.localeCompare(b.path))
  }, [saved, dirty])
  const sideW = Math.min(layout.sideW, small ? 280 : 520)
  const zen = !layout.sideOpen && !layout.panelOpen

  const revealInExplorer = (dir: string) => {
    const parts = dir.split('/')
    setExpanded((x) => [...new Set([...x, ...parts.map((_, i) => parts.slice(0, i + 1).join('/'))])])
    setL({ view: 'files', sideOpen: true })
  }

  return (
    <div className="ide">
      {/* title bar */}
      <header className="relative flex h-[36px] shrink-0 items-center border-b border-[var(--line)] bg-[var(--panel)] px-3">
        <div className="group flex items-center gap-2">
          {(
            [
              ['Back to dashboard', X, () => navigate('dashboard')],
              ['Toggle panel', Minus, togglePanel],
              [zen ? 'Exit zen layout' : 'Zen layout', Plus, () => setL(zen ? { sideOpen: true, panelOpen: true } : { sideOpen: false, panelOpen: false })],
            ] as const
          ).map(([label, Icon, fn]) => (
            <button key={label} type="button" aria-label={label} title={label} onClick={fn} className="grid size-[11px] place-items-center rounded-full bg-[#2a2a2a] text-transparent group-hover:text-[#0a0a0a] hover:bg-[#3a3a3a]">
              <Icon size={7} strokeWidth={2.5} />
            </button>
          ))}
        </div>
        <div className="mono pointer-events-none absolute left-1/2 hidden max-w-[40vw] -translate-x-1/2 truncate text-[12px] text-[var(--muted)] sm:block">
          {PROJECT} — {BRANCH}
        </div>
        <button
          type="button"
          onClick={() => openQuick('')}
          className="ml-auto flex h-[24px] w-[24px] items-center gap-2 border border-[var(--line-2)] bg-[var(--editor)] px-[5px] text-[12px] text-[var(--muted)] hover:border-[#333] hover:text-[var(--text-2)] sm:w-[min(260px,28vw)] sm:px-2"
          aria-label="Search files"
        >
          <Search size={12} strokeWidth={1.5} className="shrink-0" />
          <span className="hidden truncate sm:inline">Search files</span>
          <kbd className="mono ml-auto hidden shrink-0 text-[11px] text-[var(--muted)] sm:inline">{MOD} K</kbd>
        </button>
      </header>

      <div ref={body} className="relative flex min-h-0 flex-1">
        {/* activity rail */}
        <nav aria-label="Views" className="flex w-[44px] shrink-0 flex-col items-center border-r border-[var(--line)] bg-[var(--panel)] py-1">
          {RAIL.map(([v, Icon, label, keys]) => (
            <RailBtn key={v} label={label} keys={keys} active={layout.view === v && sideOpen} onClick={() => showView(v)} icon={Icon} />
          ))}
          <div className="mt-auto" />
          <RailBtn label="Settings" keys="" active={layout.view === 'settings' && sideOpen} onClick={() => showView('settings')} icon={Settings} />
        </nav>

        {/* sidebar */}
        {sideOpen && (
          <aside
            aria-label={VIEW_TITLE[layout.view]}
            className={cn('flex min-h-0 shrink-0 flex-col border-r border-[var(--line)] bg-[var(--panel)]', small && 'absolute bottom-0 left-[44px] top-0 z-30')}
            style={{ width: small ? Math.min(sideW, window.innerWidth - 60) : sideW }}
          >
            <SideHeader title={VIEW_TITLE[layout.view]}>
              {layout.view === 'files' && (
                <IconBtn label="Collapse folders" onClick={() => setExpanded(() => [])}>
                  <ChevronsDownUp size={13} strokeWidth={1.5} />
                </IconBtn>
              )}
            </SideHeader>
            <div className="ide-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
              {layout.view === 'files' && (
                <>
                  <p className="flex h-[22px] items-center gap-1 px-2 text-[11px] text-[var(--muted)]">
                    <ChevronRight aria-hidden size={12} strokeWidth={1.5} className="rotate-90" />
                    {PROJECT}
                  </p>
                  <Explorer tree={TREE} active={active ?? undefined} expanded={expanded} setExpanded={setExpanded} onOpen={open} marker={marker} />
                </>
              )}
              {layout.view === 'search' && <SearchView content={lazyContent} onReveal={revealAt} autoFocus={searchFocus} />}
              {layout.view === 'git' && <GitView changes={changes} onOpen={open} onDiscard={discard} />}
              {layout.view === 'run' && <RunView onRun={run} />}
              {layout.view === 'settings' && <SettingsView prefs={prefs} setPrefs={setPrefs} onResetLayout={() => setLayout(defaultLayout())} />}
            </div>
            {!small && (
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize sidebar"
                data-active={sashSide}
                className="ide-sash ide-sash-v absolute bottom-0 top-0 z-20 w-[5px] cursor-col-resize"
                style={{ left: 44 + sideW - 3 }}
                onPointerDown={(e) => {
                  const w0 = sideW
                  document.body.style.cursor = 'col-resize'
                  drag(e, (dx) => {
                    const w = w0 + dx
                    if (w < 120) setL({ sideOpen: false })
                    else setL({ sideOpen: true, sideW: Math.min(520, Math.max(170, w)) })
                  }, setSashSide)
                }}
                onDoubleClick={() => setL({ sideW: 240 })}
              />
            )}
          </aside>
        )}
        {small && sideOpen && <div aria-hidden className="absolute inset-0 left-[44px] z-20 bg-black/50" onClick={() => setL({ sideOpen: false })} />}

        {/* editor + panel */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex min-h-0 flex-1 flex-col">
            {/* tabs */}
            <div role="tablist" aria-label="Open editors" className="no-scrollbar flex h-[34px] shrink-0 overflow-x-auto overflow-y-hidden bg-[var(--panel)]">
              {tabs.map((p) => {
                const on = p === active
                return (
                  <div
                    key={p}
                    role="tab"
                    aria-selected={on}
                    tabIndex={on ? 0 : -1}
                    draggable
                    data-active={on}
                    data-dirty={dirty[p] !== undefined}
                    title={p}
                    onClick={() => setTabState((s) => ({ ...s, active: p }))}
                    onAuxClick={(e) => e.button === 1 && close(p)}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowRight') cycle(1)
                      if (e.key === 'ArrowLeft') cycle(-1)
                    }}
                    onDragStart={(e) => {
                      setDragTab(p)
                      e.dataTransfer.effectAllowed = 'move'
                      e.dataTransfer.setData('text/plain', p)
                    }}
                    onDragOver={(e) => onTabDragOver(e, p)}
                    onDragEnd={() => setDragTab(null)}
                    className={cn(
                      'ide-tab relative flex h-full shrink-0 items-center gap-1.5 border-r border-[var(--line)] pl-3 pr-1.5 text-[12.5px]',
                      on ? 'bg-[var(--editor)] text-[var(--text)]' : 'border-b text-[var(--muted)] hover:text-[var(--text-2)]',
                      dragTab === p && 'opacity-50',
                    )}
                  >
                    {on && <span aria-hidden className="absolute left-0 right-0 top-0 h-px bg-[var(--accent)]" />}
                    <FileGlyph path={p} />
                    <span className={cn('whitespace-nowrap', marker(p) === 'M' && !on && 'text-[var(--text-2)]')}>{baseName(p)}</span>
                    <button
                      type="button"
                      aria-label={`Close ${baseName(p)}`}
                      onClick={(e) => {
                        e.stopPropagation()
                        close(p)
                      }}
                      className="ide-tab-x grid size-[18px] place-items-center rounded-[3px] text-[var(--muted)] hover:bg-[var(--raised)] hover:text-[var(--text)]"
                    >
                      <X size={12} strokeWidth={1.5} />
                    </button>
                  </div>
                )
              })}
              <div className="min-w-4 flex-1 border-b border-[var(--line)]" onDoubleClick={() => openQuick('')} />
            </div>

            {active ? (
              <>
                {/* breadcrumb */}
                <div className="flex h-[24px] shrink-0 items-center gap-1 overflow-hidden bg-[var(--editor)] px-4 text-[12px] text-[var(--muted)]">
                  {active.split('/').map((seg, i, all) => {
                    const last = i === all.length - 1
                    return (
                      <span key={i} className="flex shrink-0 items-center gap-1">
                        {i > 0 && <ChevronRight aria-hidden size={11} strokeWidth={1.5} />}
                        {last ? (
                          <span className="flex items-center gap-1 text-[var(--text-2)]">
                            <FileGlyph path={active} />
                            {seg}
                          </span>
                        ) : (
                          <button type="button" className="hover:text-[var(--text-2)]" onClick={() => revealInExplorer(all.slice(0, i + 1).join('/'))}>
                            {seg}
                          </button>
                        )}
                      </span>
                    )
                  })}
                  {symbols.map((s) => (
                    <span key={s} className="flex min-w-0 items-center gap-1">
                      <ChevronRight aria-hidden size={11} strokeWidth={1.5} className="shrink-0" />
                      <span className="mono truncate">{s}</span>
                    </span>
                  ))}
                </div>
                {value === undefined ? (
                  <div className="flex-1 bg-[var(--editor)]" />
                ) : (
                  <CodeEditor
                    key={active}
                    path={active}
                    value={value}
                    lang={lang}
                    hl={hl}
                    fontSize={prefs.fontSize}
                    minimap={prefs.minimap && !small}
                    blink={prefs.blink}
                    view={views.current[active]}
                    reveal={reveal?.path === active ? reveal.r : null}
                    onChange={(v) => setDirty((d) => ({ ...d, [active]: v }))}
                    onCursor={setCursor}
                    onView={(v) => (views.current[active] = v)}
                    onSave={() => save(active)}
                  />
                )}
              </>
            ) : (
              <Empty onQuick={() => openQuick('')} />
            )}
          </div>

          {layout.panelOpen && (
            <div className="relative shrink-0 border-t border-[var(--line)]" style={{ height: small ? Math.min(layout.panelH, 200) : layout.panelH }}>
              <div
                role="separator"
                aria-orientation="horizontal"
                aria-label="Resize panel"
                data-active={sashPanel}
                className="ide-sash ide-sash-h absolute -top-[3px] left-0 right-0 z-20 h-[5px] cursor-row-resize"
                onPointerDown={(e) => {
                  const h0 = layout.panelH
                  const max = (body.current?.clientHeight ?? 600) - 120
                  document.body.style.cursor = 'row-resize'
                  drag(e, (_, dy) => {
                    const h = h0 - dy
                    if (h < 60) setL({ panelOpen: false })
                    else setL({ panelOpen: true, panelH: Math.min(max, Math.max(100, h)) })
                  }, setSashPanel)
                }}
                onDoubleClick={() => setL({ panelH: 220 })}
              />
              <Panel
                tab={layout.panelTab}
                setTab={(t) => setL({ panelTab: t })}
                onHide={() => setL({ panelOpen: false })}
                problems={problems}
                output={output}
                onOpen={open}
                onReveal={revealAt}
                exec={exec}
              />
            </div>
          )}
        </div>

        {quick && (
          <QuickOpen
            key={quick.n}
            initial={quick.initial}
            recent={[...closed.current].reverse().concat(tabs).filter((p, i, a) => a.indexOf(p) === i)}
            commands={commands}
            lineCount={lines.length}
            onOpen={open}
            onLine={(l) => active && revealAt(active, l, 1)}
            onClose={() => setQuick(null)}
          />
        )}
      </div>

      {/* status bar */}
      <footer className="mono flex h-[22px] shrink-0 items-center gap-3 border-t border-[var(--line)] bg-[var(--panel)] px-3 text-[11px] text-[var(--muted)]">
        <button type="button" onClick={() => setL({ view: 'git', sideOpen: true })} className="flex min-w-0 items-center gap-1 hover:text-[var(--text-2)]" title={`Branch: ${BRANCH}`}>
          <GitBranch size={11} strokeWidth={1.5} className="shrink-0" />
          <span className="max-w-[160px] truncate">{BRANCH}</span>
        </button>
        <button type="button" onClick={() => setL({ panelOpen: true, panelTab: 'problems' })} className="flex shrink-0 items-center gap-2 hover:text-[var(--text-2)]" aria-label={`0 errors, ${problems.length} warnings`}>
          <span className="flex items-center gap-1">
            <CircleX size={11} strokeWidth={1.5} /> 0
          </span>
          <span className="flex items-center gap-1">
            <TriangleAlert size={11} strokeWidth={1.5} /> {problems.length}
          </span>
        </button>
        <div className="ml-auto flex min-w-0 items-center gap-3">
          {active && (
            <>
              <button type="button" onClick={() => openQuick(':')} className="shrink-0 hover:text-[var(--text-2)]">
                Ln {cursor.line}, Col {cursor.col}
                {cursor.sel > 0 && ` (${cursor.sel} selected)`}
              </button>
              <span className="hidden shrink-0 md:inline">Spaces: 2</span>
              <span className="hidden shrink-0 md:inline">UTF-8</span>
              <span className="hidden shrink-0 lg:inline">LF</span>
              <span className="hidden shrink-0 sm:inline">{LANG_LABEL[lang]}</span>
            </>
          )}
          <span className="shrink-0">{clock}</span>
        </div>
      </footer>
    </div>
  )
}

function RailBtn({ label, keys, active, onClick, icon: Icon }: { label: string; keys: string; active: boolean; onClick: () => void; icon: LucideIcon }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={keys ? `${label}  ${keys}` : label}
      onClick={onClick}
      className={cn('relative grid h-[40px] w-[44px] place-items-center', active ? 'text-[var(--text)]' : 'text-[var(--muted)] hover:text-[var(--text-2)]')}
    >
      {active && <span aria-hidden className="absolute bottom-[8px] left-0 top-[8px] w-px bg-[var(--accent)]" />}
      <Icon size={16} strokeWidth={1.5} />
    </button>
  )
}

function Empty({ onQuick }: { onQuick: () => void }) {
  const rows: [string, string][] = [
    ['Open file', `${MOD} K`],
    ['Find in files', `${MOD} Shift F`],
    ['Show all commands', `${MOD} Shift P`],
    ['Toggle sidebar', `${MOD} B`],
    ['Toggle panel', `${MOD} J`],
    ['Reopen closed editor', 'Alt Shift T'],
  ]
  return (
    <div className="grid flex-1 place-items-center bg-[var(--editor)]">
      <div className="w-[260px] text-[12px]">
        {rows.map(([a, b]) => (
          <button key={a} type="button" onClick={a === 'Open file' ? onQuick : undefined} className="flex h-[26px] w-full items-center justify-between text-[var(--muted)]">
            <span>{a}</span>
            <kbd className="mono text-[11px] text-[var(--text-2)]">{b}</kbd>
          </button>
        ))}
      </div>
    </div>
  )
}
