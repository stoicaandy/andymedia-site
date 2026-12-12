alter table business_private.sync_state add column last_error text, add column failed_at timestamptz, add column succeeded_at timestamptz;
create function business_private.sync_success() returns trigger language plpgsql set search_path='' as $$
begin
 new.succeeded_at:=clock_timestamp(); new.failed_at:=null; new.last_error:=null;
 return new;
end $$;
create trigger sync_success before update of observed_at on business_private.sync_state for each row execute function business_private.sync_success();

create function public.business_sync_review(p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 state business_private.sync_state%rowtype;
 incoming jsonb:=p_data->'items';
 difference jsonb;
 fingerprint text;
 issue text;
 changed integer;
begin
 if not coalesce(public.business_is_admin(),false) then raise insufficient_privilege; end if;
 select * into strict state from business_private.sync_state for update;
 if p_data->>'mode'='failed' then
   issue:='source';
 elsif p_data->>'mode'='status' then
   return to_jsonb(state);
 else
   if jsonb_typeof(incoming) is distinct from 'array' or jsonb_array_length(incoming) not between 1 and 5000 then issue:='empty';
   elsif state.source is not null and state.source is distinct from p_data->>'source' then issue:='identity';
   else
     if p_data->>'mode'='apply' then lock table public.business_inventory in share row exclusive mode; end if;
     with src as (
       select * from jsonb_to_recordset(incoming) as x(sanity_id text,inventory_number int,title text,category text,
         stock_quantity numeric,stock_unit text,archived boolean,source_updated_at timestamptz)
     ), diff as (
       select coalesce(s.sanity_id,i.sanity_id) as id,coalesce(s.inventory_number,i.inventory_number) as num,
       case when s.sanity_id is null then 'archive'
         when i.id is null then 'new'
         when i.inventory_number<>s.inventory_number or i.source_updated_at>s.source_updated_at
          or (i.source_updated_at=s.source_updated_at and i.archived=s.archived) then 'conflict'
         else 'update' end as action,
       case when i.id is not null then jsonb_build_array(i.title,i.category,coalesce(i.catalog_quantity,i.stock_quantity),i.stock_unit,i.archived) end as before,
       case when s.sanity_id is not null then jsonb_build_array(s.title,s.category,s.stock_quantity,s.stock_unit,s.archived) end as after,
       s.source_updated_at as revision,i.updated_at as local_revision
       from src s full join public.business_inventory i on i.sanity_id=s.sanity_id
       where (s.sanity_id is null and i.sanity_id is not null and not i.archived)
          or (s.sanity_id is not null and (i.id is null or
             (i.inventory_number,i.title,i.category,coalesce(i.catalog_quantity,i.stock_quantity),i.stock_unit,i.archived,i.source_updated_at)
             is distinct from (s.inventory_number,s.title,s.category,s.stock_quantity,s.stock_unit,s.archived,s.source_updated_at)))
     ) select coalesce(jsonb_agg(d order by d.id),'[]') into difference from diff d;
     fingerprint:=encode(sha256(convert_to(difference::text||coalesce(p_data->>'source',''),'UTF8')),'hex');
     if exists(select from jsonb_array_elements(difference) d where d->>'action'='conflict')
        or exists(select from jsonb_array_elements(incoming) s join public.business_inventory i
           on i.inventory_number=(s->>'inventory_number')::integer where i.sanity_id is distinct from s->>'sanity_id')
        or (select count(distinct e->>'sanity_id')<>count(*) or count(distinct e->>'inventory_number')<>count(*) from jsonb_array_elements(incoming) e)
        then issue:='identity';
     elsif p_data->>'mode'='apply' then
       if (difference<>'[]'::jsonb and (p_data->>'verified') is distinct from 'true') or fingerprint is distinct from p_data->>'fingerprint' or state.observed_at >= (p_data->>'observedAt')::timestamptz then issue:='changed';
       else
         begin
           changed:=public.business_sync_inventory(p_data->>'source',(p_data->>'observedAt')::timestamptz,incoming,false);
         exception when integrity_constraint_violation or data_exception or cardinality_violation then issue:='invalid';
         end;
       end if;
     end if;
   end if;
 end if;
 if issue is not null and p_data->>'mode' in ('apply','failed') then
   update business_private.sync_state set last_error=issue,failed_at=clock_timestamp();
 end if;
 return to_jsonb(state)||jsonb_build_object('pending',coalesce((select jsonb_agg(jsonb_build_object('id',i.sanity_id,'title',i.title))
    from business_private.equipment_intake t join public.business_inventory i using(sanity_id)
    where t.applied_at is null and not i.archived),'[]'::jsonb),'issue',issue,'diff',difference,'fingerprint',fingerprint,'changed',changed);
end $$;
revoke all on function public.business_sync_review(jsonb) from public,anon;
grant execute on function public.business_sync_review(jsonb) to authenticated;
-- Only the reviewed workflow can call the low-level writer.
revoke execute on function public.business_sync_inventory(text,timestamptz,jsonb,boolean) from authenticated;
