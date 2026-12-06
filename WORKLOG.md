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
