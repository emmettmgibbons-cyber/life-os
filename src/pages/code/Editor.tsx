import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import type { HighlighterCore } from 'shiki/core'
import { SYNTAX, Tokenizer, type Tok } from './highlight'
import type { Lang } from './vfs'

export type Cursor = { line: number; col: number; sel: number }
export type ViewState = { scrollTop: number; scrollLeft: number; start: number; end: number }
export type Reveal = { line: number; col: number; len?: number; n: number }

type Props = {
  path: string
  value: string
  lang: Lang
  hl: HighlighterCore | null
  fontSize: number
  minimap: boolean
  blink: boolean
  view?: ViewState
  reveal?: Reveal | null
  onChange: (v: string) => void
  onCursor: (c: Cursor) => void
  onView: (v: ViewState) => void
  onSave: () => void
}

const PAD_TOP = 8
const INDENT = 2

function lineStarts(text: string) {
  const out = [0]
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) out.push(i + 1)
  return out
}
function posToLC(starts: number[], pos: number) {
  let lo = 0
  let hi = starts.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (starts[mid] <= pos) lo = mid
    else hi = mid - 1
  }
  return { line: lo, col: pos - starts[lo] }
}
const indentOf = (s: string) => s.length - s.trimStart().length

/** Indent depth per line; blank lines borrow the shallower of their neighbours. */
function guideLevels(lines: string[]) {
  const raw = lines.map((l) => (l.trim() ? Math.floor(indentOf(l) / INDENT) : -1))
  const out = raw.slice()
  let prev = 0
  const next = new Array<number>(raw.length)
  let n = 0
  for (let i = raw.length - 1; i >= 0; i--) {
    if (raw[i] >= 0) n = raw[i]
    next[i] = n
  }
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] >= 0) prev = raw[i]
    else out[i] = Math.min(prev, next[i])
  }
  return out
}

function insertText(ta: HTMLTextAreaElement, text: string) {
  ta.focus()
  // execCommand keeps the browser's native undo stack intact
  if (!document.execCommand('insertText', false, text)) {
    ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, 'end')
    ta.dispatchEvent(new Event('input', { bubbles: true }))
  }
}

const Line = memo(function Line({ toks, text, level, cw }: { toks: Tok[] | undefined; text: string; level: number; cw: number }) {
  const fresh = toks && toks.reduce((s, t) => s + t.t, '') === text
  return (
    <div className="relative" style={{ height: 'var(--lh)' }}>
      {Array.from({ length: Math.max(0, level) }, (_, k) => (
        <span key={k} aria-hidden className="absolute bottom-0 top-0 w-px bg-[var(--line)]" style={{ left: k * INDENT * cw }} />
      ))}
      <span className="relative">
        {fresh
          ? toks!.map((t, i) =>
              t.c || t.i ? (
                <span key={i} style={{ color: t.c, fontStyle: t.i ? 'italic' : undefined }}>
                  {t.t}
                </span>
              ) : (
                t.t
              ),
            )
          : text}
      </span>
    </div>
  )
})

