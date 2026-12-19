-- Allow one clear level of subcategories while keeping existing categories top-level.
alter table public.categories
  add column if not exists parent_id text references public.categories(id) on delete set null;

create index if not exists idx_categories_parent on public.categories(parent_id);
