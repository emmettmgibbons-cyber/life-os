# Life OS

A personal operating system that feels like a dark office at 2am: quiet, focused, shipping.
React + Vite + TypeScript + Tailwind v4, Framer Motion for animation, localStorage for data.

```bash
npm install
npm run dev
```

![Desktop](docs/screenshots/desktop.png)

| Night Shift | Settings |
| --- | --- |
| ![Night Shift](docs/screenshots/night-shift.png) | ![Settings](docs/screenshots/settings.png) |

## Using it

- **⌘K / Ctrl+K** opens the command palette. Jump to any page, toggle Night Shift or sound, or log work:
  `log workout 45`, `log reading 20 pages ch 3`, `log sales 60 closed acme`. Format: `log <type> <amount> [unit] [note]`.
  An unknown type becomes a new custom type (tracked in minutes).
- Every entry is a "commit": the build number bumps (`v1.4.N`) and a toast confirms it (plus "Streak extended" when it starts a new day).
- **Top bar**: hours logged this week, a battery for today's minutes against the daily share of your monthly goal, live status and clock, sound and Night Shift toggles. On mobile a gear opens Settings.
- **Dashboard**: built from `docs/DESIGN_PROMPT.md` (Claude Console calm + Wix admin structure + fintech personality), all from your entries:
  - **Header**: serif greeting, pill actions (**+ Log**, one per type, **Command**, **Open log**), and a dismissible notice strip when something matters.
  - **Summary row**: This month, Monthly goal (ring), Streak (with best). A snap carousel on phones.
  - **My activity** card stack (one card per type, this month vs last) and **Overview**: this year vs last year as two lines, with a hover marker and a chip per line.
  - **Overview performance**: Total time, Sessions, Pages read, Active days for Day / Week / Month / Year, with green/red change pills and the baseline.
  - **Monthly goal** tick meter with the daily pace, **Total time** hairline bars (30 days, 12 months or every day this year) with a floating tooltip.
  - **Advisor**, **Quick log** (type carousel + amount), **Recent entries** table, **Movement** (last 7 days, today highlighted), **Activity types**, **Recent activities**, and pastel **Your activities** tiles.
  - Every card has an empty state ("—" plus a hint), and the charts carry a screen-reader summary.
- **Log page** (`#/log`):
  - **New commit**: pick a type (or **+ Custom**), an amount in its unit (minutes, pages or reps) with presets and steppers, a date and an optional note. A summary shows what today looks like with it.
  - **History**: search, filter by type, grouped by day with day totals. Hover a row to **edit** or **delete** it; deletes can be undone from the toast.
- **Settings** (`#/settings`): activity types (rename custom ones, change their unit, delete unused ones, add new), the **monthly goal** in hours, profile name, and **export / import / wipe** of your data (JSON).
- **Sidebar**: labeled on wide screens, collapses to icons (« button); auto-collapses under 1024px; a bottom tab bar on mobile.
- **Terminal** (`#/terminal`): a cosmetic dev environment. A file tree, an editor that types real-looking TS/Rust/Go/Python on a loop, and a `tail -f` log that mixes system noise with your real commits and streak. Fake CPU/MEM sparklines, a real 14-day minutes sparkline, session uptime and a GitHub-style heatmap of entries over the last year. Toggles for CRT scanlines and matrix rain.
  - The shell is real: `stats`, `log <type> <amount> [unit] [note]`, `week`, `types`, `clear`, `help`, plus `history`, `whoami`, `date`, `uptime`, `ls`, `cat <file>`, `pwd`, `echo`, `neofetch`. ↑/↓ history, Tab completion, Ctrl+L clears. Anything else gets a convincing fake response.
- **Design kit**: ⌘K → "Open design kit" (`#/kit`) shows every component.

## Data (`src/lib/engine.ts`)

| Type | Unit |
| --- | --- |
| Workout | minutes |
| Reading | pages |
| Coding | minutes |
| Sales | minutes |

- Stored: `life-os:entries` (`{type, amount, note, date, ...}`), `life-os:rules` (activity types), `life-os:build`, `life-os:settings`.
- Nothing derived is stored: `derive(entries, rules)` recomputes items, totals, streak and today/week figures, so editing an entry or a type updates everything consistently. `periodRange` and `pctChange` power the period comparisons on the dashboard.
- Earlier versions had an XP / levels / quests layer. It is gone; old quest bonus entries are ignored and your real entries are kept.

## Design system

| Token | Default | Night Shift | Tailwind |
| --- | --- | --- | --- |
| Background | `#000000` | `#000000` | `bg-bg` |
| Surfaces | `#0f0f10` `#161616` `#1f1f1f` | warmer, darker | `bg-surface-1/2/3` |
| Text | `#f2f0ea` | `#ebe4d6` | `text-text` |
| Secondary text | `#8c8a85` | `#938c80` | `text-muted` |
| Change pills | `#4ade80` / `#f87171` | same | `text-pos` / `text-neg` |
| Activity tiles | `#6aa7ec` `#ef9f76` `#efeee6` `#b9d3c7` | same | `bg-tile-*` |
| Accent (progress, active only) | `#22d3ee` | `#f5a524` | `text-accent` / `bg-accent` |

Tailwind's default palette is disabled (`--color-*: initial`), so nothing outside these tokens sneaks in.
For glows, use `rgb(var(--accent-rgb) / <alpha>)`; it follows Night Shift automatically. Never hard-code the cyan.

Fonts: Newsreader (`font-serif`) for the greeting only, Inter (`font-sans`) for UI and numbers (`.tnum`), JetBrains Mono (`font-mono`) for small meta and code. Both bundled via Fontsource.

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
