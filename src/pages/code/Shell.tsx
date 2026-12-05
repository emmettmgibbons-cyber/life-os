import { memo, useEffect, useRef, useState } from 'react'
import { fmtAmount, fmtTotals, matchType, parseLog, useActions } from '../../lib/actions'
import { cn } from '../../lib/cn'
import { inRange, periodRange, totalsOf, UNIT_SHORT } from '../../lib/engine'
import { useStore, VERSION_PREFIX } from '../../lib/store'
import { formatDuration } from '../../lib/time'
import { BRANCH, findNode, GIT_LOG, load, PATHS, type TreeNode } from './vfs'

const SESSION_START = Date.now()
function fmtUptime(ms: number) {
  const s = Math.floor(ms / 1000)
  const d = Math.floor(s / 86400)
  const hh = String(Math.floor((s % 86400) / 3600)).padStart(2, '0')
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return `${d ? `${d}d ` : ''}${hh}:${mm}:${ss}`
}

type Kind = 'in' | 'out' | 'ok' | 'err' | 'dim' | 'acc'
type Line = { id: number; kind: Kind; text: string; prompt?: string }
type Out = [Kind, string]

const COMMANDS = ['help', 'open', 'stats', 'log', 'week', 'types', 'clear', 'history', 'whoami', 'date', 'uptime', 'ls', 'cat', 'pwd', 'echo', 'neofetch']
const pad = (s: string, n: number) => (s.length >= n ? s : s + ' '.repeat(n - s.length))
const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7)

function bar(frac: number, width = 24) {
  const f = Math.round(Math.max(0, Math.min(1, frac)) * width)
  return `[${'█'.repeat(f)}${'░'.repeat(width - f)}]`
}

