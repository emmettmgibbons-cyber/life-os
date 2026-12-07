-- Savings goal on the Dashboard: one optional dollar amount in your settings.
-- Paste this whole file into Supabase > SQL Editor and press Run.
-- Safe to run more than once. It adds one column and changes nothing else.

alter table public.settings add column if not exists savings_goal numeric(14, 2) check (savings_goal > 0);

notify pgrst, 'reload schema';
