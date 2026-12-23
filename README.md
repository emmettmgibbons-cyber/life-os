# Life OS

Your private sales dashboard: a framework for each situation, notecards to practice with, and room for notes.

React + Vite + TypeScript + Tailwind v4 in the browser, Supabase for sign-in and storage. There is no server code and no AI.

![Dashboard](docs/screenshots/dashboard.png)

_Screenshots use example content._

## Pages

- **The switch at the top** picks cold calls or closing meetings. Everything below it follows: frameworks, cards and notes. Anything marked Both shows on each.
- **Overview** has your stack of notecards, the framework you are following on a call (one part at a time), how many cards you know, and your latest notes. The search box looks through everything. Press `/` to jump to it.
- **Frameworks** holds one per situation. Each part has a goal, tips and a line with [blanks], followed by one full example. Click any text to change it; add, move or delete parts as you like.
- **Levels**: a framework can have a simple, medium, advanced and insanely advanced version. The top two add what to say to each way they might answer.
- **Streak**: write a note or improve a framework each day and the flame grows, with a new look at 3, 7, 14, 30, 60 and 100 days. Every 7 days in a row earns a freeze (2 at most) that covers a missed day.
- **Cards** have what they say on the front and what you say on the back. Answer out loud, turn it over, and press Got it or Again. Cards you miss come back sooner. Two right in a row counts as known.
- **Notes** are full pages that save as you type, sorted into areas you name.
- **Add** (top right, on every page) writes down a note, a card or a framework. If saving fails, what you typed stays in the box.
- The `···` menu downloads everything in your account as one file, and signs you out.

![A framework](docs/screenshots/framework.png)

## Running it locally

Copy `.env.example` to `.env.local`, fill in the two Supabase values, then:

```bash
npm install
```

```bash
npm run dev
```

`npm test` runs the tests; `npm run build` type-checks and builds.

## Settings

| Name | Where to get it |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase: Project Settings, Data API, Project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase: Project Settings, API Keys, publishable key (`sb_publishable_…`) |

If you connected Supabase through Vercel, both are already there under Vercel's names; the app reads those too. The publishable key is safe in the browser because row level security locks every table to its owner. Never put the Supabase secret key (`sb_secret_…`) anywhere in this project.

## Database

`supabase/schema.sql` creates every table and locks each one to its owner. Run it once in Supabase (SQL Editor, New query, paste, Run). It is safe to run again.

If you used an earlier version, run `supabase/migrations/2026-12-23_playbook.sql` the same way. It copies your old sales funnel and its notes into the new pages. Then run `supabase/migrations/2026-12-23_two_pages.sql`, which adds the two pages, the fourth level, goals and examples. The app shows a "One step left" message until this is done.

Tables from earlier versions (`funnel_*`, `holdings`, `income`, `price_cache`, `coach_memory`, `ai_usage`, `ai_changes`) are no longer used by the app. They are left in place so nothing is lost, and what you entered yourself is included in the download.

This repository is public. Keep your own scripts and prices in the app, not in these files.
