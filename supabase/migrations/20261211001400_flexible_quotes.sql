create or replace function business_private.quote_snapshot(p_id uuid, p_number text, p_time timestamptz) returns jsonb
language plpgsql set search_path = ''
as $$
declare
  q public.business_quotes%rowtype;
  d jsonb;
  buyer public.business_clients%rowtype;
  issuer public.business_company%rowtype;
  line jsonb;
  all_lines jsonb := '[]';
  subtotal numeric := 0;
  gross_line numeric;
  off_line numeric;
  quantity numeric;
  duration numeric;
  conversion numeric;
  amount numeric;
  item_id uuid;
  rate_id uuid;
  kind text;
  category text;
  deduction numeric;
  net numeric;
  vat numeric;
  gross numeric;
  advance numeric;
  stock record;
begin
  select * into strict q from public.business_quotes where id = p_id;
  d := q.draft_options;
  select * into buyer from public.business_clients where id = q.client_id and not archived;
  select * into issuer from public.business_company where singleton;
  if (q.client_id is not null and buyer.id is null) or issuer.vat_registered is null or nullif(btrim(issuer.tax_id),'') is null
    or nullif(btrim(issuer.registration_no),'') is null or nullif(btrim(issuer.billing_address),'') is null
    or coalesce(jsonb_array_length(d->'lines'), 0) = 0 then
    raise exception 'Complete issuer and quote lines' using errcode = '22023';
  end if;
  if coalesce(d->>'mode','') not in ('detailed','global') then raise exception 'Invalid quote mode' using errcode = '22023'; end if;
  for line in select * from jsonb_array_elements(d->'lines') loop
    kind := line->>'kind';
    item_id := nullif(line->>'itemId','')::uuid;
    rate_id := nullif(line->>'rateId','')::uuid;
    quantity := business_private.quote_amount(line->'quantity', 1000000000, 1);
    duration := business_private.quote_amount(line->'duration', 1000000, 1);
    if line ? 'elapsedMinutes' then
      perform business_private.quote_amount(line->'elapsedMinutes', 525600);
    end if;
    if line ? 'intervalMinutes' then
      if not exists (select 1 from public.business_rates r where r.id = rate_id and
          r.duration_minutes = business_private.quote_amount(line->'intervalMinutes', 525600, 1))
        or duration is distinct from round(business_private.quote_amount(line->'elapsedMinutes', 525600, 1) * 1000 /
          business_private.quote_amount(line->'intervalMinutes', 525600, 1)) then
        raise exception 'Invalid billing duration' using errcode = '22023';
      end if;
    end if;
    conversion := business_private.quote_amount(line->'conversion', 100000000, 1);
    amount := business_private.quote_amount(line->'amount', 1000000000);
    category := null;
    if coalesce(kind,'') not in ('inventory','service','transport','staff','custom')
      or length(btrim(coalesce(line->>'title',''))) not between 1 and 250
      or length(btrim(coalesce(line->>'unit',''))) not between 1 and 30
      or length(coalesce(line->>'notes','')) > 1500
      or jsonb_typeof(line->'override') is distinct from 'boolean' then
      raise exception 'Invalid quote line' using errcode = '22023';
    end if;
    if kind = 'inventory' then
      select i.category into category from public.business_inventory i where i.id = item_id and
        coalesce((to_jsonb(i)->>'asset_rentable')::boolean,true);
      if not found then raise exception 'Inventory item not found' using errcode = '22023'; end if;
      if exists (select 1 from public.business_inventory i where i.id = item_id and i.stock_unit = 'piece')
        and mod(quantity * conversion, 1000000) <> 0 then
        raise exception 'Fractional physical equipment' using errcode = '22023';
      end if;
    elsif kind = 'service' then
      if not exists (select 1 from public.business_services where id = item_id and not archived) then
        raise exception 'Service unavailable' using errcode = '22023';
      end if;
    elsif item_id is not null or rate_id is not null then
      raise exception 'Invalid custom line reference' using errcode = '22023';
    end if;
    if rate_id is not null and not exists (
      select 1 from public.business_rates r where r.id = rate_id and
      ((kind = 'inventory' and r.inventory_id = item_id) or (kind = 'service' and r.service_id = item_id))
    ) then raise exception 'Rate does not match the item' using errcode = '22023'; end if;
    gross_line := round(amount * quantity * duration / 1000000);
    off_line := business_private.quote_portion(gross_line, line->'discount');
    subtotal := subtotal + gross_line - off_line;
    all_lines := all_lines || jsonb_build_array(line || jsonb_build_object(
      'lineGross', gross_line, 'lineDiscount', off_line, 'total', gross_line - off_line, 'group', category));
  end loop;
  for stock in
    select i.archived, i.stock_quantity,
      sum((entry->>'quantity')::numeric * (entry->>'conversion')::numeric / 1000000) as requested,
      bool_and((entry->>'override')::boolean) as acknowledged
    from jsonb_array_elements(all_lines) as entry
    join public.business_inventory i on i.id = (entry->>'itemId')::uuid
    where entry->>'kind' = 'inventory'
    group by i.id
  loop
    if (stock.archived or stock.requested > stock.stock_quantity) and not stock.acknowledged then
      raise exception 'Stock exception confirmation required' using errcode = '22023';
    end if;
  end loop;
  if coalesce(d->'negotiated','null') <> 'null' then
    if coalesce(d->'discount','null') <> 'null' then raise exception 'Conflicting global adjustments' using errcode = '22023'; end if;
    deduction := subtotal - business_private.quote_amount(d->'negotiated', subtotal);
  else deduction := business_private.quote_portion(subtotal, d->'discount');
  end if;
  net := subtotal - deduction;
  vat := case when issuer.vat_registered then round(net * issuer.vat_basis_points / 10000) else 0 end;
  gross := net + vat;
  if greatest(subtotal, gross) > 9007199254740991 then raise exception 'Total exceeds supported range' using errcode = '22023'; end if;
  advance := business_private.quote_portion(gross, d->'advance');
  return jsonb_build_object('number',p_number,'issuedAt',p_time,'event',btrim(q.event_name),
    'location',q.event_location,'start',coalesce(q.event_date::text,''),'end',d->>'end','validUntil',coalesce(q.valid_until::text,''),
    'remarks',coalesce(d->>'remarks',''),'conditions',coalesce(nullif(d->>'conditions',''),issuer.conditions),
    'mode',d->>'mode','rentalTerms',case when exists (
      select 1 from jsonb_array_elements(all_lines) as item where item->>'kind' = 'inventory'
    ) then coalesce(nullif(left(d->>'rentalTerms',4000),''),nullif(to_jsonb(issuer)->>'rental_terms',''),'Tarifele standard de închiriere sunt valabile pentru o perioadă totală de maximum 24 de ore, incluzând utilizarea efectivă în cadrul evenimentului de maximum 10–12 ore și timpii aferenți montajului și demontajului. Pentru perioade mai lungi, proiecte de mai multe zile sau alte situații speciale, tarifele se stabilesc individual.') end,
    'client',case when buyer.id is null then jsonb_build_object('name','','phone',left(coalesce(d->>'phone',''),40),'tax_id','','registration_no','','billing_address','','contact_name','','email','') else to_jsonb(buyer) - array['id','notes','archived','updated_at'] end,
    'company',to_jsonb(issuer) - array['singleton','conditions','rental_terms','updated_at'],
    'lines',all_lines,'totals',jsonb_build_object('subtotal',subtotal,'discount',deduction,'net',net,
      'vat',vat,'gross',gross,'advance',advance,'due',gross-advance));
end;
$$;
