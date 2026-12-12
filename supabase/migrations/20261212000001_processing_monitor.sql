create table public.processing_monitor (
  owner_id uuid primary key default auth.uid() references auth.users on delete cascade,
  updated_at timestamptz not null default now(),
  snapshot jsonb not null
    check (jsonb_typeof(snapshot) = 'object' and pg_column_size(snapshot) <= 32768)
);

alter table public.processing_monitor enable row level security;
revoke all on public.processing_monitor from public, anon, authenticated;
grant select, insert, update on public.processing_monitor to authenticated;

create policy "Owner sees worker status" on public.processing_monitor
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Owner creates worker status" on public.processing_monitor
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Owner updates worker status" on public.processing_monitor
  for update to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create trigger processing_monitor_updated_at before update on public.processing_monitor
  for each row execute function public.set_updated_at();
