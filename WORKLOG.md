# 2026-12-23: a dashboard, not a funnel

- The funnel is gone. There is one framework per situation, made of parts you can add, edit, move and delete.
- New: a stack of notecards to practice with, and a notes area with full pages sorted into areas.
- The old funnel and its notes are copied into the new pages by the migration. Old tables are not deleted.
- A daily streak with a flame that grows, worked out from an `activity` table (one row per thing worked on per day, using your local date).
- Three levels per framework, and replies to each way they might answer.
- No money pages, source viewer or AI chat.

---

# 2026-12-23: the app becomes sales notes

- The sales funnel is now the whole app: search first, objections first, one page per objection, plus frameworks.
- Removed: money dashboard, stock prices, source viewer, AI coach, and all server routes. Their database tables are untouched.
- A failed save now says so and keeps the typed text. Before, the message was cleared by the reload that followed it.

Everything below describes the earlier version.

---

# Worklog: sales funnel and sales coach

## Phase 1: plan

**Goal.** The Code page's "Skill tree" tab becomes a "Sales funnel": seven stages of a face-to-face sales conversation, each holding skill cards with lines to say, dated notes and a 0 to 5 level. The side assistant becomes a sales coach that reads the whole funnel on every request and proposes changes as diffs that I apply or cancel. Dashboard, Manage data, stocks and income are not touched.

**Shape of the work**

| Layer | What |
| --- | --- |
| Database | Four new tables (`funnel_stages`, `funnel_skills`, `funnel_lines`, `funnel_notes`), owner-only row level security like every other table. Migration file plus the same statements in `schema.sql`. |
| Shared logic | `src/lib/funnel.ts`: types, the seed (7 stages, 23 skills, example lines), slugs, averages, weakest skills, and the mapping of old skill tree nodes into stages. Pure and tested. |
| Browser data | `src/pages/code/useFunnel.ts`: loads the funnel, seeds it once, saves edits straight to Supabase, reports saved / saving, and says so plainly when the tables are missing. |
| Funnel UI | `Funnel.tsx` (stages, cards, connectors, zoom) and `SkillPanel.tsx` (slide-over with lines, notes, level, edit, move, delete). |
| Coach server | `api/_lib/skillOps.ts` rewritten around the funnel (9 tools). `api/ai.ts` only *proposes*; new `api/ai-apply.ts` saves a proposal after I press Apply; `api/ai-undo.ts` restores the snapshot. |
| Coach UI | `Assistant.tsx`: example prompts, diff preview with Apply / Cancel, tool log lines, slash commands, saved chat history, clickable skill slugs. |
| Coding look | Status bar, command palette (Ctrl/Cmd+K), keyboard shortcuts and a `?` hint list. |

**Existing tokens and components reused (no new colours, fonts, radii or shadows)**

- Colours: `bg`, `surface-1/2/3`, `line`, `line-2`, `text`, `text-2`, `muted`, `accent` (sparingly: level dots, weakest highlight, connectors), `pos` and `neg` (diff lines only).
- Type: Geist for UI, Geist Mono through the `.num` class for every number, id, slug, date and path.
- Sizes already in use on the Code page: 13px body, 12/12.5px secondary, 11/11.5px metadata; 48px tab header, 40px sub-header, 28px list rows.
- Radii: 14px skill cards and inputs, 10px controls, 12px inset blocks, 16px side cards, 20px panels.
- Classes: `.glass`, `.glass-bar`, `.panel`, `.label`, `.num`, `.skeleton`, `.thin-scroll`.
- Components: `Segmented`, `Button`, `Input`, `Select`, `Field`, `Skeleton`, `Quiet`, the `Menu` glass style for the palette and autocomplete, the code viewer's line-number gutter for "Lines to say", the skill tree node style for skill cards, the dot-grid canvas, the zoom control, the curved accent connector, the Credit balance card (unchanged), the chat input shell.
- Motion: the same `[0.22, 1, 0.36, 1]` ease and durations; reduced motion respected.

---

# FINAL SUMMARY

## What was built

**Sales funnel (Code page, second tab, renamed from "Skill tree")**

- Seven stage panels stacked top to bottom on the dot-grid canvas, each a little narrower than the one above, joined by a thin accent connector. Summary line at the top, zoom control bottom right.
- Each stage header reads like a file path (`funnel/03-discovery`), then the name, the one-line purpose and the stage average.
- 23 starter skills, each with a one-sentence description and 2 to 3 lines to say. Notes empty, level 0.
- Skill card: name, slug (`objections.price`), five level dots, count of lines and notes. The weakest started skills get a soft accent border.
- Clicking a card opens a slide-over: **Lines to say** (numbered gutter like the code viewer; add, edit, delete, reorder), **My notes** (dated, newest first; add, edit, delete), **How good I am** (click the dots, label per level, last updated date), and **Details** (name, description, stage, delete with a confirm step). "+ Add skill" at the end of every stage.
- The old skill tree was carried over: any node you had edited or added is now a skill in the matching stage. The old table is left untouched.

