/** The fake repo shown in the Terminal page. Purely cosmetic. */
export type Lang = 'ts' | 'rs' | 'go' | 'py' | 'toml' | 'yaml' | 'md'

export type FakeFile = { path: string; lang: Lang; code: string; typed?: boolean }

export const FILES: FakeFile[] = [
  {
    path: 'src/core/neural_engine.ts',
    lang: 'ts',
    typed: true,
    code: `import { Tensor, softmax } from './tensor'
import type { Entry, FocusVector } from '../types'

// Predicts tomorrow's best activity from the last 21 days of entries.
export class NeuralEngine {
  private weights: Tensor
  private readonly lr = 0.0125

  constructor(private readonly dims = 4) {
    this.weights = Tensor.random([dims, dims], { seed: 0x1fe })
  }

  forward(input: FocusVector): number[] {
    const z = this.weights.matmul(Tensor.from(input))
    return softmax(z.data)
  }

  train(entries: Entry[], epochs = 32): number {
    let loss = 0
    for (let epoch = 0; epoch < epochs; epoch++) {
      for (const e of entries) {
        const pred = this.forward(e.focus)
        const grad = pred.map((p, i) => p - (i === e.target ? 1 : 0))
        this.weights = this.weights.sub(Tensor.outer(grad, e.focus).scale(this.lr))
        loss += -Math.log(pred[e.target] + 1e-9)
      }
    }
    return loss / (epochs * entries.length)
  }

  suggest(today: FocusVector): string {
    const scores = this.forward(today)
    const best = scores.indexOf(Math.max(...scores))
    return ['workout', 'reading', 'coding', 'sales'][best]
  }
}
`,
  },
  {
    path: 'src/daemon/log_daemon.rs',
    lang: 'rs',
    typed: true,
    code: `use std::collections::HashMap;
use std::time::{Duration, Instant};

/// Watches the log directory and commits every new entry to the ledger.
pub struct LogDaemon {
    units: HashMap<String, &'static str>,
    totals: HashMap<String, u32>,
    started: Instant,
}

impl LogDaemon {
    pub fn new(units: HashMap<String, &'static str>) -> Self {
        Self { units, totals: HashMap::new(), started: Instant::now() }
    }

    pub fn commit(&mut self, kind: &str, amount: u32) -> Result<u32, String> {
        let unit = self.units.get(kind).ok_or(format!("unknown type: {}", kind))?;
        let total = self.totals.entry(kind.to_string()).or_insert(0);
        *total += amount;
        println!("[DAEMON] {}.log committed {} {}", kind, amount, unit);
        Ok(*total)
    }

    pub fn uptime(&self) -> Duration {
        self.started.elapsed()
    }
}
`,
  },
  {
    path: 'src/core/streak_guard.go',
    lang: 'go',
    typed: true,
    code: `package core

import (
	"errors"
	"time"
)

// StreakGuard keeps the streak alive: any entry on a day counts.
type StreakGuard struct {
	days map[string]bool
	tz   *time.Location
}

var ErrBroken = errors.New("streak broken: no commits yesterday")

func NewStreakGuard(tz *time.Location) *StreakGuard {
	return &StreakGuard{days: make(map[string]bool), tz: tz}
}

func (g *StreakGuard) Mark(t time.Time) {
	g.days[t.In(g.tz).Format("2006-01-02")] = true
}

func (g *StreakGuard) Length(now time.Time) (int, error) {
	n := 0
	day := now.In(g.tz)
	if !g.days[day.Format("2006-01-02")] {
		day = day.AddDate(0, 0, -1)
	}
	for g.days[day.Format("2006-01-02")] {
		n++
		day = day.AddDate(0, 0, -1)
	}
	if n == 0 {
		return 0, ErrBroken
	}
	return n, nil
}
`,
  },
  {
    path: 'scripts/weekly_report.py',
    lang: 'py',
    typed: true,
    code: `from collections import defaultdict
from dataclasses import dataclass
from datetime import date, timedelta

@dataclass
class Line:
    type: str
    total: int
    sessions: int

def weekly_report(entries: list[dict], today: date) -> list[Line]:
    """Totals per activity type for the last 7 days, biggest first."""
    since = (today - timedelta(days=6)).isoformat()
    totals = defaultdict(lambda: [0, 0])
    for e in entries:
        if e["date"] >= since:
            totals[e["type"]][0] += e["amount"]
            totals[e["type"]][1] += 1
    lines = [Line(t, a, n) for t, (a, n) in totals.items()]
    return sorted(lines, key=lambda l: l.total, reverse=True)

if __name__ == "__main__":
    for line in weekly_report([], date.today()):
        print(f"{line.type:<10}{line.total:>6}  ({line.sessions} sessions)")
`,
  },
  {
    path: 'Cargo.toml',
    lang: 'toml',
    code: `[package]
name = "log-daemon"
version = "1.4.0"
edition = "2021"

[dependencies]
notify = "6.1"
serde = { version = "1.0", features = ["derive"] }
tokio = { version = "1", features = ["rt-multi-thread", "macros"] }
`,
  },
  {
    path: 'config/system.yaml',
    lang: 'yaml',
    code: `# life-os runtime config
daemon:
  watch: ./logs
  flush_interval_ms: 250
goals:
  monthly_hours: 40
  week_starts: monday
display:
  night_shift: auto
  crt: false
`,
  },
  {
    path: 'README.md',
    lang: 'md',
    code: `# life-os

Personal operating system. Log the work, watch the line.

    $ life-os log workout 45
    ✓ committed workout 45 min

Quiet, focused, shipping.
`,
  },
]

