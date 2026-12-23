-- Two pages (cold calls and closing meetings), four levels, and a goal and an example for every part.
-- Paste into Supabase > SQL Editor and press Run. Safe to run more than once. Nothing is deleted.

-- side: 'cold', 'closing', or empty for both
alter table public.frameworks add column if not exists side text check (side in ('cold', 'closing'));
alter table public.cards add column if not exists side text check (side in ('cold', 'closing'));
alter table public.notes add column if not exists side text check (side in ('cold', 'closing'));
-- who the example is about
alter table public.frameworks add column if not exists example text not null default '' check (char_length(example) <= 120);
alter table public.framework_parts add column if not exists goal text not null default '' check (char_length(goal) <= 300);
alter table public.framework_parts add column if not exists example text not null default '' check (char_length(example) <= 10000);
-- level: 1 simple, 2 medium, 3 advanced, 4 insanely advanced
alter table public.framework_parts drop constraint if exists framework_parts_level_check;
alter table public.framework_parts add constraint framework_parts_level_check check (level between 1 and 4);

notify pgrst, 'reload schema';
