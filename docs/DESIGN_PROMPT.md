# Life OS dashboard: design prompt

Copy everything below the line into your builder of choice (or back to me).

---

## Role and goal

You are a senior product designer and front-end engineer. Redesign the **Life OS dashboard** (React + Vite + TypeScript + Tailwind v4, Framer Motion, Recharts, lucide-react, data in localStorage) so it feels like the best parts of three products, rendered on a **black canvas**:

1. **Claude Console**: calm, warm, editorial. A serif greeting, quiet charcoal panels, big readable type, honest empty states, a few pastel illustration tiles that carry all the color.
2. **Wix store dashboard**: a disciplined admin layout. KPI tiles with delta pills, a Day/Week/Month/Year switch, a dismissible upgrade strip, a dense hairline bar chart with a floating tooltip, and a right rail (advisor, counts, activity feed).
3. **Fintech wallet dashboard**: personality and motion. A "Welcome back" header with a row of pill actions, a fanned stack of cards, a smooth two-line chart with a vertical hover marker, a tick-bar limit meter, an avatar quick-action carousel, a transaction table and "movement" bars with one highlighted bar.

The result should look like one product made by one team. It should not look like three screenshots glued together. Everything shown must come from the user's real logged activity (types: Workout in minutes, Reading in pages, Coding in minutes, Sales in minutes, plus custom types). There is **no XP, no levels, no quests, no achievements**.

## Design principles (in priority order)

1. **Quiet by default, loud on purpose.** 90% of the screen is black, charcoal and gray text. Color appears in exactly three places: the accent (progress, the active state, the primary button), the pastel type tiles, and the green/red delta pills. Nowhere else.
2. **One idea per card.** Every card answers one question ("How much this month?", "Am I on pace?", "What did I do last?"). Title on the top left, one control or link on the top right, one hero number, then supporting detail.
3. **Numbers are the heroes.** Large tabular figures and short labels. Comparisons always appear as a delta pill plus a plain-English baseline ("vs last week").
4. **Empty is a state, not an error.** Follow Claude Console: show an em dash "—" as the value, a one-line explanation ("No activity in the last 7 days") and a small secondary button ("Log a session").
5. **Motion explains, never decorates.** Numbers count up, charts draw in once, and cards lift slightly on hover. There are no looping animations on the dashboard.

## Design tokens

### Color (dark)

| Token | Value | Use |
| --- | --- | --- |
| `bg` | `#000000` | page canvas |
| `surface-1` | `#0f0f10` | sidebar, top bar |
| `surface-2` | `#161616` | cards (Claude Console panel feel) |
| `surface-3` | `#1f1f1f` | inner tiles, inputs, hover rows |
| `border` | `rgba(255,255,255,0.07)` | 1px card borders; `0.12` on hover |
| `text` | `#f2f0ea` | warm off-white, never pure #fff for body |
| `text-muted` | `#8c8a85` | labels, axes, captions |
| `accent` | `#22d3ee` (Night Shift: `#f5a524`) | progress, active tab, primary button, highlighted bar, current-year line |
| `positive` | text `#4ade80` on `rgba(74,222,128,0.12)` | up delta pill only |
| `negative` | text `#f87171` on `rgba(248,113,113,0.12)` | down delta pill only |
| Pastel type tiles | blue `#6aa7ec`, coral `#ef9f76`, cream `#efeee6`, sage `#b9d3c7` | one per activity type, as on the Console model cards |

Always express glows as `rgb(var(--accent-rgb) / a)` so Night Shift recolors everything.

### Type

- **Greeting only:** a serif (Tiempos / "Source Serif 4" / "Newsreader"), 34–40px, weight 500, tracking -0.02em. Example: "Good morning, Emmett".
- **UI:** Inter. Card titles 15px/500. Body 13–14px. Labels 12px muted (sentence case, not all caps).
- **Numbers:** Inter with `font-variant-numeric: tabular-nums`, or JetBrains Mono for small meta. Hero KPI 28–32px/600. Card hero 40px/600, tracking -0.03em.
- Never put more than two weights in one card.

### Shape, space, depth

- Card radius 16px; inner tiles 12px; pills and buttons fully round (9999px).
- 24px card padding on desktop and 18px on mobile. 16px gap between cards, 24px between sections.
- No heavy drop shadows. Depth comes from the surface step (`surface-2` on `bg`) plus a 1px border, with an inset top highlight `inset 0 1px 0 rgba(255,255,255,0.04)`.
- Optional glass only on the top bar (`backdrop-blur(16px)`, 70% opacity).

### Motion (Framer Motion)

- Card hover: `y: -2` and the border brightens, using a spring (stiffness 300, damping 25). No tilt.
- Numbers count up over 0.9s, ease-out, the first time they appear and on every change.
- Charts draw once on mount (700ms). Tooltips fade and slide 4px.
- Segmented control: a shared `layoutId` pill slides between options.
- Button press: scale 0.97.
- Respect `prefers-reduced-motion` by switching everything to instant.

## App shell

