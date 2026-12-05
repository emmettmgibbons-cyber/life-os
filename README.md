# Life OS

Personal operating system — React + Vite + TypeScript + Tailwind v4, Framer Motion for animation, localStorage for data.

```bash
npm install
npm run dev
```

## Design system

| Token | Value | Tailwind |
| --- | --- | --- |
| Background | `#000000` | `bg-bg` |
| Surfaces | `#0d0d0f` `#161618` `#1f1f22` | `bg-surface-1/2/3` |
| Text | `#f2f2f2` | `text-text` |
| Secondary text | `#8a8a8f` | `text-muted` |
| Accent (XP, progress, active only) | `#22d3ee` | `text-accent` / `bg-accent` |

The default Tailwind palette is disabled (`--color-*: initial` in `src/index.css`), so nothing outside these tokens can sneak in.

Fonts: Inter (`font-sans`) for UI, JetBrains Mono (`font-mono`) for numbers and code — both bundled via Fontsource, no network fetch.

### Components (`src/components`)

- **GlassCard** — liquid glass surface; lifts and tilts toward the cursor, with a soft glow on hover. Props: `tilt`, `lift`, `padding`, `static`.
- **StatNumber** — mono number that counts up whenever `value` changes. Props: `label`, `prefix`, `suffix`, `decimals`, `accent`, `size`.
- **ProgressBar** — spring-animated accent fill. Props: `value`, `max`, `label`, `valueText`, `size`.
- **Button** — `primary | glass | ghost`, sizes `sm | md | lg | icon`; squishes on press.
- **Sidebar** — icon rail on desktop, bottom tab bar under `md`.
- **Backdrop** — slow-drifting blurred blobs behind everything so the glass blur reads.

Hooks: `useLocalStorage(key, initial)` (namespaced `life-os:`), `useHashRoute()` (`#/quests` etc.).

All motion respects `prefers-reduced-motion`.

![Desktop](docs/screenshots/desktop.png)
