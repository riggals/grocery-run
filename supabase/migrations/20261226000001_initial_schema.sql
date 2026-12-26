-- GroceryRun initial schema (idempotent)
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Tables
create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 80),
  invite_code text not null unique check (invite_code ~ '^[A-Z0-9]{6}$'),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 1 and 60),
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  icon text not null default '🛒',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, household_id)
);

create table if not exists public.grocery_lists (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  default_store_id uuid references public.stores(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (id, household_id)
);

create table if not exists public.store_aisles (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  position integer not null default 0 check (position >= 0),
  color text not null default '#15614B',
  category_keys text[] not null default '{}',
  unique (id, store_id, household_id),
  foreign key (store_id, household_id) references public.stores(id, household_id) on delete cascade
);

create table if not exists public.list_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null,
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  quantity text not null default '' check (char_length(quantity) <= 40),
  note text not null default '' check (char_length(note) <= 240),
  category_key text not null default 'other',
  barcode text,
  checked boolean not null default false,
  checked_at timestamptz,
  added_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (list_id, household_id) references public.grocery_lists(id, household_id) on delete cascade
);

create table if not exists public.item_store_aisles (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  store_id uuid not null,
  item_key text not null check (char_length(trim(item_key)) between 1 and 120),
  aisle_id uuid not null,
  updated_at timestamptz not null default now(),
  unique (household_id, store_id, item_key),
  foreign key (store_id, household_id) references public.stores(id, household_id) on delete cascade,
  foreign key (aisle_id, store_id, household_id) references public.store_aisles(id, store_id, household_id) on delete cascade
);

create table if not exists public.custom_barcodes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  barcode text not null check (char_length(trim(barcode)) between 4 and 32),
  product_name text not null check (char_length(trim(product_name)) between 1 and 120),
  brand text not null default '' check (char_length(brand) <= 80),
  default_quantity text not null default '' check (char_length(default_quantity) <= 40),
  category_key text not null default 'other',
  created_at timestamptz not null default now(),
  unique (household_id, barcode)
);

-- Foreign key and hot-path indexes
create index if not exists idx_households_created_by on public.households (created_by);
create index if not exists idx_household_members_user_id on public.household_members (user_id);
create index if not exists idx_stores_household_id on public.stores (household_id);
create index if not exists idx_grocery_lists_household_id on public.grocery_lists (household_id);
create index if not exists idx_grocery_lists_default_store_id on public.grocery_lists (default_store_id);
create index if not exists idx_store_aisles_store_pos on public.store_aisles (store_id, position);
create index if not exists idx_store_aisles_household_id on public.store_aisles (household_id);
create index if not exists idx_list_items_list_checked on public.list_items (list_id, checked, created_at);
create index if not exists idx_list_items_household_id on public.list_items (household_id);
create index if not exists idx_list_items_added_by on public.list_items (added_by);
create index if not exists idx_item_store_aisles_store_id on public.item_store_aisles (store_id, household_id);
create index if not exists idx_item_store_aisles_aisle_id on public.item_store_aisles (aisle_id, store_id, household_id);
create index if not exists idx_custom_barcodes_household_id on public.custom_barcodes (household_id);

-- Security-definer helper in non-exposed private schema
create or replace function private.is_household_member(hid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and exists (
      select 1
      from public.household_members hm
      where hm.household_id = hid
        and hm.user_id = (select auth.uid())
    );
$$;

revoke all on function private.is_household_member(uuid) from public, anon;
grant execute on function private.is_household_member(uuid) to authenticated;

create or replace function private.generate_invite_code()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  raw uuid;
  hex text;
  code text;
  i int;
  idx int;
  attempts int := 0;
begin
  loop
    attempts := attempts + 1;
    if attempts > 30 then
      raise exception 'Could not generate unique invite code';
    end if;
    raw := gen_random_uuid();
    hex := replace(raw::text, '-', '');
    code := '';
    for i in 0..5 loop
      idx := (('x' || substr(hex, i * 2 + 1, 2))::bit(8)::int % length(alphabet)) + 1;
      code := code || substr(alphabet, idx, 1);
    end loop;
    exit when not exists (select 1 from public.households h where h.invite_code = code);
  end loop;
  return code;
end;
$$;

revoke all on function private.generate_invite_code() from public, anon, authenticated;

-- Explicit table grants (authenticated only; RLS still enforces household isolation)
revoke all on table
  public.households,
  public.household_members,
  public.stores,
  public.grocery_lists,
  public.store_aisles,
  public.list_items,
  public.item_store_aisles,
  public.custom_barcodes
from anon, authenticated;

grant select, insert, update, delete on table
  public.households,
  public.household_members,
  public.stores,
  public.grocery_lists,
  public.store_aisles,
  public.list_items,
  public.item_store_aisles,
  public.custom_barcodes
to authenticated;

-- Enable RLS on all tables
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.stores enable row level security;
alter table public.grocery_lists enable row level security;
alter table public.store_aisles enable row level security;
alter table public.list_items enable row level security;
alter table public.item_store_aisles enable row level security;
alter table public.custom_barcodes enable row level security;

-- Drop existing policies so migration stays idempotent
do $$
declare
  p record;
begin
  for p in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'households', 'household_members', 'stores', 'grocery_lists',
        'store_aisles', 'list_items', 'item_store_aisles', 'custom_barcodes'
      )
  loop
    execute format('drop policy if exists %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;

-- households policies
create policy households_select on public.households
  for select to authenticated
  using ((select private.is_household_member(id)));

create policy households_insert on public.households
  for insert to authenticated
  with check (created_by = (select auth.uid()));

create policy households_update on public.households
  for update to authenticated
  using ((select private.is_household_member(id)))
  with check ((select private.is_household_member(id)));

create policy households_delete on public.households
  for delete to authenticated
  using (created_by = (select auth.uid()));

-- household_members policies
create policy household_members_select on public.household_members
  for select to authenticated
  using ((select private.is_household_member(household_id)));

create policy household_members_insert on public.household_members
  for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.is_household_member(household_id)));

