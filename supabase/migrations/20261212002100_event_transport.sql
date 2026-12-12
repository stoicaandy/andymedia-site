alter function public.business_event_resource(jsonb) set schema business_private;
revoke all on function business_private.business_event_resource(jsonb) from public,anon,authenticated;

create function public.business_event_resource(p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  trip business_private.fleet_bookings%rowtype;
  replacement uuid;
begin
  if not coalesce(public.business_is_admin(),false) then raise insufficient_privilege; end if;
  if p_data->>'operation' in ('removeTrip','replaceTrip') then
    perform 1 from business_private.projects where id=(p_data->>'project')::uuid
      and status in ('planned','confirmed') for update;
    if not found then raise invalid_parameter_value; end if;
    select * into strict trip from business_private.fleet_bookings
      where project_id=(p_data->>'project')::uuid and id=(p_data->>'replace')::uuid
      and vehicle_id=(p_data->>'original')::uuid for update;
    if p_data->>'operation'='replaceTrip' then
      replacement:=(p_data->>'vehicle')::uuid;
      perform 1 from business_private.fleet where id=replacement and technical='ready' for update;
      if not found or exists(select from business_private.fleet_bookings b
          join business_private.projects p on p.id=b.project_id where p.status<>'cancelled'
          and b.vehicle_id=replacement and b.starts<trip.ends and b.ends>trip.starts)
        then raise check_violation; end if;
      update business_private.fleet_bookings set vehicle_id=replacement where id=trip.id;
    else
      delete from business_private.fleet_bookings where id=trip.id;
    end if;
    update business_private.crew_assignments set vehicle_id=replacement
      where project_id=trip.project_id and vehicle_id=trip.vehicle_id
      and status not in ('completed','cancelled','declined') and starts<trip.ends and ends>trip.starts;
    return jsonb_build_object('id',trip.id);
  end if;
  return business_private.business_event_resource(p_data);
end $$;
revoke all on function public.business_event_resource(jsonb) from public,anon;
grant execute on function public.business_event_resource(jsonb) to authenticated;