**Sales coach (side panel)**

- Credit balance card, budget limit and token tracking are unchanged. Same model, `claude-haiku-5-5`.
- Every request sends the full funnel (stages, skills, levels, lines, the 3 newest notes per skill) plus the last 24 chat turns.
- Tools: `add_skill`, `update_skill`, `move_skill`, `delete_skill`, `add_line`, `edit_line`, `remove_line`, `add_note`, `set_label`. Nothing else. No access to source code, holdings, income or keys.
- Every change is shown first as a diff (target path, `-` lines in red, `+` lines in green) with Apply and Cancel. After Apply the funnel updates at once, a log line appears (`→ add_note(objections.price)  ✓ applied`) and Undo is offered for the last change.
- Slash commands with autocomplete: `/log`, `/debrief`, `/roleplay`, `/drill`, `/weakest`, `/clear`. Clickable example prompts when the chat is empty.
- Chat is saved and survives a reload. `/clear` wipes it.
- Skill slugs in the coach's replies are clickable and open that card.
- When the budget is used up the input is replaced by a clear message and nothing is sent.

**Coding look**

- Status bar along the bottom: saved / saving, number of skills, average level, model, tokens used this session, `ctrl+k`, `?`.
- Command palette on Ctrl+K or Cmd+K: jump to a stage or skill, switch tab, run a coach command.
- Shortcuts: `/` focuses the coach, Esc closes panels, arrow keys move between cards, Enter opens one, `?` shows the list.

## Decisions I made on my own

1. **23 starter skills**, exactly the ones listed in the brief (the summary example said 24; the list adds up to 23).
2. **Slugs**: made from the name when a skill is created. Renaming a skill keeps its slug so ids stay stable. Moving it to another stage changes the first half (`objections.price` becomes `close.price`).
3. **Old skill tree mapping**: stage chosen by keywords in the node's name (then its parent's), otherwise Opening. Status maps to level: locked 0, in progress 1, done 4. The untouched starter nodes are not copied, because the new seeded skills already cover them. The `skill_nodes` table is not deleted.
4. **Weakest** means up to 3 skills with the lowest level among those at level 1 to 4 (started, not yet natural).
5. **Opened card is a slide-over** on the right of the funnel, full width on a phone.
6. **Chat history is saved in this browser** (local storage), not in the database: no extra table, and it is not sales data. It will not follow you to another device. Last 80 messages kept.
7. **No streaming.** The server routes return one JSON answer, and proposals need the complete answer anyway. A typing indicator shows while the coach thinks.
8. **Propose, then apply.** The coach's request saves nothing. Apply sends the proposal to a second route that validates it again against the current data and saves all of it or none of it.
9. **Role-play changes no data** by instruction in the coach's prompt (it is told to use no tools until you say "stop"). Even if it ignored that, a change would still only be a proposal you have to Apply.
10. **Level changes by the coach** are only proposed "if clearly warranted", per the brief, and appear in the same diff.
11. **Zoom** is 50% to 150% in 10% steps. The old drag-to-pan was dropped because the page now scrolls vertically.
12. **Limits** to keep requests small: 120 skills, 20 lines per skill, 200 notes per skill, line 240 characters, note 1000, message 2000.
13. **Phone**: the coach is a separate screen reached with a "Coach" button, as the assistant was before.
14. **README** updated and its Code page screenshot replaced.
15. The dev server's local API was verified against a stand-in backend. The test-only settings file was deleted afterwards and never committed.

## What you need to do (one step, about a minute)

The funnel needs four new tables in your Supabase database. I cannot reach your database from here. Until this is done the Sales funnel tab shows a "One step left" notice and the coach is switched off. Everything else keeps working.

1. Open your app, go to **Code**, stay on the **Source** tab, and open `supabase/migrations/2026-12-06_sales_funnel.sql`. Select all of it and copy.
   (Or open the same file on GitHub in the `life-os` repository.)
2. Go to **supabase.com**, sign in, and open your Life OS project.
3. In the left sidebar click **SQL Editor**, then **New query**.
4. Paste, then click **Run** (bottom right). It should say "Success. No rows returned". It is safe to run twice.
5. Go back to your app and reload the page. Open **Code**, then **Sales funnel**. The seven stages fill in on first load.

No new keys are needed. `ANTHROPIC_API_KEY` stays where it already is, in Vercel under Settings, Environment Variables.

## What did not work, or was not checked

- **The live database migration was not applied** (see the step above). It was tested only against a local stand-in.
- **The real model was not exercised.** There is no Anthropic key in my workspace, so the coach was tested end to end with a scripted stand-in for the model: 47 browser checks for the funnel and coach, 10 more for budget stop, missing tables, phone width and the other pages, plus 54 unit tests. How well Haiku actually coaches, role-plays and picks the right skills for `/log` is for you to judge on first use. If its judgement is weak, the prompt is in `api/ai.ts`.
- **Streaming** is not implemented (decision 7).
- **Chat history does not sync between devices** (decision 6).