function lsTree(nodes: TreeNode[]): string {
  return nodes.map((n) => (n.dir ? `${n.name}/` : n.name)).join('   ')
}
function findDir(path: string): TreeNode[] | null {
  const n = findNode(path)
  return n?.dir ? n.children : null
}
function findFile(arg = ''): string | undefined {
  const a = arg.replace(/^\.?\//, '')
  return PATHS.find((p) => p === a) ?? PATHS.find((p) => p.endsWith('/' + a))
}

function npmRun(script = '', h: number): Out[] {
  const n = PATHS.length
  const head: Out[] = [['dim', `> life-os@0.1.0 ${script}`]]
  if (script === 'build')
    return [...head, ['dim', '> tsc -b && vite build'], ['dim', ''], ['out', `vite v8 building for production...`], ['out', `✓ ${n * 31 + (h % 40)} modules transformed.`], ['dim', 'dist/index.html                 1.21 kB │ gzip:  0.61 kB'], ['dim', `dist/assets/index.css          ${(48 + (h % 9)).toFixed(2)} kB │ gzip:  ${(9 + (h % 3)).toFixed(2)} kB`], ['ok', `✓ built in ${(1.4 + (h % 90) / 100).toFixed(2)}s`]]
  if (script === 'typecheck') return [...head, ['dim', '> tsc -b'], ['ok', `✓ ${n} files · 0 errors`]]
  if (script === 'dev' || script === 'preview')
    return [...head, ['out', `  VITE v8  ready in ${300 + (h % 400)} ms`], ['dim', ''], ['out', `  ➜  Local:   ${location.origin}/`], ['dim', '  ➜  press h + enter to show help']]
  return [['err', `npm error Missing script: "${script}"`], ['dim', 'scripts: dev build preview typecheck']]
}

/** Convincing output for commands we don't actually implement. */
function fake(cmd: string, args: string[], raw: string): Out[] {
  const h = hash(raw)
  const ms = 80 + (h % 900)
  const pid = 40000 + (h % 9999)
  switch (cmd) {
    case 'sudo':
      return [['err', `[sudo] password for ${'root'}: `], ['err', 'Sorry, nice try. Production is sacred.']]
    case 'rm':
      return args.includes('-rf') ? [['err', 'rm: refusing to remove: protected by streak_guard (12 dependents)']] : [['dim', `removed '${args.at(-1) ?? ''}'`]]
    case 'git': {
      const sub = args[0] ?? 'status'
      if (sub === 'status') return [['out', `On branch ${BRANCH}`], ['out', `Your branch is up to date with 'origin/${BRANCH}'.`], ['dim', ''], ['ok', 'nothing to commit, working tree clean']]
      if (sub === 'push') return [['dim', 'Enumerating objects: 12, done.'], ['dim', `Writing objects: 100% (7/7), ${(h % 40) / 10 + 1.2} KiB | ${(h % 9) + 1}.2 MiB/s, done.`], ['out', `To github.com:life-os/core.git`], ['ok', `   ${(h % 0xfffffff).toString(16).slice(0, 7)}..${(h * 7 % 0xfffffff).toString(16).slice(0, 7)}  ${BRANCH} -> ${BRANCH}`]]
      if (sub === 'log') return GIT_LOG.length ? GIT_LOG.slice(0, 10).map((c): Out => ['out', `${c.hash}  ${c.subject}`]) : [['dim', 'no commits']]
      if (sub === 'branch') return [['ok', `* ${BRANCH}`]]
      return [['dim', `git: '${sub}' completed in ${ms}ms`]]
    }
    case 'npm':
      if (args[0] === 'run' || ['dev', 'build', 'preview', 'typecheck'].includes(args[0] ?? '')) return npmRun(args[0] === 'run' ? args[1] : args[0], h)
    // falls through
    case 'pnpm':
    case 'yarn':
    case 'bun':
      return [['dim', `${cmd} ${args.join(' ')}`.trim()], ['dim', `resolved ${200 + (h % 600)} packages in ${(ms / 1000).toFixed(2)}s`], ['out', `added ${(h % 40) + 1} packages, audited ${300 + (h % 500)} packages`], ['ok', 'found 0 vulnerabilities']]
    case 'ping':
      return [1, 2, 3].map((i) => ['out', `64 bytes from ${args[0] ?? 'life-os.local'}: icmp_seq=${i} ttl=56 time=${(10 + ((h >> i) % 30)).toFixed(1)} ms`] as Out).concat([['ok', '3 packets transmitted, 3 received, 0% packet loss']])
    case 'vim':
    case 'nano':
    case 'code':
    case 'emacs':
      return [['dim', `use: open ${args[0] ?? '<file>'}`]]
    case 'exit':
    case 'logout':
      return [['err', 'exit: no. back to work.']]
    case 'cd':
      return findDir(args[0] ?? '') ? [] : [['err', `cd: no such file or directory: ${args[0]}`]]
    case 'docker':
      return [['dim', `[+] Running ${1 + (h % 3)}/${1 + (h % 3)}`], ['ok', ` ✔ Container life-os-${args.at(-1) ?? 'core'}-1  Started  ${(ms / 1000).toFixed(1)}s`]]
    case 'python':
    case 'python3':
    case 'node':
    case 'deno':
      return [['dim', `${cmd} ${args.join(' ')}`.trim()], ['out', args[0] ? `ran ${args[0]} · exit 0 (${ms}ms)` : `${cmd} REPL disabled in this shell; use the editor ↑`]]
  }
  // generic: looks like a real tool resolving and running
  const verbs = ['processed', 'synced', 'indexed', 'compiled', 'verified', 'resolved']
  const verb = verbs[h % verbs.length]
  if (h % 5 === 0) return [['err', `zsh: command not found: ${cmd}`], ['dim', `did you mean: ${COMMANDS[h % COMMANDS.length]}?`]]
  return [
    ['dim', `> resolving '${cmd}' … /usr/local/lib/life-os/bin/${cmd}`],
    ['dim', `> spawning worker pid ${pid}`],
    ['out', `${cmd}: ${verb} ${1 + (h % 24)} target${h % 24 ? 's' : ''}${args.length ? ` (${args.join(' ')})` : ''}`],
    ['ok', `✓ exit 0 in ${ms}ms`],
  ]
}

export const Shell = memo(function Shell({ className, onOpen, exec }: { className?: string; onOpen: (path: string) => void; exec?: { cmd: string; n: number } | null }) {
  const s = useStore()
  const actions = useActions()
  const prompt = `${s.settings.name.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'user'}@life-os ~ %`
  const [lines, setLines] = useState<Line[]>(() => [
    { id: 1, kind: 'dim', text: `life-os shell · build ${VERSION_PREFIX}${s.build} · type 'help' for commands` },
  ])
  const [value, setValue] = useState('')
  const [caret, setCaret] = useState(0)
  const [focused, setFocused] = useState(false)
  const [hist, setHist] = useState<string[]>([])
  const [hIdx, setHIdx] = useState(-1)
  const seq = useRef(1)
  const input = useRef<HTMLInputElement>(null)
  const box = useRef<HTMLDivElement>(null)

  const add = (kind: Kind, text: string, p?: string) => setLines((ls) => [...ls.slice(-300), { id: ++seq.current, kind, text, prompt: p }])
  const stream = (outs: Out[], delay = 35) => outs.forEach(([k, t], i) => setTimeout(() => add(k, t), delay ? 60 + i * (delay + Math.random() * delay) : 0))

  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight
  }, [lines])

  // commands sent from the Run view
  useEffect(() => {
    if (exec) run(exec.cmd)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exec?.n])

  const run = (raw: string) => {
    const line = raw.trim()
    add('in', raw, prompt)
    if (!line) return
    setHist((h) => [...h.filter((x) => x !== line), line].slice(-50))
    const [cmd0, ...args] = line.split(/\s+/)
    const cmd = cmd0.toLowerCase()
    const st = s

    switch (cmd) {
      case 'help':
        return stream(
          [
            ['acc', 'commands'],
            ['out', '  stats                  totals, streak, this month vs goal'],
            ['out', '  log <type> <amount>    commit an activity, e.g. log workout 45'],
            ['out', '                         units optional: log reading 20 pages'],
            ['out', '  week                   time per day, last 7 days'],
            ['out', '  types                  activity types and their totals'],
            ['out', '  clear                  clear the screen (or Ctrl+L)'],
            ['out', '  open <file>            open a file in the editor'],
            ['dim', '  also: history whoami date uptime ls cat pwd echo neofetch npm git'],
            ['dim', '  ↑/↓ history · Tab completes'],
          ],
          0,
        )
      case 'clear':
      case 'cls':
        return setLines([])
      case 'stats': {
        const mr = periodRange('month')
        const month = inRange(st.items, mr.from, mr.to)
        const mm = totalsOf(month).minutes
        const goal = st.settings.monthlyGoalHours * 60
        return stream(
          [
            ['acc', `${pad('user', 10)}${st.settings.name} · ${st.entries.length} entries`],
            ['out', `${pad('today', 10)}${st.todayItems.length ? fmtTotals(st.todayItems) : 'nothing yet'}`],
            ['out', `${pad('week', 10)}${formatDuration(st.weekMinutes)} logged`],
            ['out', `${pad('month', 10)}${formatDuration(mm)} / ${st.settings.monthlyGoalHours}h ${bar(mm / Math.max(1, goal), 16)} ${Math.round((mm / Math.max(1, goal)) * 100)}%`],
            ['out', `${pad('all-time', 10)}${fmtTotals(st.items)}`],
            ['out', `${pad('streak', 10)}${st.streak}d · ${st.totals.activeDays} active days`],
            ['dim', `${pad('build', 10)}${VERSION_PREFIX}${st.build}`],
          ],
          18,
        )
      }
      case 'week': {
        const rows: Out[] = []
        const today = new Date()
        let max = 60
        const days = Array.from({ length: 7 }, (_, k) => {
          const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6 + k)
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
          const m = totalsOf(inRange(st.items, key, key)).minutes
          max = Math.max(max, m)
          return { label: d.toLocaleDateString('en-US', { weekday: 'short' }).toLowerCase(), m }
        })
        for (const d of days) rows.push([d.m ? 'out' : 'dim', `${pad(d.label, 5)}${bar(d.m / max, 20)} ${formatDuration(d.m)}`])
        return stream([['acc', 'last 7 days'], ...rows], 18)
      }
      case 'types': {
        const w = Math.max(...st.rules.types.map((t) => t.id.length)) + 2
        return stream(
          [
            ['acc', `${st.rules.types.length} activity types`],
            ...st.rules.types.map((t): Out => {
              const its = st.items.filter((i) => i.type === t.id)
              return ['out', `${pad(t.id, w)}${pad(UNIT_SHORT[t.unit], 8)}${pad(String(its.length), 5)}${its.length ? fmtTotals(its) : '-'}`]
            }),
          ],
          18,
        )
      }
      case 'level':
      case 'xp':
      case 'quests':
      case 'achievements':
        return stream([['err', `${cmd}: deprecated · gamification removed in v1.4`], ['dim', 'try: stats, week, types']], 0)
      case 'log': {
        const p = parseLog(line)
        if (!p) return stream([['err', 'usage: log <type> <amount> [unit] [note]'], ['dim', `types: ${st.rules.types.map((t) => t.id).join(', ')}`]], 0)
        const known = matchType(st.rules.types, p.type)
        const item = actions.log({ type: p.type, amount: p.amount, note: p.note })
        return stream(
          [
            ['dim', `> ${known ? `${known.id} (${known.unit})` : `new type '${p.type}' registered`} · writing logs/${item.type}.log`],
            ['ok', `✓ committed ${item.hash} · ${item.label} ${fmtAmount(item.amount, item.unit)}`],
            ['dim', `build ${VERSION_PREFIX}${item.build}`],
          ],
          40,
        )
      }
      case 'history':
        return stream(hist.length ? hist.map((h, i): Out => ['out', `${String(i + 1).padStart(4)}  ${h}`]) : [['dim', 'no history yet']], 0)
      case 'whoami':
        return add('out', `${st.settings.name} · operator · uid 1000`)
      case 'date':
        return add('out', new Date().toString())
      case 'uptime':
        return add('out', `up ${fmtUptime(Date.now() - SESSION_START)} · 1 user · streak ${st.streak}d`)
      case 'pwd':
        return add('out', '/home/life-os')
      case 'echo':
        return add('out', args.join(' '))
      case 'ls': {
        const dir = findDir(args.filter((a) => !a.startsWith('-'))[0] ?? '')
        return dir ? add('out', lsTree(dir)) : add('err', `ls: cannot access '${args[0]}': No such file or directory`)
      }
      case 'cat': {
        const f = findFile(args[0])
        if (!f) return add('err', `cat: ${args[0] ?? ''}: No such file or directory`)
        load(f).then((code) => {
          const ls = code.trimEnd().split('\n')
          stream([...ls.slice(0, 60).map((l): Out => ['out', l]), ...(ls.length > 60 ? [['dim', `… ${ls.length - 60} more lines · open ${f}`] as Out] : [])], 0)
        })
        return
      }
      case 'open':
      case 'code': {
        const f = findFile(args[0])
        if (!f) return add('err', `open: ${args[0] ?? ''}: No such file`)
        onOpen(f)
        return add('dim', `opened ${f}`)
      }
      case 'neofetch':
        return stream(
          [
            ['acc', `   ▄▄▄▄▄    ${st.settings.name}@life-os`],
            ['acc', `  █ ◉ ◉ █   ───────────────`],
            ['acc', `  █  ▀  █   OS: life-os ${VERSION_PREFIX}${st.build}`],
            ['acc', `   ▀▀▀▀▀    Uptime: ${fmtUptime(Date.now() - SESSION_START)}`],
            ['out', `            Entries: ${st.entries.length} · Streak: ${st.streak}d`],
            ['out', `            Logged: ${fmtTotals(st.items)}`],
            ['out', `            Shell: zsh 5.9 · Branch: ${BRANCH}`],
          ],
          25,
        )
      default:
        return stream(fake(cmd, args, line), 45)
    }
  }

  const complete = () => {
    const parts = value.split(' ')
    if (parts.length === 1) {
      const hits = COMMANDS.filter((c) => c.startsWith(parts[0].toLowerCase()))
      if (hits.length === 1) setValue(hits[0] + ' ')
      else if (hits.length > 1) add('dim', hits.join('  '))
    } else if (parts[0] === 'log' && parts.length === 2) {
      const hits = s.rules.types.map((t) => t.id).filter((t) => t.startsWith(parts[1].toLowerCase()))
      if (hits.length === 1) setValue(`log ${hits[0]} `)
      else if (hits.length > 1) add('dim', hits.join('  '))
    } else if ((parts[0] === 'cat' || parts[0] === 'open') && parts.length === 2) {
      const hits = PATHS.filter((p) => p.startsWith(parts[1]) || p.split('/').pop()!.startsWith(parts[1]))
      if (hits.length === 1) setValue(`${parts[0]} ${hits[0]}`)
      else if (hits.length > 1) add('dim', hits.join('  '))
    }
  }

  const syncCaret = () => setCaret(input.current?.selectionStart ?? value.length)
  useEffect(syncCaret, [value]) // eslint-disable-line react-hooks/exhaustive-deps

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      run(value)
      setValue('')
      setHIdx(-1)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (!hist.length) return
      const i = hIdx < 0 ? hist.length - 1 : Math.max(0, hIdx - 1)
      setHIdx(i)
      setValue(hist[i])
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (hIdx < 0) return
      const i = hIdx + 1
      if (i >= hist.length) {
        setHIdx(-1)
        setValue('')
      } else {
        setHIdx(i)
        setValue(hist[i])
      }
    } else if (e.key === 'Tab') {
      e.preventDefault()
      complete()
    } else if (e.key.toLowerCase() === 'l' && e.ctrlKey) {
      e.preventDefault()
      setLines([])
    } else if (e.key.toLowerCase() === 'c' && e.ctrlKey && !window.getSelection()?.toString()) {
      add('in', value + '^C', prompt)
      setValue('')
    }
  }

  return (
    <div className={cn('flex min-h-0 flex-col', className)} onClick={() => !window.getSelection()?.toString() && input.current?.focus()}>
      <div ref={box} className="ide-scroll mono min-h-0 flex-1 overflow-y-auto px-4 pt-2 text-[13px] leading-[1.6]" role="log" aria-live="polite">
        {lines.map((l) => (
          <div
            key={l.id}
            className={cn(
              'whitespace-pre-wrap break-words',
              l.kind === 'in' && 'text-[var(--text)]',
              l.kind === 'out' && 'text-[var(--text-2)]',
              l.kind === 'ok' && 'text-[var(--ok)]',
              l.kind === 'acc' && 'text-[var(--accent)]',
              l.kind === 'err' && 'text-[var(--err)]',
              l.kind === 'dim' && 'text-[var(--muted)]',
            )}
          >
            {l.prompt && <span className="text-[var(--muted)]">{l.prompt} </span>}
            {l.text || ' '}
          </div>
        ))}
      </div>
      <label className="mono flex items-center gap-2 px-4 pb-2 text-[13px] leading-[1.6]">
        <span className="shrink-0 text-[var(--muted)]">{prompt}</span>
        <span className="relative min-w-0 flex-1">
          <input
            ref={input}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={onKey}
            onKeyUp={syncCaret}
            onSelect={syncCaret}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            aria-label="Command line"
            className="w-full bg-transparent text-transparent caret-transparent outline-none"
          />
          {/* mirror with a block cursor */}
          <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre text-[var(--text)]">
            {value.slice(0, caret)}
            <span className={cn(focused ? 'ide-blink bg-[var(--accent)] text-[#101010]' : 'border border-[var(--accent)]/60 text-transparent', 'inline-block min-w-[0.6em]')}>
              {value[caret] ?? ' '}
            </span>
            {value.slice(caret + 1)}
          </span>
        </span>
      </label>
    </div>
  )
})
