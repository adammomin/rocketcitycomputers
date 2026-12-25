begin;
alter table rcc.photos add column if not exists source text not null default 'stock' check (source in ('stock','actual'));
alter table rcc.photos drop constraint if exists photo_slot_range;
alter table rcc.photos add constraint photo_slot_range check (position between 0 and 9);
create unique index if not exists photo_slot on rcc.photos(product,position);
alter table rcc.products add column if not exists cosmetic text check (cosmetic in ('A','B','C'));
-- The same representative file may appear on multiple SKUs.
alter table rcc.photos drop constraint if exists photos_object_key_key;
create unique index if not exists product_photo_key on rcc.photos(product,object_key);
commit;
