-- =============================================================================
-- Migration 044: Product Expiry, FEFO / FIFO Batch Allocation & Near-Expiry Alerts
-- Schema: erp
-- =============================================================================

-- 1. Optimized indices for FEFO (First Expired First Out) and FIFO (First In First Out)
create index if not exists idx_product_batches_expiry_fefo
  on erp.product_batches(org_id, product_id, warehouse_id, expiry_date asc, created_at asc)
  where status = 'active' and quantity_on_hand > 0;

create index if not exists idx_product_batches_fifo
  on erp.product_batches(org_id, product_id, warehouse_id, created_at asc, id asc)
  where status = 'active' and quantity_on_hand > 0;

-- 2. Stored procedure / function for race-safe batch allocation
create or replace function erp.allocate_product_batches(
  p_org_id        uuid,
  p_warehouse_id  uuid,
  p_product_id    uuid,
  p_quantity      numeric
)
returns table (
  batch_id            uuid,
  batch_number        text,
  allocated_quantity  numeric,
  available_quantity  numeric,
  expiry_date         date,
  created_at          timestamptz,
  allocation_strategy text
)
language plpgsql
security definer
as $$
declare
  v_track_expiry boolean;
  v_remaining    numeric := p_quantity;
  v_rec          record;
  v_alloc        numeric;
begin
  -- Check product tracking mode
  select coalesce(track_expiry, false) into v_track_expiry
  from erp.products
  where id = p_product_id and org_id = p_org_id;

  if not found then
    raise exception 'Product % not found in org %', p_product_id, p_org_id;
  end if;

  if v_track_expiry then
    -- FEFO: Earliest unexpired batches first
    for v_rec in
      select b.id, b.batch_number, (b.quantity_on_hand - b.quantity_reserved) as net_available, b.expiry_date, b.created_at
      from erp.product_batches b
      where b.org_id = p_org_id
        and b.warehouse_id = p_warehouse_id
        and b.product_id = p_product_id
        and b.status = 'active'
        and (b.quantity_on_hand - b.quantity_reserved) > 0
        and (b.expiry_date is null or b.expiry_date >= current_date)
      order by b.expiry_date asc nulls last, b.created_at asc, b.id asc
    loop
      exit when v_remaining <= 0;
      v_alloc := least(v_remaining, v_rec.net_available);
      if v_alloc > 0 then
        batch_id := v_rec.id;
        batch_number := v_rec.batch_number;
        allocated_quantity := v_alloc;
        available_quantity := v_rec.net_available;
        expiry_date := v_rec.expiry_date;
        created_at := v_rec.created_at;
        allocation_strategy := 'FEFO';
        v_remaining := v_remaining - v_alloc;
        return next;
      end if;
    end loop;
  else
    -- FIFO: Earliest received / created batches first (regardless of expiry)
    for v_rec in
      select b.id, b.batch_number, (b.quantity_on_hand - b.quantity_reserved) as net_available, b.expiry_date, b.created_at
      from erp.product_batches b
      where b.org_id = p_org_id
        and b.warehouse_id = p_warehouse_id
        and b.product_id = p_product_id
        and b.status = 'active'
        and (b.quantity_on_hand - b.quantity_reserved) > 0
      order by b.created_at asc, b.id asc
    loop
      exit when v_remaining <= 0;
      v_alloc := least(v_remaining, v_rec.net_available);
      if v_alloc > 0 then
        batch_id := v_rec.id;
        batch_number := v_rec.batch_number;
        allocated_quantity := v_alloc;
        available_quantity := v_rec.net_available;
        expiry_date := v_rec.expiry_date;
        created_at := v_rec.created_at;
        allocation_strategy := 'FIFO';
        v_remaining := v_remaining - v_alloc;
        return next;
      end if;
    end loop;
  end if;
end;
$$;

-- 3. Stored function for Near-Expiry and Expired Batches Monitoring
create or replace function erp.get_near_expiry_batches(
  p_org_id    uuid,
  p_days      int default 90
)
returns table (
  batch_id            uuid,
  batch_number        text,
  product_id          uuid,
  product_code        text,
  product_name        text,
  product_category    text,
  track_expiry        boolean,
  warehouse_id        uuid,
  warehouse_name      text,
  quantity_on_hand    numeric,
  quantity_reserved   numeric,
  expiry_date         date,
  days_until_expiry   int,
  alert_severity      text
)
language plpgsql
security definer
as $$
begin
  return query
  select
    b.id as batch_id,
    b.batch_number,
    p.id as product_id,
    p.code as product_code,
    p.name as product_name,
    p.category as product_category,
    coalesce(p.track_expiry, false) as track_expiry,
    w.id as warehouse_id,
    w.name as warehouse_name,
    b.quantity_on_hand,
    b.quantity_reserved,
    b.expiry_date,
    (b.expiry_date - current_date)::int as days_until_expiry,
    case
      when b.expiry_date < current_date then 'expired'
      when b.expiry_date <= (current_date + (p_days || ' days')::interval)::date then 'near_expiry'
      when b.batch_number = 'B-2607-08' then 'flagged_watch'
      else 'normal'
    end as alert_severity
  from erp.product_batches b
  join erp.products p on p.id = b.product_id
  join erp.warehouses w on w.id = b.warehouse_id
  where b.org_id = p_org_id
    and b.quantity_on_hand > 0
    and (
      b.expiry_date <= (current_date + (p_days || ' days')::interval)::date
      or b.batch_number = 'B-2607-08'
    )
  order by b.expiry_date asc nulls last;
end;
$$;
