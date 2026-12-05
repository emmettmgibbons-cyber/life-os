# Life OS

A personal operating system that feels like a dark office at 2am: quiet, focused, shipping.
React + Vite + TypeScript + Tailwind v4, Framer Motion for animation, localStorage for data.

```bash
npm install
npm run dev
```

![Desktop](docs/screenshots/desktop.png)

| Log | Settings |
| --- | --- |
| ![Log](docs/screenshots/log.png) | ![Settings](docs/screenshots/settings.png) |

## Using it

- **⌘K / Ctrl+K** opens the command palette. Jump to any page, toggle Night Shift or sound, or log work:
  `log workout 45`, `log reading 20 pages ch 3`, `log sales 60 closed acme`. Format: `log <type> <amount> [unit] [note]`.
  An unknown type becomes a new custom type (minutes, 1 XP/min, skill guessed from the name).
- Every entry is a "commit": the build number bumps (`v1.3.N`) and a toast reports the XP, streak, level-ups and skill-ups.
- **Top bar**: weekly grind hours (minute-based types), daily energy battery (today's XP / 240), live status and clock, sound and Night Shift toggles. On mobile a gear opens Settings.
- **Log page** (`#/log`):
  - **New commit**: pick a type (or **+ Custom**), an amount in its unit (minutes, pages or reps) with presets and steppers, a date (today, yesterday or any past day) and an optional note. A live preview shows the exact XP: amount × rate × streak multiplier → skill, plus any level-up it would trigger.
  - **History**: search, filter by type, grouped by day with day totals. Hover a row to **edit** (type, amount, date, note) or **delete** it; deletes can be undone from the toast.
- **Settings** (`#/settings`):
  - **XP rules**: rate and skill for every type, unit for custom types, add custom types, delete unused custom ones, reset built-ins to defaults.
  - **Streak multiplier** on/off, the **level curve** table, profile name, and **export / import / wipe** of your data (JSON).
- **Dashboard** (bento grid; every card reacts to hover and click), all computed from your entries:
  - **Player**: level, rank title (Initiate → Operator → Specialist → Architect → Legend at levels 1/5/10/20/35), total XP, animated ring to the next level. Hover the ring for %, click the card for the rank ladder.
  - **Streak**: flame counter and the XP multiplier (x1.1 at 3 days, x1.25 at 7, x1.5 at 30). Click for the tiers.
  - **Skills**: Strength, Mind, Code, Persuasion, each with its own level on the same curve. Click a skill to filter the chart and feed.
  - **Weekly XP** (Recharts): this week vs last week per day; hover for detail, click a day to filter the feed.
  - **Today's quests**: 3 per day, generated from your activity types; they tick themselves when your logs hit the target. Click an open quest to log the rest.
  - **Recent activity**: click a row for the breakdown and Revert.
- **Sidebar**: labeled on wide screens, collapses to icons (« button); auto-collapses under 1024px.
- **Terminal** (`#/terminal`): a cosmetic dev environment. A file tree, an editor that types real-looking TS/Rust/Go/Python on a loop (click a file or tab to switch), and a `tail -f` log that mixes system noise with your real commits, quests, streak and level. Fake CPU/MEM sparklines, a real 14-day XP sparkline, session uptime and a GitHub-style heatmap of the last year of XP. Toggles for CRT scanlines and matrix rain (both remembered).
  - The shell is real: `stats`, `log <type> <amount> [unit] [note]`, `level`, `quests`, `clear`, `help`, plus `history`, `whoami`, `date`, `uptime`, `ls`, `cat <file>`, `pwd`, `echo`, `neofetch`. ↑/↓ history, Tab completion, Ctrl+L clears. Anything else gets a convincing fake response (`git`, `npm`, `docker`, `ping`, `sudo`…).
- **Design kit**: ⌘K → "Open design kit" (`#/kit`) shows every component.

## Game layer

- **Streak**: any activity logged on a day keeps it alive. Multiplier tiers: x1.1 at 3 days, x1.25 at 7, x1.5 at 30 (toggle in Settings). Each entry earns the tier for the streak length on its own date.
- **Daily quests** (`generateQuests`): every day 3 quests are picked from your activity types (types you used in the last 3 weeks are more likely). Each target sits a little above your usual daily amount for that type (defaults: 30 min / 20 pages / 50 reps). A quest completes automatically when that day's logs reach the target and adds its bonus XP; delete the entry and the bonus goes with it. Quests are generated once per day and stored.
- **Achievements** (`src/lib/achievements.ts`): 15 badges on the **Quests** page (`#/quests`): First Commit, Hat Trick, Week Warrior, Unbreakable, Operator, Specialist, Side Quest, Full Clear, Questmaster, Iron Body, Big Brain, 10x Engineer, Closer, Bookworm, Deep Session. Locked badges are grayed out with a progress bar; unlocks toast and keep their date.
- **Level up**: a full-screen glass overlay with a cyan light sweep, the level counting up, the new title (and "Promoted" on a rank change) and a short synthesized chime. Mute it with the speaker button in the overlay or the global sound toggle. Esc, click or "Back to work" closes it.

## XP engine (`src/lib/engine.ts`)

| Type | Unit | XP | Skill |
| --- | --- | --- | --- |
| Workout | minutes | 1 / min | Strength |
| Reading | pages | 2 / page | Mind |
| Coding | minutes | 1 / min | Code |
| Sales | minutes | 1 / min | Persuasion |

- Stored: `life-os:entries` (`{type, amount, note, date, ...}`), `life-os:rules` (types + streak toggle), `life-os:build`, `life-os:settings`.
- **XP is never stored.** `derive(entries, rules)` recomputes everything (items with XP, totals, streak, levels, skills), so editing a rule or an entry updates your whole history consistently.
- XP per entry = `round(amount × rate × multiplier)`, where the multiplier is the streak tier for the streak length ending on that entry's date.
- **Level curve**: XP to go from level L to L+1 = `100 × L^1.5` (100, 283, 520, 800, 1,118 …). Level 5 needs 1,703 XP total, level 10 needs 11,106. Skills use the same curve.
- Data from the old version is migrated once: generated sample data is dropped, anything you logged yourself is converted to entries.

## Design system

| Token | Default | Night Shift | Tailwind |
| --- | --- | --- | --- |
| Background | `#000000` | `#000000` | `bg-bg` |
| Surfaces | `#0d0d0f` `#161618` `#1f1f22` | darker | `bg-surface-1/2/3` |
| Text | `#f2f2f2` | `#e2dccf` (warm) | `text-text` |
| Secondary text | `#8a8a8f` | `#77726a` | `text-muted` |
| Accent (XP, progress, active only) | `#22d3ee` | `#f5a524` | `text-accent` / `bg-accent` |

Tailwind's default palette is disabled (`--color-*: initial`), so nothing outside these tokens sneaks in.
For glows, use `rgb(var(--accent-rgb) / <alpha>)`; it follows Night Shift automatically. Never hard-code the cyan.

Fonts: Inter (`font-sans`) for UI, JetBrains Mono (`font-mono`) for numbers, labels and code. Both bundled via Fontsource.

### House style for new pages

- Start each page with `<PageHeader eyebrow="NAME" title="Short sentence." sub="…" />`. It renders `// NAME · SESSION 0339`.
- Every section is a panel: `<GlassCard title="Panel name" meta={<HeadLink …>See all</HeadLink>}>`. Put a `Segmented` control, a select or a "See all →" link in `meta`.
- Changes are shown with `<Delta value={pct} />`: accent when up, muted when down. No reds or greens.
- Labels use the `.label` class (small uppercase mono). Values in mono.
- Copy is short and dry: "Ship it", "Committed", "Shipped today", "Back to work". Empty lists show `EmptyState` ("No commits yet. Get to work.").
- Actions that change data should go through `useActions()` so they toast, play the deploy sound and bump the build.

### Components (`src/components`)

- **GlassCard**: liquid glass window. Lifts and tilts toward the cursor, with a soft glow on hover. Props: `title`, `meta`, `chrome`, `tilt`, `lift`, `padding`, `static`.
- **StatNumber** / **Ticker**: mono numbers that roll to new values; StatNumber flashes `▲ +n` on increase.
- **ProgressBar**: spring-animated accent fill.
- **Button**: `primary | glass | ghost`, sizes `sm | md | lg | icon`; squishes on press.
- **Sidebar**: icon rail on desktop, bottom tab bar under `md`.
- **TopBar**, **CommandPalette**, **BuildBadge**, **PageHeader**.
- **Backdrop** (monitor-glow light pools), **Atmosphere** (20s scan line + 3% grain), **CursorGlow**.

State lives in `src/lib/store.tsx` (logs, build, settings, all derived stats), toasts in `src/lib/toast.tsx`, sounds in `src/lib/sound.ts`.

### Performance

Built to stay smooth on a Chromebook:
- Ambient motion animates `transform` and `opacity` only.
- Light pools are plain radial gradients, with no `filter: blur`.
- Grain is a static layer.
- Toasts and the palette overlay skip backdrop blur.
- Backdrop blur is reserved for glass panels and the OS bars.

All motion respects `prefers-reduced-motion`.
