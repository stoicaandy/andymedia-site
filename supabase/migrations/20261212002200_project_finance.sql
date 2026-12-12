-- Legacy rows stay unclassified until a human reconciles them.
alter table business_private.project_costs
 add column category text check(category in ('supplier','subcontract','transport','fuel','lodging','rental','team','other')),
 add column paid bigint not null default 0 check(paid>=0),
 add column reference text check(length(trim(reference)) between 1 and 150),
 add column mirror uuid;
alter table business_private.crew_assignments
 add column fee_estimate bigint check(fee_estimate>=0),
 add column cancellation_settled boolean not null default false;
alter table business_private.projects add column budget_revenue bigint check(budget_revenue>=0);
create function business_private.preserve_estimate() returns trigger language plpgsql set search_path='' as $$
begin
 if new.budget_revenue is null and new.revenue is distinct from old.revenue then
  new.budget_revenue:=old.revenue;
 end if;
 return new;
end $$;
create trigger preserve_estimate before update of revenue on business_private.projects
for each row execute function business_private.preserve_estimate();

create unique index cost_reference on business_private.project_costs(project_id,lower(trim(reference))) where mirror is null;
create unique index cost_mirror on business_private.project_costs(project_id,mirror);

create function business_private.cash_reference() returns trigger language plpgsql set search_path='' as $$
declare project uuid;
begin
 select project_id into strict project from business_private.crew_assignments where id=new.assignment_id;
 perform 1 from business_private.projects where id=project for update;
 if exists(select from business_private.crew_cash c join business_private.crew_assignments a on a.id=c.assignment_id
   where a.project_id=project and lower(trim(c.label))=lower(trim(new.label)) and c.kind=new.kind)
   or (new.kind='expense' and exists(select from business_private.project_costs where project_id=project
     and mirror is null and lower(trim(coalesce(reference,label)))=lower(trim(new.label))))
 then raise unique_violation; end if;
 return new;
end $$;
create trigger cash_reference before insert on business_private.crew_cash for each row execute function business_private.cash_reference();

alter function public.business_production(text,jsonb) set schema business_private;
revoke all on function business_private.business_production(text,jsonb) from public,anon,authenticated;
create function public.business_production(p_operation text,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 project uuid;
 target uuid;
 source_id uuid;
 ref text;
begin
 if not coalesce(public.business_is_admin(),false) then raise insufficient_privilege; end if;
 if p_operation not in ('budget','cost','fee') then return business_private.business_production(p_operation,p_data); end if;
 project:=(p_data->>'id')::uuid;
 perform 1 from business_private.projects where id=project for update;
 if not found then raise invalid_parameter_value; end if;
 if p_operation='budget' then
   update business_private.projects set budget_revenue=(p_data->>'estimated')::bigint where id=project;
 elsif p_operation='fee' then
   update business_private.crew_assignments set fee_estimate=coalesce(fee_estimate,fee,(p_data->>'actual')::bigint),
     cancellation_settled=status in ('cancelled','declined'),fee=(p_data->>'actual')::bigint
     where id=(p_data->>'assignment')::uuid and project_id=project and (p_data->>'actual') is not null;
   if not found then raise invalid_parameter_value; end if;
 else
   target:=nullif(p_data->>'cost','')::uuid;
   source_id:=nullif(p_data->>'mirror','')::uuid;
   ref:=trim(coalesce(p_data->>'reference',p_data->>'label'));
   if source_id is not null then
     if target is null or not exists(select from business_private.crew_assignments a
       left join business_private.crew_cash c on c.assignment_id=a.id and c.kind='expense'
       where a.project_id=project and (a.id=source_id or c.id=source_id))
     then raise invalid_parameter_value; end if;
   elsif exists(select from business_private.crew_cash c join business_private.crew_assignments a on a.id=c.assignment_id
     where c.kind='expense' and a.project_id=project and lower(trim(c.label))=lower(ref))
     or exists(select from business_private.project_costs c where c.project_id=project and c.id is distinct from target
       and c.mirror is null and lower(trim(coalesce(c.reference,c.label)))=lower(ref)) then raise unique_violation;
   end if;
   if target is null then
     insert into business_private.project_costs(project_id,supplier_id,label,estimated,actual,reference,category,paid)
     values(project,nullif(p_data->>'supplier','')::uuid,p_data->>'label',(p_data->>'estimated')::bigint,
       (p_data->>'actual')::bigint,ref,coalesce(p_data->>'category','other'),coalesce((p_data->>'paid')::bigint,0)) returning id into target;
   else
     update business_private.project_costs set supplier_id=nullif(p_data->>'supplier','')::uuid,
       label=p_data->>'label',estimated=(p_data->>'estimated')::bigint,actual=(p_data->>'actual')::bigint,
       reference=ref,category=coalesce(p_data->>'category',category,'other'),mirror=source_id,paid=coalesce((p_data->>'paid')::bigint,paid)
       where id=target and project_id=project;
     if not found then raise invalid_parameter_value; end if;
   end if;
 end if;
 return jsonb_build_object('id',coalesce(target,project));
end $$;
revoke all on function public.business_production(text,jsonb) from public,anon;
grant execute on function public.business_production(text,jsonb) to authenticated;
