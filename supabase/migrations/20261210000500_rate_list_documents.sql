alter table public.business_rates drop constraint business_rates_billing_unit_check;
alter table public.business_rates add constraint business_rates_billing_unit_check
  check (billing_unit in ('bucată','pereche','set','case','sistem','m²','m','prestație','zi','oră'));

create table business_private.rate_list_documents (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  reference_year integer not null check (reference_year between 2000 and 2199),
  configuration jsonb not null,
  original_pdf bytea not null
);
alter table business_private.rate_list_documents enable row level security;
create table business_private.rate_list_settings (
  singleton boolean primary key default true check (singleton),
  equipment text not null check (length(equipment) between 1 and 6000),
  services text not null check (length(services) between 1 and 6000)
);
alter table business_private.rate_list_settings enable row level security;

create function public.business_rate_list_settings(p_equipment text, p_services text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  if p_equipment is not null and p_services is not null then
    insert into business_private.rate_list_settings values(true, p_equipment,p_services)
    on conflict (singleton) do update set equipment=excluded.equipment, services=excluded.services;
  end if;
  return (select jsonb_build_object('equipment',equipment,'services',services) from business_private.rate_list_settings);
end;
$$;
create function public.business_rate_list_documents(p_id uuid, p_year integer, p_config jsonb, p_pdf text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare result uuid;
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  if p_pdf is not null then
    if length(p_pdf) > 4000000 or p_config is null then raise invalid_parameter_value; end if;
    insert into business_private.rate_list_documents(reference_year,configuration,original_pdf)
    values(p_year,p_config,decode(p_pdf,'base64')) returning id into result;
    return jsonb_build_object('id',result);
  end if;
  if p_id is not null then
    return (select jsonb_build_object('base64', encode(original_pdf,'base64'), 'year',reference_year)
      from business_private.rate_list_documents where id=p_id);
  end if;
  return (select coalesce(jsonb_agg(to_jsonb(d)), '[]'::jsonb) from (
    select id,created_at,reference_year from business_private.rate_list_documents order by created_at desc limit 100
  ) d);
end;
$$;
revoke all on function public.business_rate_list_settings(text,text),public.business_rate_list_documents(uuid,integer,jsonb,text) from public,anon,authenticated;
grant execute on function public.business_rate_list_settings(text,text),public.business_rate_list_documents(uuid,integer,jsonb,text) to authenticated;
