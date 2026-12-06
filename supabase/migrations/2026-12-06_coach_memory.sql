-- Coach memory: short facts the sales coach remembers about the owner.
-- Paste this whole file into Supabase > SQL Editor and press Run.
-- Safe to run more than once. It only adds one table.

create table if not exists public.coach_memory (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  text text not null check (char_length(text) between 1 and 300),
  created_at timestamptz not null default now()
);

create index if not exists coach_memory_user_idx on public.coach_memory (user_id, created_at);

-- Only the signed-in owner can read or write their own memory, like every other table.
alter table public.coach_memory enable row level security;
alter table public.coach_memory force row level security;
drop policy if exists owner_only on public.coach_memory;
create policy owner_only on public.coach_memory for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.coach_memory from anon;
grant select, insert, update, delete on public.coach_memory to authenticated;

notify pgrst, 'reload schema';
