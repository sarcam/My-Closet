-- Nuevo tipo de prenda: medias (calcetines).
alter table public.garments
  drop constraint garments_category_check,
  add constraint garments_category_check
    check (category in ('top', 'bottom', 'dress', 'outerwear', 'socks', 'shoes', 'accessory'));
