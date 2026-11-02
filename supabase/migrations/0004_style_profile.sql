-- Perfil de estilo para el estilista con IA (preferencias libres en JSON).
alter table public.profiles add column if not exists style jsonb not null default '{}'::jsonb;