export type TreeNode = { name: string; path: string; children?: TreeNode[] }

/** Folder tree for the sidebar; a few entries are decoys with no content. */
export const TREE: TreeNode[] = [
  {
    name: 'src',
    path: 'src',
    children: [
      {
        name: 'core',
        path: 'src/core',
        children: [
          { name: 'neural_engine.ts', path: 'src/core/neural_engine.ts' },
          { name: 'streak_guard.go', path: 'src/core/streak_guard.go' },
          { name: 'tensor.ts', path: 'src/core/tensor.ts' },
        ],
      },
      {
        name: 'daemon',
        path: 'src/daemon',
        children: [
          { name: 'log_daemon.rs', path: 'src/daemon/log_daemon.rs' },
          { name: 'watcher.rs', path: 'src/daemon/watcher.rs' },
        ],
      },
      { name: 'types.ts', path: 'src/types.ts' },
    ],
  },
  { name: 'scripts', path: 'scripts', children: [{ name: 'weekly_report.py', path: 'scripts/weekly_report.py' }] },
  { name: 'config', path: 'config', children: [{ name: 'system.yaml', path: 'config/system.yaml' }] },
  { name: 'logs', path: 'logs', children: [{ name: 'activity.log', path: 'logs/activity.log' }] },
  { name: 'Cargo.toml', path: 'Cargo.toml' },
  { name: 'README.md', path: 'README.md' },
]

export const LANG_LABEL: Record<Lang, string> = { ts: 'TypeScript', rs: 'Rust', go: 'Go', py: 'Python', toml: 'TOML', yaml: 'YAML', md: 'Markdown' }

/* ───────── Tiny highlighter: one accent + grays, so it fits the theme (and Night Shift) ───────── */
export type TokKind = 'kw' | 'type' | 'fn' | 'str' | 'num' | 'com' | 'punct' | 'plain' | 'ws'
export type Tok = { t: TokKind; v: string }

const KW: Record<Lang, string[]> = {
  ts: 'import from export class private readonly constructor const let for of return new if else type interface extends implements this async await function'.split(' '),
  rs: 'use pub struct impl fn let mut self Self match return if else for in as Ok Err Some None'.split(' '),
  go: 'package import type struct func var return if for range make nil errors map'.split(' '),
  py: 'import from def return for in if else while and or not is class as None True False with'.split(' '),
  toml: ['true', 'false'],
  yaml: ['true', 'false', 'auto'],
  md: [],
}

const RE = /(\/\/.*|#.*)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`[^`]*`)|(\b0x[\da-f]+\b|\b\d+(?:\.\d+)?(?:e-?\d+)?\b)|([A-Za-z_]\w*)|(\s+)|([^\sA-Za-z_\d])/gi

export function tokenize(code: string, lang: Lang): Tok[] {
  const kws = new Set(KW[lang])
  const hashComments = lang === 'py' || lang === 'yaml' || lang === 'toml' || lang === 'md'
  const out: Tok[] = []
  for (const m of code.matchAll(RE)) {
    const [v, com, str, num, id, ws] = m
    if (com !== undefined) {
      if (com.startsWith('#') && !hashComments) {
        // e.g. Rust attributes: punctuation, then keep scanning the rest as code
        out.push({ t: 'punct', v: '#' })
        out.push(...tokenize(com.slice(1), lang))
      } else out.push({ t: 'com', v })
    } else if (str !== undefined) out.push({ t: 'str', v })
    else if (num !== undefined) out.push({ t: 'num', v })
    else if (id !== undefined) {
      const next = code[(m.index ?? 0) + v.length]
      out.push({ t: kws.has(v) ? 'kw' : /^[A-Z]/.test(v) ? 'type' : next === '(' ? 'fn' : 'plain', v })
    } else if (ws !== undefined) out.push({ t: 'ws', v })
    else out.push({ t: 'punct', v })
  }
  return out
}

export const TOK_CLASS: Record<TokKind, string> = {
  kw: 'text-accent',
  type: 'text-text font-medium',
  fn: 'text-white',
  str: 'text-accent/65',
  num: 'text-accent/90',
  com: 'text-muted/70 italic',
  punct: 'text-muted',
  plain: 'text-text/75',
  ws: '',
}
