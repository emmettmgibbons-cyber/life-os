# Life OS

A private app with three pages.

- **Cards**: what an owner says. Answer out loud, flip it, next.
- **Calls**: tap what happened. One tap is one call, with Undo for a few seconds.
- **Books**: the books you read, and notes for each. Tap a note or a name to change it.

React + Vite + TypeScript + Tailwind v4 in the browser, Supabase for sign-in and storage. There is no server code and no AI.

Calls are saved on the device first and in the account after, so none are lost to a bad connection. Scripts, notes, the road, streaks and everything else earlier versions saved is still in the account, untouched.

## Running it locally

Copy `.env.example` to `.env.local`, fill in the two Supabase values, then:

```bash
npm install
```

```bash
npm run dev
```

`npm test` runs the tests; `npm run build` type-checks and builds.
