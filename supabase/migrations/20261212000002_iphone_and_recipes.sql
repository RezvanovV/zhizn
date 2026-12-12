create table public.iphone_sync (
  owner_id uuid primary key default auth.uid() references auth.users on delete cascade,
  key_hash text unique check (key_hash ~ '^[0-9a-f]{64}$'),
  last_sync_at timestamptz,
  events jsonb not null default '[]' check (jsonb_typeof(events) = 'array'),
  reminders jsonb not null default '[]' check (jsonb_typeof(reminders) = 'array'),
  check (pg_column_size(events) + pg_column_size(reminders) <= 300000)
);

alter table public.iphone_sync enable row level security;
revoke all on public.iphone_sync from public, anon, authenticated;
grant select, insert, update on public.iphone_sync to authenticated;
grant select, update on public.iphone_sync to service_role;

create policy "Owner manages iPhone sync" on public.iphone_sync
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create table public.recipe_jobs (
  card_id uuid primary key references public.cards on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  status text not null default 'pending' check (status in ('pending','processing','done','error','applied')),
  result jsonb check (result is null or (jsonb_typeof(result) = 'object' and pg_column_size(result) <= 32768)),
  error text,
  updated_at timestamptz not null default now()
);

alter table public.recipe_jobs enable row level security;
revoke all on public.recipe_jobs from public, anon, authenticated;
grant select, insert, update on public.recipe_jobs to authenticated;

create policy "Owner manages recipe jobs" on public.recipe_jobs
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check (
    (select auth.uid()) = owner_id
    and exists (select 1 from public.cards where id = card_id and user_id = (select auth.uid()))
  );

create trigger recipe_jobs_updated_at before update on public.recipe_jobs
  for each row execute function public.set_updated_at();
