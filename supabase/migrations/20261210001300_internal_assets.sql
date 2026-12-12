alter table public.business_inventory
  add column asset_kind text not null default 'rental' check(asset_kind in ('rental','internal','it','tools','spares','consumables')),
  add column asset_owner_type text check(asset_owner_type in ('company','individual','partner','third-party')),
  add column asset_owner text not null default '' check(length(asset_owner)<=180),
  add column asset_register boolean not null default true,
  add column asset_qr boolean not null default true,
  add column asset_reservable boolean not null default true,
  add column asset_rentable boolean not null default true,
  add column asset_public boolean not null default true,
  add column asset_internal boolean not null default true;

create function public.business_asset_flags(p_id uuid,p_data jsonb)
returns void language plpgsql security definer set search_path='' as $$
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  update public.business_inventory set asset_kind=p_data->>'kind',asset_owner_type=nullif(p_data->>'ownerType',''),
    asset_owner=coalesce(p_data->>'owner',''),asset_register=(p_data->>'register')::boolean,asset_qr=(p_data->>'qr')::boolean,
    asset_reservable=(p_data->>'reservable')::boolean,asset_rentable=(p_data->>'rentable')::boolean,
    asset_public=(p_data->>'public')::boolean,asset_internal=(p_data->>'internal')::boolean
    where id=p_id;
  if not found then raise invalid_parameter_value; end if;
end;
$$;
revoke all on function public.business_asset_flags(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.business_asset_flags(uuid,jsonb) to authenticated;