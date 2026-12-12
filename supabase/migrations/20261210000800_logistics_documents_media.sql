create table business_private.unit_media (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references business_private.equipment_units(id),
  filename text not null check(filename ~ '^[A-Za-z0-9_-]{1,100}\.(webp|pdf)$'),
  mime text not null check(mime in ('application/pdf','image/webp')),
  created_at timestamptz not null default now()
);
alter table business_private.unit_media enable row level security;

create function public.business_unit_media(p_unit uuid,p_id uuid,p_filename text,p_mime text)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  if p_filename is not null then
    insert into business_private.unit_media(id,unit_id,filename,mime) values(p_id,p_unit,p_filename,p_mime);
  end if;
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from business_private.unit_media x
    where x.unit_id=p_unit and (p_id is null or x.id=p_id)),'[]'::jsonb);
end;
$$;
revoke all on function public.business_unit_media(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.business_unit_media(uuid,uuid,text,text) to authenticated;

-- Supabase applies these policies. PGlite intentionally has no Storage schema.
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
      values('andymedia-private','andymedia-private',false,2500000,array['image/webp','application/pdf'])
      on conflict (id) do nothing;
    if not exists (select 1 from storage.buckets where id='andymedia-private' and not public) then
      raise exception 'The ANDYmedia media bucket must be private';
    end if;
    execute 'create policy andymedia_unit_media_select on storage.objects for select to authenticated
      using (bucket_id=''andymedia-private'' and public.business_is_admin())';
    execute 'create policy andymedia_unit_media_insert on storage.objects for insert to authenticated
      with check (bucket_id=''andymedia-private'' and public.business_is_admin() and name ~ ''^units/[a-f0-9-]+/[a-f0-9-]+$'')';
  end if;
end;
$$;

create table business_private.logistics_documents (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity unique,
  snapshot jsonb not null,
  pdf bytea not null,
  created_at timestamptz not null default now()
);
alter table business_private.logistics_documents enable row level security;
create function public.business_logistics_pdf(p_id uuid,p_snapshot jsonb,p_pdf text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare reference bigint;
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  if p_pdf is not null then
    if length(p_pdf)>5000000 or p_id is null or p_snapshot is null then raise invalid_parameter_value; end if;
    insert into business_private.logistics_documents(id,snapshot,pdf) values(p_id,p_snapshot,decode(p_pdf,'base64'))
      on conflict(id) do nothing returning number into reference;
    return jsonb_build_object('id',p_id,'number',reference);
  end if;
  if p_id is not null then
    return (select jsonb_build_object('id',id,'number',number,'pdf',encode(pdf,'base64')) from business_private.logistics_documents where id=p_id);
  end if;
  return jsonb_build_object('documents',coalesce((select jsonb_agg(to_jsonb(x)) from (
    select id,number,created_at,snapshot->>'title' as title from business_private.logistics_documents order by created_at desc limit 50
  ) x),'[]'::jsonb));
end;
$$;
revoke all on function public.business_logistics_pdf(uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.business_logistics_pdf(uuid,jsonb,text) to authenticated;
