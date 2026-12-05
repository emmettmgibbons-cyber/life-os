/** The fake repo shown in the Terminal page. Purely cosmetic. */
export type Lang = 'ts' | 'rs' | 'go' | 'py' | 'toml' | 'yaml' | 'md'

export type FakeFile = { path: string; lang: Lang; code: string; typed?: boolean }

export const FILES: FakeFile[] = [
  {
    path: 'src/core/neural_engine.ts',
    lang: 'ts',
    typed: true,
    code: `import { Tensor, softmax } from './tensor'
import type { Entry, SkillVector } from '../types'

// Predicts tomorrow's best activity from the last 21 days of entries.
export class NeuralEngine {
  private weights: Tensor
  private readonly lr = 0.0125

  constructor(private readonly dims = 4) {
    this.weights = Tensor.random([dims, dims], { seed: 0x1fe })
  }

  forward(input: SkillVector): number[] {
    const z = this.weights.matmul(Tensor.from(input))
    return softmax(z.data)
  }

  train(entries: Entry[], epochs = 32): number {
    let loss = 0
    for (let epoch = 0; epoch < epochs; epoch++) {
      for (const e of entries) {
        const pred = this.forward(e.skills)
        const grad = pred.map((p, i) => p - (i === e.target ? 1 : 0))
        this.weights = this.weights.sub(Tensor.outer(grad, e.skills).scale(this.lr))
        loss += -Math.log(pred[e.target] + 1e-9)
      }
    }
    return loss / (epochs * entries.length)
  }

  suggest(today: SkillVector): string {
    const scores = this.forward(today)
    const best = scores.indexOf(Math.max(...scores))
    return ['workout', 'reading', 'coding', 'sales'][best]
  }
}
`,
  },
  {
    path: 'src/daemon/xp_daemon.rs',
    lang: 'rs',
    typed: true,
    code: `use std::collections::HashMap;
use std::time::{Duration, Instant};

/// Watches the log directory and commits XP for every new entry.
pub struct XpDaemon {
    rates: HashMap<String, f32>,
    streak: u32,
    started: Instant,
}

impl XpDaemon {
    pub fn new(rates: HashMap<String, f32>) -> Self {
        Self { rates, streak: 0, started: Instant::now() }
    }

    fn multiplier(&self) -> f32 {
        match self.streak {
            30.. => 1.5,
            7..=29 => 1.25,
            3..=6 => 1.1,
            _ => 1.0,
        }
    }

    pub fn commit(&mut self, kind: &str, amount: u32) -> Result<u32, String> {
        let rate = self.rates.get(kind).ok_or(format!("unknown type: {}", kind))?;
        let xp = (amount as f32 * rate * self.multiplier()).round() as u32;
        println!("[XP_DAEMON] {}.log committed +{}xp", kind, xp);
        Ok(xp)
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
    path: 'scripts/quest_gen.py',
    lang: 'py',
    typed: true,
    code: `import random
from dataclasses import dataclass
from statistics import median

@dataclass
class Quest:
    type: str
    target: int
    bonus: int

STEP = {"minutes": 5, "pages": 5, "reps": 10}

def generate(day: str, history: list[dict], types: list[dict]) -> list[Quest]:
    """Pick 3 activity types, weighted by recent use, with stretch targets."""
    rng = random.Random(day)
    weights = [1 + sum(1 for h in history if h["type"] == t["id"]) for t in types]
    picked = []
    pool = list(zip(types, weights))
    while len(picked) < 3 and pool:
        t, _ = rng.choices(pool, weights=[w for _, w in pool])[0]
        pool = [(x, w) for x, w in pool if x is not t]
        picked.append(t)

    quests = []
    for t in picked:
        amounts = [h["amount"] for h in history if h["type"] == t["id"]] or [30]
        step = STEP[t["unit"]]
        target = round(median(amounts) * rng.uniform(1.05, 1.25) / step) * step
        quests.append(Quest(t["id"], target, max(20, min(120, target // 2))))
    return quests

if __name__ == "__main__":
    print(generate("2026-12-05", [], [{"id": "coding", "unit": "minutes"}]))
`,
  },
  {
    path: 'Cargo.toml',
    lang: 'toml',
    code: `[package]
name = "xp-daemon"
version = "1.3.0"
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
streak:
  tiers: [1.0, 1.1, 1.25, 1.5]
  thresholds: [0, 3, 7, 30]
display:
  night_shift: auto
  crt: false
`,
  },
  {
    path: 'README.md',
    lang: 'md',
    code: `# life-os

Personal operating system. Minutes in, XP out.

    $ life-os log workout 45
    ✓ committed +45xp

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
          { name: 'xp_daemon.rs', path: 'src/daemon/xp_daemon.rs' },
          { name: 'watcher.rs', path: 'src/daemon/watcher.rs' },
        ],
      },
      { name: 'types.ts', path: 'src/types.ts' },
    ],
  },
  { name: 'scripts', path: 'scripts', children: [{ name: 'quest_gen.py', path: 'scripts/quest_gen.py' }] },
  { name: 'config', path: 'config', children: [{ name: 'system.yaml', path: 'config/system.yaml' }] },
  { name: 'logs', path: 'logs', children: [{ name: 'xp.log', path: 'logs/xp.log' }] },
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