create policy household_members_update on public.household_members
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (select private.is_household_member(household_id)));

create policy household_members_delete on public.household_members
  for delete to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.household_members hm
      where hm.household_id = household_members.household_id
        and hm.user_id = (select auth.uid())
        and hm.role = 'owner'
    )
  );

-- stores policies
create policy stores_select on public.stores
  for select to authenticated
  using ((select private.is_household_member(household_id)));

create policy stores_insert on public.stores
  for insert to authenticated
  with check ((select private.is_household_member(household_id)));

create policy stores_update on public.stores
  for update to authenticated
  using ((select private.is_household_member(household_id)))
  with check ((select private.is_household_member(household_id)));

create policy stores_delete on public.stores
  for delete to authenticated
  using ((select private.is_household_member(household_id)));

-- grocery_lists policies
create policy grocery_lists_select on public.grocery_lists
  for select to authenticated
  using ((select private.is_household_member(household_id)));

create policy grocery_lists_insert on public.grocery_lists
  for insert to authenticated
  with check (
    (select private.is_household_member(household_id))
    and (
      default_store_id is null
      or exists (
        select 1 from public.stores s
        where s.id = default_store_id
          and s.household_id = grocery_lists.household_id
      )
    )
  );

create policy grocery_lists_update on public.grocery_lists
  for update to authenticated
  using ((select private.is_household_member(household_id)))
  with check (
    (select private.is_household_member(household_id))
    and (
      default_store_id is null
      or exists (
        select 1 from public.stores s
        where s.id = default_store_id
          and s.household_id = grocery_lists.household_id
      )
    )
  );

create policy grocery_lists_delete on public.grocery_lists
  for delete to authenticated
  using ((select private.is_household_member(household_id)));

-- store_aisles policies
create policy store_aisles_select on public.store_aisles
  for select to authenticated
  using ((select private.is_household_member(household_id)));

create policy store_aisles_insert on public.store_aisles
  for insert to authenticated
  with check ((select private.is_household_member(household_id)));

create policy store_aisles_update on public.store_aisles
  for update to authenticated
  using ((select private.is_household_member(household_id)))
  with check ((select private.is_household_member(household_id)));

create policy store_aisles_delete on public.store_aisles
  for delete to authenticated
  using ((select private.is_household_member(household_id)));

-- list_items policies
create policy list_items_select on public.list_items
  for select to authenticated
  using ((select private.is_household_member(household_id)));

create policy list_items_insert on public.list_items
  for insert to authenticated
  with check ((select private.is_household_member(household_id)));

create policy list_items_update on public.list_items
  for update to authenticated
  using ((select private.is_household_member(household_id)))
  with check ((select private.is_household_member(household_id)));

create policy list_items_delete on public.list_items
  for delete to authenticated
  using ((select private.is_household_member(household_id)));

-- item_store_aisles policies
create policy item_store_aisles_select on public.item_store_aisles
  for select to authenticated
  using ((select private.is_household_member(household_id)));

create policy item_store_aisles_insert on public.item_store_aisles
  for insert to authenticated
  with check ((select private.is_household_member(household_id)));

create policy item_store_aisles_update on public.item_store_aisles
  for update to authenticated
  using ((select private.is_household_member(household_id)))
  with check ((select private.is_household_member(household_id)));

