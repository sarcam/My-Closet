-- Análisis personal (colorimetría, tipo de cuerpo), auditoría del clóset y compras sugeridas.
alter table public.profiles add column if not exists insights jsonb not null default '{}'::jsonb;
