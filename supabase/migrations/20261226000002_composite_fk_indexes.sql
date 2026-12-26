-- Add covering indexes for composite foreign keys
create index if not exists idx_list_items_list_household on public.list_items (list_id, household_id);
create index if not exists idx_store_aisles_store_household on public.store_aisles (store_id, household_id);
