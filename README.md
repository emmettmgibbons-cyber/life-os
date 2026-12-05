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
- **Dashboard**: a black take on a fintech / store-admin dashboard, all computed from your entries:
  - **Header**: "Welcome back" with round action buttons: **Log**, one per activity type (opens the palette with `log <type>` ready), and **Command**. A dismissible notice strip shows below it when there is something to say.
  - **My activity**: stacked cards, one per type, each with this month's total and the change vs last month. Click the stack or the dots to cycle.
  - **Overview**: monthly time this year vs last year (two lines, Jan–Dec), filterable by type.
  - **Monthly goal**: hours this month against your goal, drawn as a tick bar, with the daily pace needed.
  - **Overview performance**: Total time, Sessions, Pages read, Active days for Day / Week / Month / Year, each with a change badge vs the previous period.
  - **Quick log**: pick a type, type an amount, Log.
  - **Total time**: thin bars, daily for 30 days or monthly for 12 months, with hover tooltips.
  - **Advisor**: one dry suggestion based on what you have (and have not) logged this week.
  - **Recent entries** (searchable table), **Last 7 days** bars, **Activity types** with entry counts, **Recent activities** timeline.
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
| Surfaces | `#0d0d0f` `#161618` `#1f1f22` | darker | `bg-surface-1/2/3` |
| Text | `#f2f2f2` | `#e2dccf` (warm) | `text-text` |
| Secondary text | `#8a8a8f` | `#77726a` | `text-muted` |
| Accent (progress, active only) | `#22d3ee` | `#f5a524` | `text-accent` / `bg-accent` |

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
