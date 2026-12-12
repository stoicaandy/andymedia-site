alter table business_private.logistics_containers
  add column capacity integer check (capacity between 1 and 100000),
  add column photos uuid[] not null default '{}';
update business_private.logistics_containers set photos=array[photo_id] where photo_id is not null;

create function business_private.check_packing() returns trigger language plpgsql
set search_path = '' as $$
declare lim integer;
begin
  select capacity into lim from business_private.logistics_containers where id=new.container_id for update;
  if lim is not null and (select count(*) from business_private.logistics_members
    where container_id=new.container_id and unit_id<>new.unit_id)>=lim then raise check_violation; end if;
  return new;
end $$;
create trigger check_packing before insert or update on business_private.logistics_members
for each row execute function business_private.check_packing();

alter function public.business_logistics(text,jsonb) set schema business_private;
revoke all on function business_private.business_logistics(text,jsonb) from public,anon,authenticated;

create function public.business_logistics(p_operation text,p_data jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  target uuid:=nullif(p_data->>'id','')::uuid;
  result jsonb;
  box business_private.logistics_containers%rowtype;
begin
  if p_operation in ('lookup','container','photo','delete') then
    if not coalesce(public.business_is_admin(),false) and
      (p_operation<>'lookup' or not coalesce((public.business_staff('scan',jsonb_build_object('id',target))->'scans')
        @> '[{"container":true}]'::jsonb,false)) then raise insufficient_privilege; end if;
    if p_operation='lookup' then
      return (select jsonb_build_object('container',true,'photoId',photo_id,'photos',photos)
        from business_private.logistics_containers where id=target);
    end if;
    perform pg_advisory_xact_lock(hashtext('andymedia-logistics-write'));
    if target is not null then
      select * into strict box from business_private.logistics_containers where id=target for update;
    end if;
    if p_operation='delete' then
      if box.technical is distinct from 'retired' or box.photo_id is not null or box.acquisition_id is not null
        or exists(select from business_private.logistics_events where container_id=target)
        or exists(select from business_private.logistics_members where container_id=target)
        or box.code is distinct from p_data->>'confirm' then raise check_violation; end if;
      delete from business_private.logistics_containers where id=target;
      return '{}'::jsonb;
    end if;
    if p_operation='photo' and (p_data->>'photo' is null or cardinality(box.photos)>=12) then raise check_violation; end if;
    if p_operation='container' and p_data->>'technical'='retired' and exists(
      select from business_private.logistics_members where container_id=target) then raise check_violation; end if;
  end if;
  result:=business_private.business_logistics(p_operation,p_data);
  if p_operation='container' and p_data ? 'capacity' then
    target:=(result->>'id')::uuid;
    if (p_data->>'capacity')::integer < (select count(*) from business_private.logistics_members where container_id=target)
      then raise check_violation; end if;
    update business_private.logistics_containers set capacity=(p_data->>'capacity')::integer where id=target;
  elsif p_operation='photo' then
    update business_private.logistics_containers set photos=array_prepend(photo_id,photos) where id=target;
  end if;
  return result;
end $$;
revoke all on function public.business_logistics(text,jsonb) from public,anon;
grant execute on function public.business_logistics(text,jsonb) to authenticated;

do $$
begin
  if to_regclass('storage.objects') is not null then
    execute $policy$create policy container_crew_read on storage.objects for select to authenticated using (
      bucket_id='andymedia-private' and case when name ~ '^containers/[a-f0-9-]{36}/[a-f0-9-]{36}$'
      then (public.business_logistics('lookup',jsonb_build_object('id',split_part(name,'/',2)))->'photos') ? split_part(name,'/',3)
      else false end)$policy$;
  end if;
end $$;