create policy item_store_aisles_delete on public.item_store_aisles
  for delete to authenticated
  using ((select private.is_household_member(household_id)));

-- custom_barcodes policies
create policy custom_barcodes_select on public.custom_barcodes
  for select to authenticated
  using ((select private.is_household_member(household_id)));

create policy custom_barcodes_insert on public.custom_barcodes
  for insert to authenticated
  with check ((select private.is_household_member(household_id)));

create policy custom_barcodes_update on public.custom_barcodes
  for update to authenticated
  using ((select private.is_household_member(household_id)))
  with check ((select private.is_household_member(household_id)));

create policy custom_barcodes_delete on public.custom_barcodes
  for delete to authenticated
  using ((select private.is_household_member(household_id)));

-- RPC: create_household_with_defaults
create or replace function public.create_household_with_defaults(
  p_name text,
  p_display_name text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_name text := left(trim(coalesce(p_name, '')), 80);
  v_display text := left(trim(coalesce(p_display_name, '')), 60);
  v_household public.households%rowtype;
  v_aldi_id uuid;
  v_std_id uuid;
  v_costco_id uuid;
  v_target_id uuid;
  v_list_id uuid;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;
  if v_name = '' then
    v_name := 'Our Household';
  end if;
  if v_display = '' then
    v_display := 'Shopper';
  end if;

  insert into public.households (name, invite_code, created_by)
  values (v_name, private.generate_invite_code(), v_uid)
  returning * into v_household;

  insert into public.household_members (household_id, user_id, display_name, role)
  values (v_household.id, v_uid, v_display, 'owner');

  -- Store 1: Aldi (default walking path)
  insert into public.stores (household_id, name, icon, is_default)
  values (v_household.id, 'Aldi', 'A', true)
  returning id into v_aldi_id;

  insert into public.store_aisles (store_id, household_id, name, position, color, category_keys) values
    (v_aldi_id, v_household.id, 'Produce', 0, '#16A34A', array['produce']),
    (v_aldi_id, v_household.id, 'Bread & Bakery', 1, '#D97706', array['bakery']),
    (v_aldi_id, v_household.id, 'Pantry & Canned Goods', 2, '#B45309', array['pantry']),
    (v_aldi_id, v_household.id, 'Snacks & Cereal', 3, '#EA580C', array['snacks']),
    (v_aldi_id, v_household.id, 'Baking & Spices', 4, '#CA8A04', array['baking']),
    (v_aldi_id, v_household.id, 'Beverages', 5, '#0284C7', array['beverages']),
    (v_aldi_id, v_household.id, 'Meat & Deli', 6, '#DC2626', array['meat']),
    (v_aldi_id, v_household.id, 'Cheese & Refrigerated', 7, '#EAB308', array['cheese']),
    (v_aldi_id, v_household.id, 'Dairy & Eggs', 8, '#2563EB', array['dairy']),
    (v_aldi_id, v_household.id, 'Frozen Foods', 9, '#0891B2', array['frozen']),
    (v_aldi_id, v_household.id, 'Household & Personal Care', 10, '#7C3AED', array['household']),
    (v_aldi_id, v_household.id, 'Aldi Finds (Aisle of Shame)', 11, '#DB2777', array['aldi_finds']),
    (v_aldi_id, v_household.id, 'Checkout / Other', 12, '#64748B', array['other']);

  -- Store 2: Standard Grocery
  insert into public.stores (household_id, name, icon, is_default)
  values (v_household.id, 'Standard Grocery', 'G', false)
  returning id into v_std_id;

  insert into public.store_aisles (store_id, household_id, name, position, color, category_keys) values
    (v_std_id, v_household.id, 'Produce', 0, '#16A34A', array['produce']),
    (v_std_id, v_household.id, 'Deli & Bakery', 1, '#D97706', array['bakery']),
    (v_std_id, v_household.id, 'Meat & Seafood', 2, '#DC2626', array['meat']),
    (v_std_id, v_household.id, 'Pantry & Pasta', 3, '#B45309', array['pantry']),
    (v_std_id, v_household.id, 'Baking & Spices', 4, '#CA8A04', array['baking']),
    (v_std_id, v_household.id, 'Snacks & Cereal', 5, '#EA580C', array['snacks']),
    (v_std_id, v_household.id, 'Beverages', 6, '#0284C7', array['beverages']),
    (v_std_id, v_household.id, 'Dairy, Cheese & Eggs', 7, '#2563EB', array['dairy','cheese']),
    (v_std_id, v_household.id, 'Frozen Foods', 8, '#0891B2', array['frozen']),
    (v_std_id, v_household.id, 'Household & Personal Care', 9, '#7C3AED', array['household']),
    (v_std_id, v_household.id, 'Checkout / Other', 10, '#64748B', array['other','aldi_finds']);

  -- Store 3: Costco
  insert into public.stores (household_id, name, icon, is_default)
  values (v_household.id, 'Costco', 'C', false)
  returning id into v_costco_id;

  insert into public.store_aisles (store_id, household_id, name, position, color, category_keys) values
    (v_costco_id, v_household.id, 'Front Wall & Seasonal', 0, '#DB2777', array['aldi_finds']),
    (v_costco_id, v_household.id, 'Household & Paper Goods', 1, '#7C3AED', array['household']),
    (v_costco_id, v_household.id, 'Beverages & Snacks', 2, '#EA580C', array['beverages','snacks']),
    (v_costco_id, v_household.id, 'Pantry & Baking', 3, '#B45309', array['pantry','baking']),
    (v_costco_id, v_household.id, 'Bakery & Deli', 4, '#D97706', array['bakery']),
    (v_costco_id, v_household.id, 'Meat & Poultry', 5, '#DC2626', array['meat']),
    (v_costco_id, v_household.id, 'Cold Produce Room', 6, '#16A34A', array['produce']),
    (v_costco_id, v_household.id, 'Dairy, Cheese & Eggs', 7, '#2563EB', array['dairy','cheese']),
    (v_costco_id, v_household.id, 'Freezer Aisles', 8, '#0891B2', array['frozen']),
    (v_costco_id, v_household.id, 'Checkout / Other', 9, '#64748B', array['other']);

  -- Store 4: Target
  insert into public.stores (household_id, name, icon, is_default)
  values (v_household.id, 'Target', 'T', false)
  returning id into v_target_id;

  insert into public.store_aisles (store_id, household_id, name, position, color, category_keys) values
    (v_target_id, v_household.id, 'Bullseye / Seasonal', 0, '#DB2777', array['aldi_finds']),
    (v_target_id, v_household.id, 'Personal Care & Pharmacy', 1, '#7C3AED', array['household']),
    (v_target_id, v_household.id, 'Produce & Bakery', 2, '#16A34A', array['produce','bakery']),
    (v_target_id, v_household.id, 'Meat & Deli', 3, '#DC2626', array['meat']),
    (v_target_id, v_household.id, 'Dairy, Cheese & Eggs', 4, '#2563EB', array['dairy','cheese']),
    (v_target_id, v_household.id, 'Pantry & Baking', 5, '#B45309', array['pantry','baking']),
    (v_target_id, v_household.id, 'Snacks & Cereal', 6, '#EA580C', array['snacks']),
    (v_target_id, v_household.id, 'Beverages', 7, '#0284C7', array['beverages']),
    (v_target_id, v_household.id, 'Frozen Foods', 8, '#0891B2', array['frozen']),
    (v_target_id, v_household.id, 'Checkout / Other', 9, '#64748B', array['other']);

  insert into public.grocery_lists (household_id, name, default_store_id)
  values (v_household.id, 'Weekly Groceries', v_aldi_id)
  returning id into v_list_id;

  return jsonb_build_object(
    'household', to_jsonb(v_household),
    'default_store_id', v_aldi_id,
    'default_list_id', v_list_id
  );
end;
$$;

revoke all on function public.create_household_with_defaults(text, text) from public, anon;
grant execute on function public.create_household_with_defaults(text, text) to authenticated;

-- RPC: join_household_by_code
create or replace function public.join_household_by_code(
  p_code text,
  p_display_name text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_code text := upper(trim(coalesce(p_code, '')));
  v_display text := left(trim(coalesce(p_display_name, '')), 60);
  v_household public.households%rowtype;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;
  if v_code !~ '^[A-Z0-9]{6}$' then
    raise exception 'Invite code must be 6 letters or numbers';
  end if;
  if v_display = '' then
    v_display := 'Shopper';
  end if;

  select * into v_household
  from public.households h
  where h.invite_code = v_code;

  if v_household.id is null then
    raise exception 'No household found with invite code %', v_code;
  end if;

  insert into public.household_members (household_id, user_id, display_name, role)
  values (v_household.id, v_uid, v_display, 'member')
  on conflict (household_id, user_id) do update
    set display_name = excluded.display_name;

  return jsonb_build_object('household', to_jsonb(v_household));
end;
$$;

revoke all on function public.join_household_by_code(text, text) from public, anon;
grant execute on function public.join_household_by_code(text, text) to authenticated;

-- Enable Supabase Realtime on collaborative tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'list_items',
    'grocery_lists',
    'stores',
    'store_aisles',
    'item_store_aisles',
    'custom_barcodes'
  ]
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end $$;
