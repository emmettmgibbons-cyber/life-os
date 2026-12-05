import { useEffect, useRef, useState } from 'react'
import { fmtAmount, matchType, parseLog, useActions } from '../../lib/actions'
import { cn } from '../../lib/cn'
import { UNIT_SHORT } from '../../lib/engine'
import { fmtX, multiplierFor, rankFor, SKILL_LABEL, xpForLevel } from '../../lib/progress'
import { useStore, VERSION_PREFIX } from '../../lib/store'
import { formatDuration } from '../../lib/time'
import { FILES, TREE, type TreeNode } from './files'
import { fmtUptime, SESSION_START } from './session'

type Kind = 'in' | 'out' | 'ok' | 'err' | 'dim' | 'acc'
type Line = { id: number; kind: Kind; text: string; prompt?: string }
type Out = [Kind, string]

const COMMANDS = ['help', 'stats', 'log', 'level', 'quests', 'clear', 'history', 'whoami', 'date', 'uptime', 'ls', 'cat', 'pwd', 'echo', 'neofetch']
const pad = (s: string, n: number) => (s.length >= n ? s : s + ' '.repeat(n - s.length))
const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7)

function bar(frac: number, width = 24) {
  const f = Math.round(Math.max(0, Math.min(1, frac)) * width)
  return `[${'█'.repeat(f)}${'░'.repeat(width - f)}]`
}

function lsTree(nodes: TreeNode[]): string {
  return nodes.map((n) => (n.children ? `${n.name}/` : n.name)).join('   ')
}
function findDir(path: string): TreeNode[] | null {
  const parts = path.replace(/^\.?\/?|\/$/g, '').split('/').filter(Boolean)
  let level = TREE
  for (const p of parts) {
    const hit = level.find((n) => n.name === p && n.children)
    if (!hit) return null
    level = hit.children!
  }
  return level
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
      if (sub === 'status') return [['out', 'On branch main'], ['out', "Your branch is up to date with 'origin/main'."], ['dim', ''], ['ok', 'nothing to commit, working tree clean']]
      if (sub === 'push') return [['dim', 'Enumerating objects: 12, done.'], ['dim', `Writing objects: 100% (7/7), ${(h % 40) / 10 + 1.2} KiB | ${(h % 9) + 1}.2 MiB/s, done.`], ['out', `To github.com:life-os/core.git`], ['ok', `   ${(h % 0xfffffff).toString(16).slice(0, 7)}..${(h * 7 % 0xfffffff).toString(16).slice(0, 7)}  main -> main`]]
      if (sub === 'log') return [['acc', `commit ${(h * 2654435761 >>> 0).toString(16)}${(h * 97 >>> 0).toString(16)}`], ['out', 'Author: you <you@life-os>'], ['dim', ''], ['out', '    ship daily quests + level-up overlay']]
      return [['dim', `git: '${sub}' completed in ${ms}ms`]]
    }
    case 'npm':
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
      return [['dim', `opening ${args[0] ?? '.'} in the editor panel ↑ (it types by itself)`]]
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

