-- Keep deployed databases in sync with the inventory ledger used by order cancellation.
alter table public.inventory_transactions
  drop constraint if exists inventory_transactions_transaction_type_check;

alter table public.inventory_transactions
  add constraint inventory_transactions_transaction_type_check
  check (transaction_type in (
    'inward_batch', 'order_sale', 'order_cancel', 'manual_adjustment', 'damaged', 'return'
  ));
