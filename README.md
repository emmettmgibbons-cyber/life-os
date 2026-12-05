# Life OS

A personal operating system that feels like a dark office at 2am: quiet, focused, shipping.
React + Vite + TypeScript + Tailwind v4, Framer Motion for animation, localStorage for data.

```bash
npm install
npm run dev
```

![Desktop](docs/screenshots/desktop.png)

## Using it

- **⌘K / Ctrl+K** opens the command palette. Jump to any page, toggle Night Shift or sound, or log work:
  `log workout 45`, `log sales 60 closed acme`, `deep-work 90`. Format: `log <thing> <minutes> [note]`.
- Every log is a "commit": minutes become XP, the build number bumps (`v1.3.N`), and a toast reports it.
- **Top bar**: weekly grind hours (`up 3h 15m`), daily energy battery (today's XP / 240), live status and clock, sound and Night Shift toggles.
- **Dashboard** (bento grid; every card reacts to hover and click):
  - **Player**: level, rank title (Initiate → Operator → Specialist → Architect → Legend at levels 1/5/10/20/35), total XP, animated ring to the next level. Hover the ring for %, click the card for the rank ladder.
  - **Streak**: flame counter and the live XP multiplier (x1.1 at 3d, x1.25 at 7d, x1.5 at 14d, x2 at 30d). It applies to every timed log. Click for the tiers.
  - **Skills**: Strength, Mind, Code, Persuasion, each levelling every 500 XP. Logs map to a skill by name (workout → Strength, reading → Mind, deep-work → Code, sales → Persuasion). Click a skill to filter the chart and feed.
  - **Weekly XP** (Recharts): this week vs last week per day; hover for detail, click a day to filter the feed.
  - **Today's quests**: 3 per day, each from a different skill, with flat bonus XP and a burst when ticked. Untick to take it back. Shows the last 7 days of clears.
  - **Recent activity**: click a row for details and Revert.
- **Sample data**: the first run seeds ~10 weeks of history. ⌘K → "Wipe all data" clears it; ⌘K → "Load sample data" brings it back. Rename yourself by typing `name Alex` in ⌘K or with the pencil on the sidebar profile.
- **Sidebar**: labeled on wide screens, collapses to icons (« button); auto-collapses under 1024px.
- **Log page**: form-based logging and the full commit history; hover a row to revert it.
- **Design kit**: ⌘K → "Open design kit" (`#/kit`) shows every component.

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
