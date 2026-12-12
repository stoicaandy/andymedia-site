alter table public.business_inventory add column operator_retired_at timestamptz;

create function business_private.keep_inventory_retired()
returns trigger language plpgsql set search_path='' as $$
begin
  if new.operator_retired_at is not null then new.archived:=true; end if;
  return new;
end $$;
create trigger keep_inventory_retired before update on public.business_inventory
  for each row execute function business_private.keep_inventory_retired();

create function public.business_retire_model(p_id uuid,p_retired boolean) returns uuid
language plpgsql security definer set search_path='' as $$
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  if p_retired is null then raise invalid_parameter_value; end if;
  update public.business_inventory set archived=p_retired,
    operator_retired_at=case when p_retired then coalesce(operator_retired_at,now()) end,updated_at=now()
    where id=p_id and (p_retired or operator_retired_at is not null);
  if not found then raise invalid_parameter_value; end if;
  insert into public.business_audit(actor_id,action,entity,entity_id) values
    (auth.uid(),case when p_retired then 'retire' else 'restore' end,'inventory',p_id::text);
  return p_id;
end $$;
revoke all on function public.business_retire_model(uuid,boolean) from public,anon,authenticated;
grant execute on function public.business_retire_model(uuid,boolean) to authenticated;

create or replace function public.business_quote_copy(p_id uuid, p_new_id uuid, p_revision boolean, p_old_rates boolean) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare q public.business_quotes%rowtype;
  d jsonb;
  lines jsonb;
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  select * into strict q from public.business_quotes where id=p_id;
  if p_revision and q.status='draft' then raise exception 'Issue the original before revising' using errcode='22023'; end if;
  d := q.draft_options;
  if q.status <> 'draft' then
    d := d || jsonb_build_object('lines',q.issued_document->'lines','conditions',q.issued_document->>'conditions','rentalTerms',coalesce(q.issued_document->>'rentalTerms',''));
  end if;
  if not p_old_rates and not p_revision then
    select coalesce(jsonb_agg(case when line->>'kind' in ('inventory','service') then
      (line - 'intervalMinutes') || jsonb_build_object('amount',r.amount_bani,'rateId',r.id,'unit',coalesce(r.billing_unit,line->>'unit'),
        'conversion',coalesce(round(r.units_per_billing*1000),(line->>'conversion')::numeric),
        'discount',null,'override',false) || case when r.duration_minutes is not null and (line->>'elapsedMinutes')::numeric > 0
          then jsonb_build_object('intervalMinutes',r.duration_minutes,'duration',
            round((line->>'elapsedMinutes')::numeric * 1000 / r.duration_minutes))
          else '{}'::jsonb end else line end order by ord), '[]'::jsonb) into lines
    from jsonb_array_elements(coalesce(d->'lines','[]')) with ordinality as x(line,ord)
    left join public.business_rates r on r.status='active' and
      ((line->>'kind'='inventory' and r.inventory_id=(line->>'itemId')::uuid)
        or (line->>'kind'='service' and r.service_id=(line->>'itemId')::uuid));
    d := d || jsonb_build_object('lines',lines,'discount',null,'negotiated',null,'advance',null);
  end if;
  if not p_revision then
    d := (d - 'phone' - 'privateNotes' - 'sourceProject') || jsonb_build_object('clientId',null,'event','','location','','start','','end','','validUntil','');
  end if;
  insert into public.business_quotes(id,client_id,event_name,event_location,event_date,valid_until,draft_options,revises_id)
    values(p_new_id,case when p_revision then q.client_id end,coalesce(d->>'event',''),coalesce(d->>'location',''),
      nullif(d->>'start','')::date,nullif(d->>'validUntil','')::date,d,case when p_revision then p_id end)
    on conflict (id) do nothing;
  insert into public.business_audit(actor_id,action,entity,entity_id)
    values(auth.uid(),case when p_revision then 'revise' else 'duplicate' end,'quote',p_new_id::text);
  return p_new_id;
end;
$$;
