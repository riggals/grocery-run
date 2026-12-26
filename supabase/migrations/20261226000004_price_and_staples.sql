-- GroceryRun: Optional item prices and household staples flag (idempotent)

-- 1. Price and staple columns on public.list_items
alter table public.list_items
  add column if not exists price numeric(10,2),
  add column if not exists is_staple boolean not null default false;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'list_items_price_range'
      and conrelid = 'public.list_items'::regclass
  ) then
    alter table public.list_items
      add constraint list_items_price_range
      check (price is null or (price >= 0 and price <= 9999.99));
  end if;
end $$;

-- 2. Optional remembered price per store on public.item_store_aisles
alter table public.item_store_aisles
  add column if not exists price numeric(10,2);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'item_store_aisles_price_range'
      and conrelid = 'public.item_store_aisles'::regclass
  ) then
    alter table public.item_store_aisles
      add constraint item_store_aisles_price_range
      check (price is null or (price >= 0 and price <= 9999.99));
  end if;
end $$;
