alter table business_private.unit_media add column model_shared boolean not null default false;

create function public.business_unit_resources(p_unit uuid,p_id uuid,p_filename text,p_mime text,p_shared boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare model uuid;
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  select inventory_id into strict model from business_private.equipment_units where id=p_unit;
  if p_filename is not null then
    insert into business_private.unit_media(id,unit_id,filename,mime,model_shared)
      values(p_id,p_unit,p_filename,p_mime,coalesce(p_shared,false));
  end if;
  return coalesce((select jsonb_agg(to_jsonb(media) order by media.created_at desc)
    from business_private.unit_media media join business_private.equipment_units anchor on anchor.id=media.unit_id
    where (media.unit_id=p_unit or (media.model_shared and anchor.inventory_id=model))
      and (p_id is null or media.id=p_id)),'[]'::jsonb);
end $$;
revoke all on function public.business_unit_resources(uuid,uuid,text,text,boolean) from public,anon,authenticated;
grant execute on function public.business_unit_resources(uuid,uuid,text,text,boolean) to authenticated;
