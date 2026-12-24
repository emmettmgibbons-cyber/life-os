# Life OS

Your private sales dashboard: a framework for each situation, notecards to practice with, and room for notes.

React + Vite + TypeScript + Tailwind v4 in the browser, Supabase for sign-in and storage. There is no server code and no AI.

![Dashboard](docs/screenshots/dashboard.png)

_Screenshots use example content._

## Pages

- **The switch at the top** picks cold calls or closing meetings. Everything below it follows: frameworks, cards and notes. Anything marked Both shows on each.
- **Overview** opens with the one thing to do next, worked out from your calls and practice. Under it, type anything an owner says into "What did they say?" and get one question to ask back. Press `/` to jump to it. Below are a practice card, the framework you are following on a call, the kinds you can handle, and your latest notes.
- **Frameworks** holds one per situation. Each part has a goal, tips and a line with [blanks], followed by one full example. Click any text to change it; add, move or delete parts as you like.
- **Levels**: a framework can have a simple, medium, advanced and super advanced version. The top two add ways they might answer, and hide the words until you ask.
- **Streak**: a card, a call or a note counts as a day.
- **Cards** show what an owner says. Pick what kind of pushback it is, answer out loud in your own words, then say what you really did. How it could sound stays hidden until you have tried. A kind counts as handled only on lines you had never heard.
- **My Road** is what to learn this week, this month and until graduation. Write one line on Sunday, keep a week, swap one, score six skills, save tapes of yourself, and hand Claude one block of text to plan the next month. One button backs it all up to a file.
- **Calls** logs a call in a tap or two. What the owner said becomes a card. It keeps track of who to call back and where calls stop.
- **Notes** are full pages that save as you type, sorted into areas you name.
- **Add** (top right, on every page) logs a call, or writes down a note, a card or a framework. If saving fails, what you typed stays in the box.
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

If you connected Supabase through Vercel, both are already there under Vercel's names; the app reads those too. The publishable key is safe in the browser because row level security locks every table to its owner. The coach is off by default. It turns on when the server has `ANTHROPIC_API_KEY` and `COACH_EMAIL`, answers only that account, and costs money per message.

Never put the Supabase secret key (`sb_secret_…`) anywhere in this project.

## Database

`supabase/schema.sql` creates every table and locks each one to its owner. Run it once in Supabase (SQL Editor, New query, paste, Run). It is safe to run again.

If you used an earlier version, run `supabase/migrations/2026-12-23_playbook.sql` the same way. It copies your old sales funnel and its notes into the new pages. Then run `supabase/migrations/2026-12-23_two_pages.sql`, which adds the two pages, the fourth level, goals and examples. The app shows a "One step left" message until this is done.

`supabase/migrations/20261224_sales_log.sql` adds one table for practice and calls. Without it everything still works, saved on that device only. The practice lines that came with the kit are private, so they are loaded into that table and are not in this repository.

`supabase/migrations/20261225_road.sql` adds two tables for My Road: one for the plan, lines, scores and finds, one for voice tapes. Without it My Road works in that browser only, and says so. The plan itself is private. It is loaded into the account, or picked as a file on the My Road page, and is never in this repository.

Tables from earlier versions (`funnel_*`, `holdings`, `income`, `price_cache`, `coach_memory`, `ai_usage`, `ai_changes`) are no longer used by the app. They are left in place so nothing is lost, and what you entered yourself is included in the download.

This repository is public. Keep your own scripts and prices in the app, not in these files.
