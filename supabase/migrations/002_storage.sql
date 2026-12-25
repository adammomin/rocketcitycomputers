begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('rcc-photos','rcc-photos',false,5000000,array['image/webp'])
on conflict(id) do update set public=false,file_size_limit=5000000,allowed_mime_types=array['image/webp'];
drop policy if exists rcc_admin_photos on storage.objects;
create policy rcc_admin_photos on storage.objects for select to authenticated using(bucket_id='rcc-photos' and rcc.is_admin());
-- Writes go through a privileged server after validation and metadata stripping.
commit;
