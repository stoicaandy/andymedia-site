begin;
alter table public.business_inventory
  add column show_in_quotes boolean not null default true,
  add column show_in_rates boolean not null default true;
create or replace function public.business_asset_flags(p_id uuid,p_data jsonb)
returns void language plpgsql security definer set search_path='' as $$
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  update public.business_inventory set
    show_in_quotes=coalesce((p_data->>'quotes')::boolean,show_in_quotes),
    show_in_rates=coalesce((p_data->>'rates')::boolean,show_in_rates),
    asset_kind=p_data->>'kind',asset_owner_type=nullif(p_data->>'ownerType',''),
    asset_owner=coalesce(p_data->>'owner',''),asset_register=(p_data->>'register')::boolean,asset_qr=(p_data->>'qr')::boolean,
    asset_reservable=(p_data->>'reservable')::boolean,asset_rentable=(p_data->>'rentable')::boolean,
    asset_public=(p_data->>'public')::boolean,asset_internal=(p_data->>'internal')::boolean
    where id=p_id;
  if not found then raise invalid_parameter_value; end if;
end;
$$;
revoke all on function public.business_asset_flags(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.business_asset_flags(uuid,jsonb) to authenticated;
commit;
