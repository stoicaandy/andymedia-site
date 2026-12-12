create function public.business_event_from_quote(p_quote uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare quote public.business_quotes%rowtype; entry business_private.projects%rowtype; project uuid;
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  select * into strict quote from public.business_quotes where id=p_quote and status='accepted' for update;
  select id into project from business_private.projects where quote_id=p_quote;
  if found then return project; end if;
  project:=nullif(quote.draft_options->>'sourceProject','')::uuid;
  if project is null then return public.business_event_save(jsonb_build_object('quote',p_quote)); end if;
  select * into strict entry from business_private.projects where id=project for update;
  if entry.quote_id is not null or entry.status='cancelled' then raise invalid_parameter_value; end if;
  update business_private.projects set quote_id=p_quote,
    title=coalesce(nullif(quote.event_name,''),entry.title),
    phone=coalesce(nullif(entry.phone,''),nullif(quote.draft_options->>'phone',''),quote.issued_document#>>'{client,phone}',''),
    location=coalesce(nullif(entry.location,''),quote.event_location,''),
    event_day=case when entry.starts is null then coalesce(entry.event_day,quote.event_date) else entry.event_day end,
    status=case when entry.status='planned' then 'confirmed' else entry.status end,
    revenue=(quote.issued_document#>>'{totals,net}')::bigint,receivable=(quote.issued_document#>>'{totals,gross}')::bigint
    where id=project;
  return project;
end $$;
revoke all on function public.business_event_from_quote(uuid) from public,anon,authenticated;
grant execute on function public.business_event_from_quote(uuid) to authenticated;
