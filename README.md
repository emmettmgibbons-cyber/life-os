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

![Code page](docs/screenshots/code.png)

## Using it

- **⌘K / Ctrl+K** opens the command palette. Jump to any page, toggle Night Shift or sound, or log work:
  `log workout 45`, `log reading 20 pages ch 3`, `log sales 60 closed acme`. Format: `log <type> <amount> [unit] [note]`.
  An unknown type becomes a new custom type (tracked in minutes).
- Every entry is a "commit": the build number bumps (`v1.4.N`) and a toast confirms it (plus "Streak extended" when it starts a new day).
- **Top bar**: hours logged this week, a battery for today's minutes against the daily share of your monthly goal, live status and clock, sound and Night Shift toggles. On mobile a gear opens Settings.
- **Dashboard**: a black, monochrome take on a fintech wallet dashboard (top) and a Wix store dashboard (bottom), all from your entries:
  - **Header**: "Welcome back" with pill actions (**+ Log**, one per type, **Command**) and a dismissible notice strip.
  - **Wallet stack**: one band per activity type with this month's amount, over a front card with total time this month and a + button. Next to it, **Overview**: this year vs last year as two lines, with a hover marker and a chip per line.
  - **Monthly goal** (the "spending limit" card): a full-width tick bar, date range, logged vs goal. **Quick log** (the "quick transfer" card): type avatars, amount, Log.
  - **Recent entries** (transactions table) and **Movement** (last 7 days, today highlighted).
  - **Overview performance**: Total time, Sessions, Pages read, Active days for Day / Week / Month / Year with green/red change pills. **Total time**: hairline bars (30 days, 12 months or every day this year) with a tooltip card.
  - Right rail: **Advisor**, **Activity types** with counts, **Recent activities**.
  - No glow or light effects: white is the accent (amber in Night Shift); the only colors are the green/red change pills.
- **Log page** (`#/log`):
  - **New commit**: pick a type (or **+ Custom**), an amount in its unit (minutes, pages or reps) with presets and steppers, a date and an optional note. A summary shows what today looks like with it.
  - **History**: search, filter by type, grouped by day with day totals. Hover a row to **edit** or **delete** it; deletes can be undone from the toast.
- **Settings** (`#/settings`): activity types (rename custom ones, change their unit, delete unused ones, add new), the **monthly goal** in hours, profile name, and **export / import / wipe** of your data (JSON).
- **Sidebar**: labeled on wide screens, collapses to icons (« button); auto-collapses under 1024px; a bottom tab bar on mobile.
- **Code** (`#/terminal`): a full-screen code editor that opens the app's own source (loaded raw with `import.meta.glob`), styled like a minimal Zed/VS Code. Flat black surfaces, 1px hairlines, Geist / Geist Mono, a Vesper-style Shiki theme (warm keywords, mint strings, gray calls, white names, no blue).
  - **Layout**: title bar (project and branch, `Ctrl K` search), activity rail (Explorer, Search, Source control, Run, Settings), resizable sidebar (`Ctrl B`), tabs, breadcrumb with the function at the cursor, editor, resizable bottom panel (`Ctrl J`) and a status bar (branch, problems, Ln/Col, spaces, encoding, language, clock). The first title-bar dot goes back to the dashboard.
  - **Editor**: line numbers, current-line highlight, block cursor, indent guides, minimap (click or drag to scroll). Editable: Tab / Shift+Tab indent, Enter keeps indentation, `Ctrl /` toggles comments, native undo. Highlighting is incremental (only edited lines re-tokenize; a full pass runs when typing pauses).
  - **Tabs**: drag to reorder, close with the x, middle-click or `Alt W`; `Alt Shift T` reopens; `Alt [` / `Alt ]` switch. Unsaved tabs show a dot; `Ctrl S` saves the edit to this browser (the repository is never written). Source control lists changes with discard, plus the real recent commits baked in at build time.
  - **Quick open** (`Ctrl K` / `Ctrl P`): fuzzy file search; `>` for commands, `:` to go to a line (`Ctrl G`). **Search** (`Ctrl Shift F`) across every file with match-case and regex.
  - **Panel**: Terminal (the life-os shell: `stats`, `log <type> <amount>`, `week`, `types`, `ls`, `cat`, `open <file>`, `npm run <script>`, `git log`, history and Tab completion), Problems (TODO / FIXME notes), Output (your commits and editor events) and Ports.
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
| Accent (progress, active only) | `#f2f0ea` (white) | `#f5a524` | `text-accent` / `bg-accent` |

Tailwind's default palette is disabled (`--color-*: initial`), so nothing outside these tokens sneaks in.
Use `bg-accent` / `text-accent` (or `rgb(var(--accent-rgb) / <alpha>)`) so Night Shift recolors it. No glows or light effects.

Fonts: Inter (`font-sans`) for UI and numbers (`.tnum`), JetBrains Mono (`font-mono`) for small meta and code. Both bundled via Fontsource.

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

State lives in `src/lib/store.tsx` (logs, build, settings, all derived stats), toasts in `src/lib/toast.tsx`, sounds in `src/lib/sound.ts`.

### Performance

Built to stay smooth on a Chromebook:
- Ambient motion animates `transform` and `opacity` only.
- Light pools are plain radial gradients, with no `filter: blur`.
- Grain is a static layer.
- Toasts and the palette overlay skip backdrop blur.
- Backdrop blur is reserved for glass panels and the OS bars.

All motion respects `prefers-reduced-motion`.
