-- GroceryRun: Item images, sub-location spot notes, and household-scoped Storage bucket (idempotent)

-- 1. Columns on public.list_items
alter table public.list_items
  add column if not exists image_url text,
  add column if not exists spot text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'list_items_image_url_len' and conrelid = 'public.list_items'::regclass
  ) then
    alter table public.list_items
      add constraint list_items_image_url_len
      check (image_url is null or char_length(image_url) <= 2048);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'list_items_spot_len' and conrelid = 'public.list_items'::regclass
  ) then
    alter table public.list_items
      add constraint list_items_spot_len
      check (spot is null or char_length(spot) <= 80);
  end if;
end $$;

-- 2. Column on public.custom_barcodes
alter table public.custom_barcodes
  add column if not exists image_url text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'custom_barcodes_image_url_len' and conrelid = 'public.custom_barcodes'::regclass
  ) then
    alter table public.custom_barcodes
      add constraint custom_barcodes_image_url_len
      check (image_url is null or char_length(image_url) <= 2048);
  end if;
end $$;

-- 3. Column on public.item_store_aisles (remembers both aisle and optional spot per store)
alter table public.item_store_aisles
  add column if not exists spot text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'item_store_aisles_spot_len' and conrelid = 'public.item_store_aisles'::regclass
  ) then
    alter table public.item_store_aisles
      add constraint item_store_aisles_spot_len
      check (spot is null or char_length(spot) <= 80);
  end if;
end $$;

-- 4. Public-read Storage bucket for compressed grocery item images
-- Writes/updates/deletes are strictly household-locked via {household_id}/{uuid}.jpg prefix.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'item-images',
  'item-images',
  true,
  1048576,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Security-invoker helper in private schema: validates UUID prefix safely before casting
create or replace function private.can_access_item_image(object_name text)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select case
    when (storage.foldername(object_name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then private.is_household_member(((storage.foldername(object_name))[1])::uuid)
    else false
  end;
$$;

revoke all on function private.can_access_item_image(text) from public, anon;
grant execute on function private.can_access_item_image(text) to authenticated;

-- RLS policies on storage.objects (no broad anon SELECT/listing policy)
drop policy if exists "item_images_select" on storage.objects;
create policy "item_images_select" on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'item-images'
    and (select private.can_access_item_image(name))
  );

drop policy if exists "item_images_insert" on storage.objects;
create policy "item_images_insert" on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'item-images'
    and (select private.can_access_item_image(name))
  );

drop policy if exists "item_images_update" on storage.objects;
create policy "item_images_update" on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'item-images'
    and (select private.can_access_item_image(name))
  )
  with check (
    bucket_id = 'item-images'
    and (select private.can_access_item_image(name))
  );

drop policy if exists "item_images_delete" on storage.objects;
create policy "item_images_delete" on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'item-images'
    and (select private.can_access_item_image(name))
  );