- **Sidebar (desktop, 248px), Claude Console style:**
  - Workspace switcher at the top ("Life OS · Personal" with a chevron).
  - A search field with a `⌘K` hint.
  - Grouped sections with small muted headers ("Track": Dashboard, Log, Terminal; "Money": Portfolio, Finances; "System": Settings, Design kit). Rows are 40px with an icon and label, and a chevron on rows that have children.
  - The active row gets a `surface-3` fill and full-white text.
  - A profile card is pinned to the bottom (avatar, name, "312 entries · 6d streak", chevron menu).
  - It collapses to a 72px icon rail under 1280px and becomes a bottom tab bar under 768px.
- **Top bar (40px, glass):** product name, command search in the center, and on the right: weekly hours, a today battery, ONLINE dot, clock, sound and Night Shift toggles.

## Dashboard anatomy (desktop 12-column grid, max-width 1360px, centered)

### Row 0: Header (fintech plus Console)

- Left: the serif greeting "Good evening, {name}". Below it, a muted line: "4 logged today · 6-day streak".
- Right: a **pill action row**, the fintech "Send / Request / Transfer" pattern.
  - The first pill is filled: accent background, black text, "+ Log".
  - Next comes one outline pill per activity type (icon + label) that opens the command palette prefilled with `log <type> `, then "Command ⌘K".
  - Pills are 36px tall with 14px padding and a 1px border. On hover they fill with `surface-3`.
  - On mobile the row becomes a horizontal scroll strip.
- Optional on the far right: a solid white button "Open log" (the Claude "Build an agent" and Wix "Open Site" pattern).

### Row 1: Notice strip (Wix upgrade banner)

- A full-width 48px bar in `surface-2`.
- Left: an icon and one sentence ("Streak at risk: nothing logged today").
- Right: a text link with an arrow ("Log now ↗") and an × that dismisses it for the day.
- Show at most one strip at a time, and only when it is relevant.

### Row 2: Three summary cards (Claude Console top row), 4 + 4 + 4

1. **This month:** "12h 40m", with a small pill button "Log time" on the right and an accent text link below ("Set a monthly goal").
2. **Monthly goal:** "8h 21m of 40h · resets Jan 1", with a **ring** on the right. The ring is 44px with a 3px stroke: the track is `white/10` and the progress is accent. The percentage sits in the ring tooltip.
3. **Streak:** "6 days" with "best 14" muted. When it is zero, show "—" and "Log today to start one".

### Row 3: Activity cards + Overview

- **My activity (4 columns), fintech stacked cards:**
  - Three cards fan vertically (each one 14px higher and 4% smaller behind the front card). The front card has a subtle diagonal gradient (`#1c1c1f → #070708`), an accent radial glow in the top right and two faint concentric circles.
  - Content: type icon and name; "THIS MONTH" label; hero amount ("81 min"); delta pill vs last month; "3 sessions"; a card-number flourish (`•••• WORK`).
  - Clicking cycles the stack with a spring. Pagination dots sit underneath, with the active dot stretched into a 20px accent bar.
- **Overview (8 columns), fintech two-line chart:**
  - Header: "Overview" with a type select on the right ("All types ▾").
  - Hero: "487h · time logged in 2026".
  - The chart is 240px tall, months Jan to Dec. This year is a solid 2.25px accent line with a soft glow. Last year is a 1.5px dashed `white/45` line.
  - Grid: horizontal lines only at `white/5`; axis text is 11px muted.
  - Hover shows a **vertical dashed marker** and **two floating label chips**, one per line, as in the fintech reference ("This year 42h", "Last year 30h").
  - Future months are not drawn.

### Row 4: Performance + Goal meter

- **Overview performance (8 columns), Wix:**
  - A segmented Day / Week / Month / Year switch on the top right.
  - A 2×2 grid of tiles on desktop (Wix layout; four across is also fine), separated by 1px dividers rather than separate boxes.
  - Each tile shows a label (Total time / Sessions / Pages read / Active days), a hero number, a delta pill on the right ("↑ 12%" green or "↓ 6%" red), and a muted baseline below ("From 9h 40m last week").
- **Monthly goal meter (4 columns), fintech spending limit:**
  - "8h 21m" with "/ 40h" muted, and a date range below ("Dec 1 – Dec 31").
  - A **tick bar** of 48–64 vertical 3px ticks, 28px tall. Filled ticks are accent; the rest are `white/8`.
  - End labels: "Logged 8h 21m" on the left and "Goal 40h" on the right.
  - A pace line: "26 days left · about 1h 14m a day".

### Row 5: Total time + Right rail

- **Total time (8 columns), Wix revenue chart:**
  - A segmented switch: 30 days / 12 months / This year.
  - Hero "54h" with a delta pill and "vs previous 30 days".
  - The chart shows **many hairline bars** (2–3px wide, 1px gaps; for "This year" use daily bars, around 340 of them) in `white/35`.
  - Hovering one bar turns it accent and shows a **floating tooltip card** ("24 Sep 2026 · 3h 12m · ↑ 2.4%") with a thin vertical connector line.
