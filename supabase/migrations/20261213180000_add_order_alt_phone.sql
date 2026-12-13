-- Safe, additive-only migration: adds optional alternate phone to orders and invoices
-- without altering existing rows or constraints.

alter table public.orders
  add column if not exists alt_phone text;

alter table public.invoices
  add column if not exists customer_alt_phone text;

create or replace function public.create_order_and_decrement_stock_v2(p_order jsonb)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_id text;
  v_item jsonb;
  v_product_id text;
  v_variant_id text;
  v_qty integer;
  v_current_stock integer;
  v_product_name text;
  v_existing_id text;
  v_has_variants boolean;
  v_variants jsonb;
  v_variant_obj jsonb;
  v_variant_stock integer;
  v_variant_title text;
  v_new_variants jsonb;
  v_idx integer;
  v_variant_found boolean;
  v_batch_id text;
  v_remaining_to_allocate integer;
  v_batch_available integer;
  v_take integer;
  v_batch_allocations jsonb;
begin
  if p_order is null or jsonb_typeof(p_order) <> 'object' then
    raise exception 'INVALID_ORDER_PAYLOAD' using errcode = '22023';
  end if;

  v_order_id := coalesce(nullif(p_order->>'id', ''), 'ORD-' || to_char(now(), 'YYYYMMDD') || '-' || substr(md5(random()::text), 1, 6));

  if jsonb_typeof(coalesce(p_order->'items', '[]'::jsonb)) <> 'array'
     or jsonb_array_length(coalesce(p_order->'items', '[]'::jsonb)) = 0 then
    raise exception 'ORDER_ITEMS_REQUIRED' using errcode = '22023';
  end if;

  begin
    insert into public.orders (
      id, customer, phone, alt_phone, email, governorate, city, address, delivery_notes, fulfillment_method, pickup_at,
      notes, items, total, items_count, display_currency, display_rate,
      display_total, shipping_status, shipping_threshold, shipping_fee, shipping_fee_included, payment_status,
      requested_payment_method, payment_method, payment_method_label,
      payment_details, payment_reference, payment_receipt_url, coupon_code,
      discount_amount, status, created_at, updated_at
    ) values (
      v_order_id,
      coalesce(p_order->>'customer', ''),
      coalesce(p_order->>'phone', ''),
      nullif(coalesce(p_order->>'alt_phone', p_order->>'altPhone', ''), ''),
      p_order->>'email',
      p_order->>'governorate',
      p_order->>'city',
      coalesce(p_order->>'address', ''),
      coalesce(p_order->>'delivery_notes', p_order->>'deliveryNotes'),
      coalesce(p_order->>'fulfillment_method', p_order->>'fulfillmentMethod', 'delivery'),
      (coalesce(p_order->>'pickup_at', p_order->>'pickupAt'))::timestamp,
      p_order->>'notes',
      coalesce(p_order->'items', '[]'::jsonb),
      coalesce((p_order->>'total')::numeric, 0),
      coalesce((coalesce(p_order->>'items_count', p_order->>'itemsCount'))::integer, 0),
      coalesce(p_order->>'display_currency', p_order->>'displayCurrency', 'ILS'),
      (coalesce(p_order->>'display_rate', p_order->>'displayRate', '1'))::numeric,
      (coalesce(p_order->>'display_total', p_order->>'displayTotal', p_order->>'total', '0'))::numeric,
      coalesce(p_order->>'shipping_status', p_order->>'shippingStatus', 'pending'),
      (coalesce(p_order->>'shipping_threshold', p_order->>'shippingThreshold', '0'))::numeric,
      (coalesce(p_order->>'shipping_fee', p_order->>'shippingFee', '0'))::numeric,
      coalesce((p_order->>'shipping_fee_included')::boolean, (p_order->>'shippingFeeIncluded')::boolean, true),
      coalesce(p_order->>'payment_status', p_order->>'paymentStatus', 'pending'),
      coalesce(p_order->>'requested_payment_method', p_order->>'requestedPaymentMethod'),
      coalesce(p_order->>'payment_method', p_order->>'paymentMethod', 'cash'),
      coalesce(p_order->>'payment_method_label', p_order->>'paymentMethodLabel'),
      coalesce(p_order->'payment_details', p_order->'paymentDetails', '{}'::jsonb),
      coalesce(p_order->>'payment_reference', p_order->>'paymentReference'),
      coalesce(p_order->>'payment_receipt_url', p_order->>'paymentReceiptUrl'),
      coalesce(p_order->>'coupon_code', p_order->>'couponCode'),
      coalesce((coalesce(p_order->>'discount_amount', p_order->>'discountAmount', '0'))::numeric, 0),
      coalesce(p_order->>'status', 'جديد'),
      coalesce((coalesce(p_order->>'created_at', p_order->>'createdAt'))::timestamptz, now()),
      now()
    );
  exception when unique_violation then
    select id into v_existing_id from public.orders where id = v_order_id limit 1;
    if v_existing_id is not null then
      return v_existing_id;
    end if;
    raise;
  end;

  -- معالجة خصم المخزون الذري لكل عنصر في الطلب مع قفل السطر FOR UPDATE
  for v_item in select * from jsonb_array_elements(p_order->'items') loop
    v_product_id := coalesce(nullif(v_item->>'productId', ''), v_item->>'product_id');
    v_variant_id := coalesce(nullif(v_item->>'variantId', ''), v_item->>'variant_id');
    v_qty := coalesce((v_item->>'quantity')::integer, 1);
    if v_qty <= 0 then v_qty := 1; end if;

    if v_product_id is null or v_product_id = '' then
      raise exception 'PRODUCT_ID_REQUIRED' using errcode = '22023';
    end if;

    select stock_quantity, name, has_variants, variants
      into v_current_stock, v_product_name, v_has_variants, v_variants
    from public.products
    where id = v_product_id
    for update;

    if not found then
      raise exception 'PRODUCT_NOT_FOUND_ON_ORDER: %', v_product_id using errcode = '22023';
    end if;

    if v_has_variants and (v_variants is null or jsonb_typeof(v_variants) <> 'array' or jsonb_array_length(v_variants) = 0) then
      raise exception 'VARIANT_DATA_INVALID: %', v_product_name using errcode = '22023';
    end if;

    -- خصم المتغير إن وجد
    if v_has_variants and v_variant_id is not null and v_variant_id <> '' and v_variants is not null then
      v_new_variants := '[]'::jsonb;
      v_variant_title := null;
      v_variant_found := false;

      for v_idx in 0 .. jsonb_array_length(v_variants) - 1 loop
        v_variant_obj := v_variants->v_idx;
        if (v_variant_obj->>'id') = v_variant_id then
          v_variant_found := true;
          v_variant_stock := coalesce((v_variant_obj->>'stockQuantity')::integer, 0) - v_qty;
          if v_variant_stock < 0 then
            raise exception 'INSUFFICIENT_VARIANT_STOCK: %', coalesce(v_variant_obj->>'title', v_variant_id) using errcode = '22003';
          end if;
          v_variant_title := v_variant_obj->>'title';
          v_variant_obj := jsonb_set(v_variant_obj, '{stockQuantity}', to_jsonb(v_variant_stock));
          v_variant_obj := jsonb_set(v_variant_obj, '{isAvailable}', to_jsonb(v_variant_stock > 0));
        end if;
        v_new_variants := v_new_variants || jsonb_build_array(v_variant_obj);
      end loop;

      if not v_variant_found then
        raise exception 'VARIANT_NOT_FOUND: %', v_variant_id using errcode = '22023';
      end if;

      v_current_stock := v_current_stock - v_qty;
      if v_current_stock < 0 then
        raise exception 'PRODUCT_STOCK_MISMATCH: %', v_product_id using errcode = '22003';
      end if;

      update public.products
      set stock_quantity = v_current_stock,
          is_available = (v_current_stock > 0),
          variants = v_new_variants,
          updated_at = now()
      where id = v_product_id;
    else
      if v_has_variants and (v_variant_id is null or v_variant_id = '') then
        raise exception 'VARIANT_REQUIRED: %', v_product_id using errcode = '22023';
      end if;
      if not v_has_variants and v_variant_id is not null and v_variant_id <> '' then
        raise exception 'PRODUCT_HAS_NO_VARIANTS: %', v_product_id using errcode = '22023';
      end if;
      if v_current_stock < v_qty then
        raise exception 'INSUFFICIENT_PRODUCT_STOCK: %', v_product_name using errcode = '22003';
      end if;
      v_current_stock := v_current_stock - v_qty;

      update public.products
      set stock_quantity = v_current_stock,
          is_available = (v_current_stock > 0),
          updated_at = now()
      where id = v_product_id;
    end if;

    v_remaining_to_allocate := v_qty;
    v_batch_allocations := '[]'::jsonb;
    for v_batch_id in
      select id
      from public.inventory_batches
      where product_id = v_product_id
        and coalesce(variant_id, '') = coalesce(v_variant_id, '')
        and quantity_remaining > 0
      order by received_at asc, created_at asc
      for update
    loop
      exit when v_remaining_to_allocate <= 0;
      select greatest(0, quantity_remaining)
        into v_batch_available
      from public.inventory_batches
      where id = v_batch_id
      for update;
      v_take := least(v_remaining_to_allocate, v_batch_available);
      update public.inventory_batches
      set quantity_remaining = quantity_remaining - v_take
      where id = v_batch_id;
      if v_take > 0 then
        v_batch_allocations := v_batch_allocations || jsonb_build_array(
          jsonb_build_object('batchId', v_batch_id, 'quantity', v_take)
        );
      end if;
      v_remaining_to_allocate := v_remaining_to_allocate - v_take;
    end loop;

    insert into public.inventory_transactions (
      product_id, product_name, variant_id, variant_title,
      transaction_type, quantity_change, balance_after, reason, batch_allocations, order_id, created_by
    ) values (
      v_product_id, v_product_name, v_variant_id, v_variant_title,
      'order_sale', -v_qty, v_current_stock,
      'بيع تلقائي للطلب رقم ' || v_order_id,
      v_batch_allocations, v_order_id, 'النظام التلقائي'
    );
  end loop;

  return v_order_id;
end;
$$;

revoke all on function public.create_order_and_decrement_stock_v2(jsonb) from public;
grant execute on function public.create_order_and_decrement_stock_v2(jsonb) to anon, authenticated;
