# Life OS

A calm, private dashboard for one person: what your stocks are worth, what you have earned, and a map of the skills you are building.

React + Vite + TypeScript + Tailwind v4 in the browser, Supabase for sign-in and storage, and a few small server routes (Vercel functions in `api/`) for stock prices and the in-app assistant. API keys live only on the server.

![Dashboard](docs/screenshots/dashboard.png)

_Screenshots use example numbers._

## Pages

- **Dashboard** shows, and only shows: one hero card with portfolio value, the change over the chosen range (1D, 1W, 1M, 1Y, All), a chart that follows the pointer, and a quiet market-status line; a row of small stats; your holdings with 30-day sparklines (click one to chart just that stock); and money made this month against last month with six months of bars. There is nothing to type into on this page.
- **Manage data** (the `···` menu in the top corner) is where holdings and income are added, edited and deleted, and where the AI budget, your name and sign-out live. It also shows whether the server keys are set.
- **Code** has a read-only viewer of this app's real source, a sales funnel of in-person selling skills (seven stages, each skill with lines to say, dated notes and a 0 to 5 level), and a sales coach on the right that knows the funnel and proposes changes you apply or cancel.

| Code page | Source viewer |
| --- | --- |
| ![Sales funnel and coach](docs/screenshots/code.png) | ![Source viewer](docs/screenshots/source.png) |

## The sales coach

The coach uses Claude Haiku 5.5 (`claude-haiku-5-5`), the lowest-cost current Claude model: $0.10 per million input tokens and $0.50 per million output tokens ([pricing](https://platform.claude.com/docs/en/about-claude/pricing), checked December 2026). The model and prices are in `api/_lib/pricing.ts`.

Every request sends it the whole funnel (stages, skills, levels, lines, the three newest notes per skill) and the recent chat. What it can change is fixed in `api/_lib/skillOps.ts`: add, update, move and delete skills, add, edit and remove lines, add notes, remember or forget facts about you, and rename four display labels. It has no tool for source code, keys, holdings or income, and the server never sends it any of those.

Nothing is saved when the coach answers. `api/ai.ts` only returns a proposal, shown in the chat as a small diff with Apply and Cancel. Apply sends it to `api/ai-apply.ts`, which checks it again and saves it; the last applied change can be undone (`api/ai-undo.ts`). Every request's real token counts are stored and priced, and requests stop once total spend reaches the budget (default $100, set under Manage data).

**Memory.** The coach keeps a short list of facts about you (what you sell, prices, area, goals, how you like to be coached), stored in the `coach_memory` table and sent with every request. It proposes `remember` and `forget` changes like any other change, so nothing is saved without Apply. You can see, add, edit and delete facts yourself under **Memory** in the coach panel. `/clear` wipes the chat but not the memory.

Commands: `/log` a real conversation, `/debrief`, `/roleplay` (say "stop" to end and get a score), `/drill`, `/weakest`, `/clear`. Keys on the Code page: Ctrl or Cmd+K opens the command palette, `/` focuses the coach, arrow keys move between skill cards, Enter opens one, Esc closes, `?` lists these.

## Stock prices

Prices come from [Twelve Data](https://twelvedata.com/pricing)'s free plan (8 lookups a minute, 800 a day), called only from the server and cached in the `price_cache` table. Quotes refresh every few minutes while the market is open, daily history twice a day. History always reaches back at least a year, so even a stock bought yesterday has a line: the days before you bought it are drawn dimmer, with a marker where you bought. If the service is down or out of lookups, the dashboard keeps showing the last known values with a quiet "delayed" note. The math lives in `src/lib/portfolio.ts` and is tested against hand-worked numbers.

## Running it locally

1. Copy `.env.example` to `.env.local` and fill in the values (see below).
2. Run:

```bash
npm install
```

```bash
npm run dev
```

The dev server serves the `api/` routes too. `npm test` runs the tests; `npm run build` type-checks and builds.

## Settings and keys

| Name | Where it is used | Where to get it |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | browser and server | Supabase: Project Settings, Data API, Project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | browser and server | Supabase: Project Settings, API Keys, publishable key (`sb_publishable_…`) |
| `TWELVE_DATA_API_KEY` | server only | twelvedata.com: sign up, then Dashboard, API Keys |
| `ANTHROPIC_API_KEY` | server only | platform.claude.com: Settings, API Keys |
| `OWNER_EMAIL` | server only | your sign-in email; only that account can use the server routes |

If you connected Supabase through Vercel, the two Supabase rows are already there under Vercel's names (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`); the app reads those too. The publishable key is safe in the browser because every table is locked by row level security to its owner. Never put the Supabase secret key (`sb_secret_…`) anywhere in this project.

## Landing page and waitlist

Visitors who are not signed in see a landing page (`src/pages/Landing.tsx`) with a waitlist form. You sign in at `#/signin` (the "Sign in" link at the top). Run `supabase/migrations/2026-12-08_waitlist_analytics.sql` once in the SQL Editor to create the `waitlist` and `analytics_events` tables. Visitors can only add rows to them, never read them.

Analytics are first-party: no outside script and no cookies. Each visitor gets an anonymous id in their browser, and the page records `landing_view`, `cta_click` and `waitlist_join`, plus where the visitor came from (utm tags and referrer). Browsers that send Do Not Track or Global Privacy Control are not tracked. The names `signup`, `checkout_started` and `paid` are reserved for when accounts and payments exist; send them with `track()` from `src/lib/track.ts` so the funnel joins up. To see the funnel, run `supabase/queries/funnel.sql` in the SQL Editor.

## Database

`supabase/schema.sql` creates every table, turns on row level security so only the signed-in owner can read or write their own rows, and blocks anonymous access. Run it once in Supabase (SQL Editor, New query, paste, Run). It is safe to run again. If you set the app up before the sales funnel existed, run `supabase/migrations/2026-12-06_sales_funnel.sql` the same way to add its four tables. For coach memory, run `supabase/migrations/2026-12-06_coach_memory.sql` the same way. For the Dashboard savings goal, run `supabase/migrations/2026-12-07_savings_goal.sql` the same way.

On first sign-in the app creates your settings, the starter "In-Person Sales" skill branch, and copies anything the earlier browser-only version left in that browser into your account.
