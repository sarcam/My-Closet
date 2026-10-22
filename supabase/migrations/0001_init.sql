-- Mi Clóset: esquema inicial.
-- Cada usuario solo puede ver y modificar sus propias filas y fotos (RLS).

create table public.garments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  image_path text not null,
  name text not null,
  category text not null check (category in ('top', 'bottom', 'dress', 'outerwear', 'shoes', 'accessory')),
  color text not null,
  styles text[] not null default '{}',
  seasons text[] not null default '{}',
  warmth smallint not null default 2 check (warmth between 1 and 3),
  favorite boolean not null default false,
  created_at timestamptz not null default now(),
  last_worn_at timestamptz
);

create table public.looks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  garment_ids uuid[] not null,
  event text not null,
  tryon_path text,
  note text,
  created_at timestamptz not null default now()
);

create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  photo_path text,
  updated_at timestamptz not null default now()
);

create index garments_user_idx on public.garments (user_id);
create index looks_user_idx on public.looks (user_id);

alter table public.garments enable row level security;
alter table public.looks enable row level security;
alter table public.profiles enable row level security;

create policy "own garments" on public.garments
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own looks" on public.looks
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own profile" on public.profiles
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Fotos: bucket privado, cada usuario en su carpeta <user_id>/...
insert into storage.buckets (id, name, public) values ('closet', 'closet', false)
  on conflict (id) do nothing;

create policy "own photos read" on storage.objects
  for select using (bucket_id = 'closet' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own photos insert" on storage.objects
  for insert with check (bucket_id = 'closet' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own photos update" on storage.objects
  for update using (bucket_id = 'closet' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own photos delete" on storage.objects
  for delete using (bucket_id = 'closet' and (storage.foldername(name))[1] = auth.uid()::text);
