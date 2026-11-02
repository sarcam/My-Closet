-- Historial de uso (para estadísticas y ropa abandonada) y foto original de cada prenda.

alter table public.garments add column if not exists original_path text;

create table public.wear_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  garment_id uuid not null references public.garments on delete cascade,
  worn_on date not null default current_date,
  created_at timestamptz not null default now(),
  unique (garment_id, worn_on)
);

create index wear_log_user_idx on public.wear_log (user_id);

alter table public.wear_log enable row level security;

create policy "own wear log" on public.wear_log
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Lo que ya se marcó como usado antes de existir el historial.
insert into public.wear_log (user_id, garment_id, worn_on)
select user_id, id, last_worn_at::date from public.garments where last_worn_at is not null
on conflict do nothing;