export function Console({ className }: { className?: string }) {
  const s = useStore()
  const actions = useActions()
  const prompt = `${s.settings.name.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'user'}@life-os:~$`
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

  // autofocus on devices with a real keyboard
  useEffect(() => {
    if (window.matchMedia('(pointer: fine)').matches) input.current?.focus({ preventScroll: true })
  }, [])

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
            ['out', '  stats                  overview: xp, streak, skills, quests'],
            ['out', '  log <type> <amount>    commit an activity, e.g. log workout 45'],
            ['out', '                         units optional: log reading 20 pages'],
            ['out', '  level                  level progress and next rank'],
            ['out', '  quests                 today’s daily quests'],
            ['out', '  clear                  clear the screen (or Ctrl+L)'],
            ['dim', '  also: history whoami date uptime ls cat pwd echo neofetch'],
            ['dim', '  ↑/↓ history · Tab completes'],
          ],
          0,
        )
      case 'clear':
      case 'cls':
        return setLines([])
      case 'stats': {
        const m = multiplierFor(st.streak)
        const badges = st.achievements.filter((a) => a.earned).length
        return stream(
          [
            ['acc', `${pad('player', 10)}${st.settings.name} · lvl ${st.player.level} ${rankFor(st.player.level).title}`],
            ['out', `${pad('xp', 10)}${st.totalXp.toLocaleString('en-US')} total · +${st.todayXp} today`],
            ['out', `${pad('streak', 10)}${st.streak}d (best ${st.bestStreak}d)${st.rules.streakMultiplier ? ` · ${fmtX(m.x)}` : ''}`],
            ['out', `${pad('week', 10)}${formatDuration(st.weekMinutes)} logged`],
            ['out', `${pad('skills', 10)}${st.skills.map((x) => `${SKILL_LABEL[x.id].toLowerCase()} ${x.level}`).join(' · ')}`],
            ['out', `${pad('quests', 10)}${st.todayQuests.filter((q) => q.done).length}/${st.todayQuests.length} today · ${st.questsDone} cleared all-time`],
            ['out', `${pad('badges', 10)}${badges}/${st.achievements.length}`],
            ['dim', `${pad('entries', 10)}${st.entries.length} · build ${VERSION_PREFIX}${st.build}`],
          ],
          18,
        )
      }
      case 'level': {
        const rank = rankFor(st.player.level)
        const out: Out[] = [
          ['acc', `LEVEL ${st.player.level} · ${rank.title}`],
          ['out', `${bar(st.player.into / st.player.need)} ${Math.round((st.player.into / st.player.need) * 100)}%  ${st.player.into.toLocaleString('en-US')}/${st.player.need.toLocaleString('en-US')} xp`],
        ]
        if (rank.next) out.push(['dim', `next rank: ${rank.next.title} at lvl ${rank.next.from} (${(xpForLevel(rank.next.from) - st.totalXp).toLocaleString('en-US')} xp to go)`])
        else out.push(['dim', 'top rank reached. legend.'])
        return stream(out, 18)
      }
      case 'quests': {
        if (!st.todayQuests.length) return add('dim', 'no quests generated yet')
        const w = Math.max(...st.todayQuests.map((q) => q.title.length)) + 2
        return stream(
          [
            ['acc', `daily quests · ${st.todayQuests.filter((q) => q.done).length}/${st.todayQuests.length} complete`],
            ...st.todayQuests.map((q): Out => [q.done ? 'ok' : 'out', `${q.done ? '[x]' : '[ ]'} ${pad(q.title, w)}${pad(`${Math.min(q.progress, q.target)}/${q.target} ${UNIT_SHORT[q.unit]}`, 14)}+${q.bonus}xp`]),
            ['dim', st.todayQuests.every((q) => q.done) ? 'all clear. bonus banked.' : `tip: log ${st.todayQuests.find((q) => !q.done)!.type} ${Math.max(1, st.todayQuests.find((q) => !q.done)!.target - st.todayQuests.find((q) => !q.done)!.progress)}`],
          ],
          18,
        )
      }
      case 'log': {
        const p = parseLog(line)
        if (!p) return stream([['err', 'usage: log <type> <amount> [unit] [note]'], ['dim', `types: ${st.rules.types.map((t) => t.id).join(', ')}`]], 0)
        const known = matchType(st.rules.types, p.type)
        const item = actions.log({ type: p.type, amount: p.amount, note: p.note })
        return stream(
          [
            ['dim', `> ${known ? `${known.id}: ${known.xpPerUnit}xp/${UNIT_SHORT[known.unit]}` : `new type '${p.type}' registered`} · writing logs/${item.type}.log`],
            ['ok', `✓ committed ${item.hash} · ${item.label} ${fmtAmount(item.amount, item.unit)} · +${item.xp}xp${item.mult > 1 ? ` (${fmtX(item.mult)})` : ''}`],
            ['dim', `build ${VERSION_PREFIX}${item.build}`],
          ],
          40,
        )
      }
      case 'history':
        return stream(hist.length ? hist.map((h, i): Out => ['out', `${String(i + 1).padStart(4)}  ${h}`]) : [['dim', 'no history yet']], 0)
      case 'whoami':
        return add('out', `${st.settings.name} · ${rankFor(st.player.level).title} · uid 1000`)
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
        const f = FILES.find((x) => x.path === args[0] || x.path.endsWith('/' + args[0]) || x.path === args[0]?.replace(/^\.\//, ''))
        if (!f) return add('err', `cat: ${args[0] ?? ''}: No such file or directory`)
        return stream(f.code.trimEnd().split('\n').slice(0, 40).map((l): Out => ['out', l]), 0)
      }
      case 'neofetch':
        return stream(
          [
            ['acc', `   ▄▄▄▄▄    ${st.settings.name}@life-os`],
            ['acc', `  █ ◉ ◉ █   ───────────────`],
            ['acc', `  █  ▀  █   OS: life-os ${VERSION_PREFIX}${st.build}`],
            ['acc', `   ▀▀▀▀▀    Uptime: ${fmtUptime(Date.now() - SESSION_START)}`],
            ['out', `            Level: ${st.player.level} (${rankFor(st.player.level).title})`],
            ['out', `            Streak: ${st.streak}d · XP: ${st.totalXp.toLocaleString('en-US')}`],
            ['out', `            Shell: zsh 5.9 · Theme: ${st.settings.nightShift ? 'night-shift' : 'midnight'}`],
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
    } else if (parts[0] === 'cat' && parts.length === 2) {
      const hits = FILES.map((f) => f.path).filter((p) => p.startsWith(parts[1]) || p.split('/').pop()!.startsWith(parts[1]))
      if (hits.length === 1) setValue(`cat ${hits[0]}`)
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
      <div ref={box} className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pt-3 font-mono text-[12.5px] leading-[1.6]" role="log" aria-live="polite">
        {lines.map((l) => (
          <div
            key={l.id}
            className={cn(
              'whitespace-pre-wrap break-words',
              l.kind === 'in' && 'text-text',
              l.kind === 'out' && 'text-text/80',
              l.kind === 'ok' && 'text-accent',
              l.kind === 'acc' && 'text-accent text-glow',
              l.kind === 'err' && 'text-text underline decoration-white/20 decoration-dotted underline-offset-4',
              l.kind === 'dim' && 'text-muted',
            )}
          >
            {l.prompt && <span className="text-accent">{l.prompt} </span>}
            {l.text || ' '}
          </div>
        ))}
      </div>
      <label className="flex items-center gap-2 px-4 pb-3 pt-1 font-mono text-[12.5px] leading-[1.6]">
        <span className="shrink-0 text-accent">{prompt}</span>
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
            className="w-full bg-transparent text-transparent caret-transparent outline-none selection:bg-accent/30 selection:text-text"
          />
          {/* mirror with a block cursor */}
          <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre text-text">
            {value.slice(0, caret)}
            <span className={cn(focused ? 'blink bg-accent text-black' : 'border border-accent/60 text-transparent', 'inline-block min-w-[0.6em]')}>
              {value[caret] ?? ' '}
            </span>
            {value.slice(caret + 1)}
          </span>
        </span>
      </label>
    </div>
  )
}
