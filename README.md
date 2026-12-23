# Life OS

Your private sales notes: what people say, what you say back, and the frameworks you follow.

React + Vite + TypeScript + Tailwind v4 in the browser, Supabase for sign-in and storage. There is no server code and no AI.

![Notes](docs/screenshots/notes.png)

_Screenshots use example notes._

## Pages

- **Notes** opens on a search box. It looks through every objection, line, note and framework, and every word you type has to match somewhere. Objections come first, then the other stages of a sale. Press `/` to jump to the search box.
- **One objection or topic** has its framework as numbered steps, lines to say, dated notes, and how well you know it (0 to 5). Click any text to edit it.
- **Frameworks** are ordered steps you write once and use on any objection. Editing one updates it everywhere.
- **Add** (top right, on every page) writes down a note, an objection or a framework. If saving fails, what you typed stays in the box.
- The `···` menu downloads everything in your account as one file, and signs you out.

![One objection](docs/screenshots/objection.png)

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

If you used the app before frameworks existed, run `supabase/migrations/2026-12-23_frameworks.sql` the same way. Until then everything except frameworks works.

The tables of the earlier money dashboard and AI coach (`holdings`, `income`, `price_cache`, `coach_memory`, `ai_usage`, `ai_changes`) are no longer used by the app. They are left in place so nothing is lost, and what you entered yourself is included in the download.