export function CodeEditor({ path, value, lang, hl, fontSize, minimap, blink, view, reveal, onChange, onCursor, onView, onSave }: Props) {
  const lh = Math.round(fontSize * 1.6)
  const scroller = useRef<HTMLDivElement>(null)
  const ta = useRef<HTMLTextAreaElement>(null)
  const probe = useRef<HTMLSpanElement>(null)
  const [cw, setCw] = useState(fontSize * 0.6)
  const [sel, setSel] = useState({ start: view?.start ?? 0, end: view?.end ?? 0, back: false })
  const [focused, setFocused] = useState(false)
  const [box, setBox] = useState({ top: 0, h: 600, w: 800 })

  const lines = useMemo(() => value.split('\n'), [value])
  const starts = useMemo(() => lineStarts(value), [value])
  const levels = useMemo(() => guideLevels(lines), [lines])
  const longest = useMemo(() => lines.reduce((m, l) => Math.max(m, l.length), 0), [lines])
  // incremental highlighting: edited lines now, a full settle pass once typing pauses
  const [toks, setToks] = useState<Tok[][]>([])
  const tk = useRef<Tokenizer | null>(null)
  useEffect(() => {
    if (!hl) return
    const t = new Tokenizer(hl, lang)
    tk.current = t
    setToks(t.edit(value.split('\n'), 160))
    t.settle(setToks)
    return () => t.cancel()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hl, lang])
  useEffect(() => {
    const t = tk.current
    if (!t) return
    setToks(t.edit(lines))
    const id = setTimeout(() => t.settle(setToks), 350)
    return () => {
      clearTimeout(id)
      t.cancel()
    }
  }, [lines])

  // measure the monospace advance once fonts are in
  useLayoutEffect(() => {
    const measure = () => probe.current && setCw(probe.current.getBoundingClientRect().width / 100)
    measure()
    document.fonts?.ready.then(measure)
  }, [fontSize])

  const head = sel.back ? sel.start : sel.end
  const { line, col } = posToLC(starts, Math.min(head, value.length))
  const gutterW = Math.max(3, String(lines.length).length) * cw + 40
  const contentW = (longest + 4) * cw + 16
  const height = PAD_TOP + lines.length * lh + Math.max(box.h - lh * 3, lh)

  useEffect(() => {
    onCursor({ line: line + 1, col: col + 1, sel: Math.abs(sel.end - sel.start) })
  }, [line, col, sel.start, sel.end]) // eslint-disable-line react-hooks/exhaustive-deps

  const sync = useCallback(() => {
    const t = ta.current
    if (!t) return
    setSel({ start: t.selectionStart, end: t.selectionEnd, back: t.selectionDirection === 'backward' })
  }, [])

  // restore scroll + selection for this file
  useLayoutEffect(() => {
    const s = scroller.current
    const t = ta.current
    if (!s || !t) return
    s.scrollTop = view?.scrollTop ?? 0
    s.scrollLeft = view?.scrollLeft ?? 0
    t.setSelectionRange(view?.start ?? 0, view?.end ?? 0)
    // take focus on open, but never steal it from an input (e.g. the terminal's `open` command)
    const el = document.activeElement
    const typing = el instanceof HTMLInputElement || (el instanceof HTMLTextAreaElement && el !== t)
    if (window.matchMedia('(pointer: fine)').matches && !typing) t.focus({ preventScroll: true })
    sync()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path])

  useEffect(() => {
    const s = scroller.current
    if (!s) return
    const ro = new ResizeObserver(() => setBox({ top: s.scrollTop, h: s.clientHeight, w: s.clientWidth }))
    ro.observe(s)
    return () => ro.disconnect()
  }, [])

  const report = () => {
    const s = scroller.current
    const t = ta.current
    if (s && t) onView({ scrollTop: s.scrollTop, scrollLeft: s.scrollLeft, start: t.selectionStart, end: t.selectionEnd })
  }

  const ensureVisible = useCallback(
    (ln: number, cl: number, center = false) => {
      const s = scroller.current
      if (!s) return
      const y = PAD_TOP + ln * lh
      if (center) s.scrollTop = y - s.clientHeight / 2 + lh / 2
      else if (y < s.scrollTop + lh) s.scrollTop = y - lh
      else if (y + lh * 2 > s.scrollTop + s.clientHeight) s.scrollTop = y + lh * 2 - s.clientHeight
      const x = cl * cw
      const view = s.clientWidth - gutterW
      if (x < s.scrollLeft) s.scrollLeft = Math.max(0, x - cw * 4)
      else if (x > s.scrollLeft + view - cw * 4) s.scrollLeft = x - view + cw * 8
    },
    [lh, cw, gutterW, minimap],
  )

  // jump requests from search / problems / quick open
  useEffect(() => {
    if (!reveal || !ta.current) return
    const l = Math.min(Math.max(0, reveal.line - 1), lines.length - 1)
    const startPos = starts[l] + Math.min(reveal.col - 1, lines[l].length)
    ta.current.focus({ preventScroll: true })
    ta.current.setSelectionRange(startPos, startPos + (reveal.len ?? 0))
    sync()
    ensureVisible(l, reveal.col - 1, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reveal?.n])

  const lineRange = (t: HTMLTextAreaElement) => {
    const a = posToLC(starts, t.selectionStart).line
    let b = posToLC(starts, t.selectionEnd).line
    if (b > a && t.selectionEnd === starts[b]) b -= 1
    return [a, b] as const
  }

  const replaceLines = (t: HTMLTextAreaElement, a: number, b: number, map: (l: string) => string, selDelta?: (old: string, next: string) => number) => {
    const from = starts[a]
    const to = b + 1 < starts.length ? starts[b + 1] - 1 : value.length
    const old = lines.slice(a, b + 1)
    const next = old.map(map)
    const s0 = t.selectionStart
    const s1 = t.selectionEnd
    t.setSelectionRange(from, to)
    insertText(t, next.join('\n'))
    if (a === b && selDelta) {
      const d = selDelta(old[0], next[0])
      t.setSelectionRange(Math.max(from, s0 + d), Math.max(from, s1 + d))
    } else t.setSelectionRange(from, from + next.join('\n').length)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const t = e.currentTarget
    const mod = e.metaKey || e.ctrlKey
    if (mod && e.key.toLowerCase() === 's') {
      e.preventDefault()
      onSave()
      return
    }
    if (mod && e.key === '/') {
      e.preventDefault()
      const [a, b] = lineRange(t)
      const css = lang === 'css'
      const open = css ? '/* ' : '// '
      const target = lines.slice(a, b + 1).filter((l) => l.trim())
      const commented = target.length > 0 && target.every((l) => l.trimStart().startsWith(open.trim()))
      const minInd = Math.min(...target.map(indentOf), Infinity)
      replaceLines(
        t,
        a,
        b,
        (l) => {
          if (!l.trim()) return l
          if (commented) return l.replace(css ? /\/\*\s?(.*?)\s?\*\/\s*$/ : /\/\/\s?/, css ? '$1' : '')
          return l.slice(0, minInd) + open + l.slice(minInd) + (css ? ' */' : '')
        },
        (o, n) => n.length - o.length,
      )
      return
    }
    if (e.key === 'Tab' && !mod && !e.altKey) {
      e.preventDefault()
      const [a, b] = lineRange(t)
      if (e.shiftKey)
        replaceLines(
          t,
          a,
          b,
          (l) => l.replace(new RegExp(`^ {1,${INDENT}}`), ''),
          (o, n) => n.length - o.length,
        )
      else if (a !== b) replaceLines(t, a, b, (l) => (l.trim() ? ' '.repeat(INDENT) + l : l))
      else insertText(t, ' '.repeat(INDENT - ((col) % INDENT)))
      return
    }
    if (e.key === 'Enter' && !mod && !e.altKey) {
      e.preventDefault()
      const cur = lines[line]
      const ind = cur.slice(0, indentOf(cur))
      const before = value[t.selectionStart - 1]
      const after = value[t.selectionEnd]
      const opens = before && '{[('.includes(before)
      if (opens && after && '}])'.includes(after)) {
        insertText(t, `\n${ind}${' '.repeat(INDENT)}\n${ind}`)
        const p = t.selectionStart - ind.length - 1
        t.setSelectionRange(p, p)
      } else insertText(t, `\n${ind}${opens ? ' '.repeat(INDENT) : ''}`)
      return
    }
    if (e.key === 'Escape' && t.selectionStart !== t.selectionEnd) {
      t.setSelectionRange(head, head)
      sync()
    }
  }

  useEffect(() => {
    if (focused) ensureVisible(line, col)
  }, [line, col]) // eslint-disable-line react-hooks/exhaustive-deps

  // minimap
  const canvas = useRef<HTMLCanvasElement>(null)
  const MAP_W = 64
  const MAP_LH = 2
  const mapH = lines.length * MAP_LH
  const maxScroll = Math.max(1, height - box.h)
  const mapOffset = mapH > box.h ? (box.top / maxScroll) * (mapH - box.h) : 0
  useEffect(() => {
    const c = canvas.current
    if (!minimap || !c) return
    const id = requestAnimationFrame(() => {
      const dpr = window.devicePixelRatio || 1
      const h = Math.min(box.h, mapH + 4)
      c.width = MAP_W * dpr
      c.height = h * dpr
      c.style.height = `${h}px`
      const ctx = c.getContext('2d')!
      ctx.scale(dpr, dpr)
      ctx.clearRect(0, 0, MAP_W, h)
      const first = Math.floor(mapOffset / MAP_LH)
      const last = Math.min(lines.length, first + Math.ceil(h / MAP_LH) + 1)
      for (let i = first; i < last; i++) {
        const y = i * MAP_LH - mapOffset
        let x = 0
        const row = toks[i] && toks[i].reduce((s, tk) => s + tk.t, '') === lines[i] ? toks[i] : [{ t: lines[i] } as Tok]
        for (const tk of row) {
          ctx.fillStyle = tk.c ?? SYNTAX.text
          for (let k = 0; k < tk.t.length; k++, x++) {
            if (x > MAP_W / 0.9) break
            if (tk.t[k] !== ' ' && tk.t[k] !== '\t') ctx.fillRect(x * 0.9, y, 0.9, 1.4)
          }
        }
      }
    })
    return () => cancelAnimationFrame(id)
  }, [minimap, toks, lines, box.h, mapOffset, mapH])

  const mapDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = scroller.current
    if (!s) return
    const rect = e.currentTarget.getBoundingClientRect()
    const to = (clientY: number) => {
      const y = clientY - rect.top + mapOffset
      s.scrollTop = (y / MAP_LH) * lh - s.clientHeight / 2
    }
    to(e.clientY)
    const move = (ev: PointerEvent) => to(ev.clientY)
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  const cursorChar = lines[line]?.[col]
  const visualCol = (lines[line] ?? '').slice(0, col).replace(/\t/g, '  ').length

  return (
    <div className="relative flex min-h-0 flex-1 bg-[var(--editor)]" style={{ ['--lh' as string]: `${lh}px` }}>
      <div
        ref={scroller}
        className="ide-scroll ide-code relative min-h-0 min-w-0 flex-1 overflow-auto text-[var(--text)]"
        style={{ fontSize, lineHeight: `${lh}px` }}
        onScroll={(e) => {
          const s = e.currentTarget
          setBox((b) => ({ ...b, top: s.scrollTop }))
          report()
        }}
      >
        <span ref={probe} aria-hidden className="pointer-events-none invisible absolute left-0 top-0">
          {'M'.repeat(100)}
        </span>
        <div className="relative flex" style={{ width: gutterW + contentW, minWidth: '100%', height }}>
          {/* gutter */}
          <div
            className="sticky left-0 z-[2] shrink-0 select-none bg-[var(--editor)] text-right text-[var(--muted)]"
            style={{ width: gutterW, paddingTop: PAD_TOP, height }}
            onMouseDown={(e) => {
              const t = ta.current
              if (!t) return
              e.preventDefault()
              const r = e.currentTarget.getBoundingClientRect()
              const l = Math.min(lines.length - 1, Math.max(0, Math.floor((e.clientY - r.top - PAD_TOP) / lh)))
              t.focus({ preventScroll: true })
              t.setSelectionRange(starts[l], l + 1 < starts.length ? starts[l + 1] : value.length)
              sync()
            }}
          >
            {lines.map((_, i) => (
              <div key={i} className={i === line ? 'bg-[var(--raised)] text-[var(--text-2)]' : undefined} style={{ height: lh, paddingRight: 20 }}>
                {i + 1}
              </div>
            ))}
          </div>

          {/* text */}
          <div className="relative shrink-0" style={{ width: contentW, paddingTop: PAD_TOP }}>
            <div aria-hidden className="pointer-events-none absolute bg-[var(--raised)]" style={{ top: PAD_TOP + line * lh, height: lh, left: 0, width: Math.max(contentW, box.w - gutterW) }} />
            <div aria-hidden className="pointer-events-none relative">
              {lines.map((l, i) => (
                <Line key={i} toks={toks[i]} text={l} level={levels[i]} cw={cw} />
              ))}
            </div>
            {/* block cursor */}
            <div
              key={`${line}:${col}:${focused}`}
              aria-hidden
              className={
                focused
                  ? `pointer-events-none absolute z-[1] bg-[var(--accent)] text-[#101010] ${blink ? 'ide-blink' : ''}`
                  : 'pointer-events-none absolute z-[1] border border-[var(--accent)]/60'
              }
              style={{ top: PAD_TOP + line * lh + 1, left: visualCol * cw, width: Math.max(cw, 2), height: lh - 2, lineHeight: `${lh - 2}px` }}
            >
              {focused && cursorChar && cursorChar !== '\t' ? cursorChar : null}
            </div>
            <textarea
              ref={ta}
              value={value}
              onChange={(e) => {
                onChange(e.target.value)
                sync()
              }}
              onSelect={() => {
                sync()
                report()
              }}
              onKeyDown={onKeyDown}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              wrap="off"
              aria-label={`Editor: ${path}`}
              className="ide-input z-[3]"
              style={{ top: PAD_TOP, height: height - PAD_TOP, width: contentW }}
            />
          </div>
        </div>
      </div>

      {minimap && (
        <div aria-hidden className="relative h-full shrink-0 cursor-default border-l border-[var(--line)]" style={{ width: MAP_W + 8, paddingLeft: 4 }} onPointerDown={mapDrag}>
          <canvas ref={canvas} className="block opacity-40" style={{ width: MAP_W }} />
          <div
            className="pointer-events-none absolute left-0 right-0 bg-white/[0.035]"
            style={{ top: (box.top / lh) * MAP_LH - mapOffset, height: Math.max(12, (box.h / lh) * MAP_LH) }}
          />
        </div>
      )}
    </div>
  )
}