- **Right rail (4 columns), stacked:**
  1. **Advisor** (Wix Shop Advisor): an icon in a soft accent circle, a bold one-line headline ("Reading hasn't moved this week"), one muted sentence, and a small outline button ("Log reading").
  2. **Quick log** (fintech quick transfer):
     - A horizontal carousel of 44px round type avatars with a "+" add circle first and a › arrow at the end. The selected avatar gets a 2px accent ring.
     - Below: a large amount input ("30 min") and an accent "Log" pill.

### Row 6: Entries table + Movement + Lists

- **Recent entries (8 columns), fintech transactions:**
  - Header: a search field and "See all →".
  - Columns: Activity (icon + name), Date, Amount (right-aligned, tabular), Note (truncated), Build (mono chip). Rows are 52px with 1px dividers; hovered rows get a `surface-3` fill.
  - Six rows. Empty state: "No entries yet. Log your first session."
- **Last 7 days (8 columns under the table), fintech money movement:**
  - Seven rounded bars. Today is solid accent with a glow and a pill tooltip above ("Dec 5 · 1h 40m"); the others are `white/12`.
  - Header totals: "This week 12h 56m" on the left and "Last week 10h 20m" on the right.
- **Activity types (4 columns), Wix Products list:**
  - Rows with an icon, a label and a right-aligned count in bold, plus "Manage →" in the header.
- **Recent activities (4 columns), Wix feed:**
  - A 32px avatar or icon, a bolded subject plus a verb ("**Coding** 1h 48m · auth refactor") and a muted relative time.
  - A thin vertical connector line between items.

### Row 7: Activity tiles (Claude Console "Models" row)

- Section title "Your activities" with "Compare →" as an underlined accent link on the right.
- A 4-up grid of tiles. The **top 55% is a flat pastel block** (one color per type) with a simple monochrome line-art icon centered. The bottom is a `surface-2` body with the type name, a "New" badge for custom types, and two or three tag chips ("Most logged", "Minutes", "Mornings").
- These tiles are the only big color on the page. Hovering lifts a tile 2px.

## Components to build or align

- `Card` (title, meta slot, padding, hover lift)
- `Stat` (count-up number plus optional delta)
- `DeltaPill` (up green, down red, flat gray, "new")
- `Segmented`
- `PillButton` (`solid-accent | solid-white | outline | ghost`)
- `Ring`
- `TickBar`
- `HairlineBars`
- `DualLineChart` (with dual hover chips)
- `CardStack`
- `AvatarCarousel`
- `DataTable`
- `Feed`
- `NoticeStrip`
- `PastelTile`
- `EmptyValue` (renders "—" plus a helper line)

Each component takes real data props, with no fake numbers inside.

## States and edge cases

- **No data at all:** every card shows its empty state. The notice strip offers "Log your first session", and charts show a flat baseline with "No activity yet".
- **One type only:** the card stack shows one card and hides the dots.
- **Long names and notes:** truncate with an ellipsis and give a `title` attribute.
- **Night Shift:** the accent switches to amber. Pastel tiles and delta pills stay unchanged.

## Responsive

- **≥1280px:** the layout above.
- **768–1279px:** a 6-column grid. The rail drops below the main column, and the pill row scrolls.
- **<768px:** a single column in this order: greeting, actions, notice, summary cards (horizontal snap carousel), stack, overview, goal, performance (2×2), total time, quick log, table (horizontal scroll), movement, lists, activity tiles. There must be no horizontal page overflow at 360px.

## Accessibility

- Text contrast is at least 4.5:1, so muted text on `surface-2` must stay ≥ `#8c8a85`.
- Every icon-only button has an `aria-label`.
- Charts have a visually hidden summary ("This year 487 hours, up 22% on last year").
- Keyboard: Tab order follows the visual order. The segmented control uses arrow keys. Focus rings are 2px accent with a 2px offset.

## Performance (must stay smooth on a Chromebook)

- Animate only `transform` and `opacity`.
- At most one backdrop blur on screen (the top bar).
- Memoize all derived data.
- Hairline charts with more than 300 bars render as one SVG path or a canvas, not 300 React nodes.

## Do not

- Use rainbow charts, gradients on text, emoji in the UI, drop shadows larger than 24px, or more than one accent color.
- Show XP, levels, badges or game language.
- Invent numbers: if there is no data, show "—".
- Copy brand assets (logos, the Claude asterisk, Wix wordmark, photos). Borrow the layout and feel only.

## Done when

- [ ] All 8 rows render from real entries, in both Day/Week/Month/Year views.
- [ ] The empty state is shown in every card with a fresh localStorage.
- [ ] Night Shift recolors the accent everywhere, and nothing stays cyan.
- [ ] 360px, 768px and 1440px screenshots have no overflow or clipped text.
- [ ] There are no console errors, and `tsc` and the build are clean.
- [ ] Side by side with the three references, someone can point to what came from each one, yet the page reads as a single product.
