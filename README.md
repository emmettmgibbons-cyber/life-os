# Life OS

A calm money dashboard for solo founders: what you made this month, what you have made all time, your stocks, and your savings goal, plus a one-tap image to post your numbers in public. No AI assistant, just your numbers. Sold as a monthly subscription with a free trial.

React + Vite + TypeScript + Tailwind v4 in the browser, Supabase for sign-in and storage, and a few small server routes (Vercel functions in `api/`) for stock prices. API keys live only on the server.

![Dashboard](docs/screenshots/dashboard.png)

_Screenshots use example numbers._

## Pages

- **Dashboard** shows, and only shows: one hero card with portfolio value, the change over the chosen range (1D, 1W, 1M, 1Y, All), a chart that follows the pointer, and a quiet market-status line; a row of small stats; your holdings with 30-day sparklines (click one to chart just that stock); and money made this month against last month with six months of bars. There is nothing to type into on this page.
- **Share** turns this month, all time or your savings goal into a 1200x675 image for X, Threads or a story. Copy it or download a PNG. The image is drawn in the browser (`src/lib/shareCard.ts`); nothing is uploaded.
- **Manage** is where holdings and income are added, edited and deleted, and where your savings goal and name live. It also shows whether the server keys are set.

![Share card](docs/screenshots/share.png)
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
| `OWNER_EMAIL` | server only | your sign-in email; that account never needs a subscription |
| `SUPABASE_SECRET_KEY` | server only | Supabase: Project Settings, API Keys, secret key (`sb_secret_…`); billing, shared price cache, price lookup counts |
| `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, `STRIPE_WEBHOOK_SECRET` | server only | Stripe; see [docs/SUBSCRIPTIONS.md](docs/SUBSCRIPTIONS.md) |

If you connected Supabase through Vercel, the two Supabase rows are already there under Vercel's names (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`); the app reads those too. The publishable key is safe in the browser because every table is locked by row level security to its owner. The Supabase secret key (`sb_secret_…`) goes only in the server setting `SUPABASE_SECRET_KEY`, never in a `VITE_` or `NEXT_PUBLIC_` name and never in the code.

## Landing page and waitlist

Visitors who are not signed in see a landing page (`src/pages/Landing.tsx`) with a waitlist form. You sign in at `#/signin` (the "Sign in" link at the top). Run `supabase/migrations/2026-12-08_waitlist_analytics.sql` once in the SQL Editor to create the `waitlist` and `analytics_events` tables. Visitors can only add rows to them, never read them.

Analytics are first-party: no outside script and no cookies. Each visitor gets an anonymous id in their browser, and the page records `landing_view`, `cta_click` and `waitlist_join`, plus where the visitor came from (utm tags and referrer). Browsers that send Do Not Track or Global Privacy Control are not tracked. The names `signup`, `checkout_started` and `paid` are reserved for when accounts and payments exist; send them with `track()` from `src/lib/track.ts` so the funnel joins up. To see the funnel, run `supabase/queries/funnel.sql` in the SQL Editor.

## Database

`supabase/schema.sql` creates every table, turns on row level security so only the signed-in owner can read or write their own rows, and blocks anonymous access. Run it once in Supabase (SQL Editor, New query, paste, Run). It is safe to run again. The old sales-funnel and coach tables are no longer used by the app; they are left in place so no data is lost. For the Dashboard savings goal, run `supabase/migrations/2026-12-07_savings_goal.sql` the same way. For subscriptions, run `supabase/migrations/2026-12-09_subscriptions.sql` the same way, then follow [docs/SUBSCRIPTIONS.md](docs/SUBSCRIPTIONS.md).

On first sign-in the app creates your settings and copies anything the earlier browser-only version left in that browser into your account.
