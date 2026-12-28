-- Repair only the three mis-encoded seed labels. Preserve references and custom types.
with labels(bad_hex, corrected) as (values
  ('4765616e74c384c692','Geantă'),
  ('487573c384c692','Husă'),
  ('4c6164c384c692206465207472616e73706f7274','Ladă de transport')
)
update business_private.logistics_types t set name=l.corrected
from labels l where encode(convert_to(t.name,'utf8'),'hex')=l.bad_hex
  and not exists (select from business_private.logistics_types x where x.name=l.corrected);

-- Keep the existing availability and reservation constraints. The subtype
-- distinguishes non-technical holds from a fault without changing old QR codes.
alter table business_private.equipment_units add column hold_reason text
  check (hold_reason is null or (hold_reason in ('loan','lost','part') and technical in ('fault','maintenance')));

create function business_private.clear_unit_hold() returns trigger
language plpgsql set search_path='' as $$
begin
  if new.technical is distinct from old.technical then new.hold_reason:=null; end if;
  return new;
end $$;
create trigger clear_unit_hold before update of technical on business_private.equipment_units
  for each row execute function business_private.clear_unit_hold();

create function public.business_unit_state(p_id uuid,p_state text,p_note text) returns uuid
language plpgsql security definer set search_path='' as $$
declare
  model uuid;
  reason text := case p_state when 'loan' then 'Împrumutat' when 'lost' then 'Pierdut'
    when 'part' then 'În așteptarea unei piese' when 'maintenance' then 'În service'
    when 'fault' then 'Defect' when 'ready' then 'Disponibil' end;
  state text := case when p_state='ready' then 'ready' when p_state in ('part','maintenance') then 'maintenance' else 'fault' end;
  detail text := concat_ws(' · ',reason,nullif(trim(p_note),''));
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  if reason is null or length(detail)>2500 then raise invalid_parameter_value; end if;
  select inventory_id into strict model from business_private.equipment_units where id=p_id and technical<>'retired';
  perform 1 from public.business_inventory where id=model for update;
  update business_private.equipment_units set technical=state where id=p_id and technical<>'retired';
  if not found then raise invalid_parameter_value; end if;
  update business_private.equipment_units set hold_reason=case when p_state in ('loan','lost','part') then p_state end where id=p_id;
  update public.business_inventory set stock_quantity=greatest(0,catalog_quantity+business_private.unit_adjustment(model)) where id=model;
  insert into business_private.unit_events(unit_id,kind,detail,actor)
    values(p_id,case when state='ready' then 'saved' else state end,detail,auth.uid());
  return p_id;
end $$;
revoke all on function public.business_unit_state(uuid,text,text) from public,anon;
grant execute on function public.business_unit_state(uuid,text,text) to authenticated;

-- One transaction, with the same target locks, stale revision checks and audit
-- trail as individual approval. No amount is accepted from the browser.
create function public.business_approve_rates(p_ids uuid[]) returns integer
language plpgsql security invoker set search_path='' as $$
declare
  proposal public.business_rates%rowtype;
  approved integer:=0;
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  if coalesce(cardinality(p_ids),0) not between 1 and 500 then raise invalid_parameter_value; end if;
  for proposal in select * from public.business_latest_rates
      where id=any(p_ids) and status='draft' and not historical_2026 and unit_review is null
      order by inventory_id,service_id loop
    if proposal.inventory_id is not null and
      (proposal.duration_minutes>1440 or
       not exists(select from public.business_inventory where id=proposal.inventory_id and not archived
         and asset_kind='rental' and asset_rentable)) then raise check_violation; end if;
    perform public.business_save_rate(proposal.inventory_id,proposal.service_id,proposal.id,proposal.amount_bani,
      proposal.billing_unit,proposal.units_per_billing,case when proposal.inventory_id is not null then coalesce(proposal.duration_minutes,1440) else proposal.duration_minutes end,proposal.conditions,true);
    approved:=approved+1;
  end loop;
  if approved<>cardinality(p_ids) then raise serialization_failure; end if;
  return approved;
end $$;
revoke all on function public.business_approve_rates(uuid[]) from public,anon;
grant execute on function public.business_approve_rates(uuid[]) to authenticated;
