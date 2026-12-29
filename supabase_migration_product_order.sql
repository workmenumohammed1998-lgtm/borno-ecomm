-- Product ordering migration
-- Safe to run on an existing database. It preserves the current order stored
-- in site_settings.data.productOrder when available.

alter table public.products
  add column if not exists sort_order integer not null default 0;

with configured as (
  select coalesce(
    (select data->'productOrder' from public.site_settings where id = 'current' limit 1),
    '[]'::jsonb
  ) as ids
), ranked as (
  select
    p.id,
    coalesce(configured_position.position, 1000000 + row_number() over (order by p.created_at, p.id))::integer as next_order
  from public.products p
  cross join configured
  left join lateral (
    select (entry.ordinality - 1)::integer as position
    from jsonb_array_elements_text(configured.ids) with ordinality as entry(product_id, ordinality)
    where entry.product_id = p.id
    limit 1
  ) as configured_position on true
)
update public.products p
set sort_order = ranked.next_order,
    updated_at = now()
from ranked
where p.id = ranked.id;

create index if not exists idx_products_sort_order on public.products(sort_order, id);

create or replace function public.reorder_products(p_product_ids text[])
returns void
language sql
security invoker
set search_path = public
as $$
  update public.products as p
  set sort_order = ordered.position,
      updated_at = now()
  from (
    select product_id, row_number() over (order by position) - 1 as position
    from unnest(p_product_ids) with ordinality as input(product_id, position)
  ) as ordered
  where p.id = ordered.product_id;
$$;

grant execute on function public.reorder_products(text[]) to anon, authenticated;
