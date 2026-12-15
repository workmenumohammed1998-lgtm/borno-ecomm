-- Additive migration for whole-order packaging.
-- Existing orders remain unchanged. This file is intentionally not executed by the app.

alter table public.orders
  add column if not exists order_packaging jsonb;

-- Keep the existing stock-safe implementation intact and wrap it so the new
-- optional field is persisted after the order is created in the same transaction.
alter function public.create_order_and_decrement_stock_v2(jsonb)
  rename to create_order_and_decrement_stock_v2_legacy;

revoke all on function public.create_order_and_decrement_stock_v2_legacy(jsonb) from public;

create or replace function public.create_order_and_decrement_stock_v2(p_order jsonb)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_id text;
  v_order_packaging jsonb;
begin
  v_order_id := public.create_order_and_decrement_stock_v2_legacy(p_order);
  v_order_packaging := coalesce(p_order->'order_packaging', p_order->'orderPackaging');

  if jsonb_typeof(v_order_packaging) = 'object' then
    update public.orders
    set order_packaging = v_order_packaging,
        updated_at = now()
    where id = v_order_id;
  end if;

  return v_order_id;
end;
$$;

revoke all on function public.create_order_and_decrement_stock_v2(jsonb) from public;
grant execute on function public.create_order_and_decrement_stock_v2(jsonb) to anon, authenticated;

comment on column public.orders.order_packaging is
  'Optional whole-order packaging selection captured at checkout; legacy orders remain null.';
