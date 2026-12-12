-- Invitations carry no password, secret or recovery token.
alter table business_private.crew add column pending_email text;
create unique index pending_crew_email on business_private.crew(lower(pending_email)) where pending_email is not null;
create function business_private.crew_access_changed() returns trigger language plpgsql set search_path='' as $$
begin
 if old.account is not null and new.account is distinct from old.account then
   raise serialization_failure;
 end if;
 if new.account is distinct from old.account or new.access<>'active' then
   update business_private.calendar_feeds set active=false where owner=old.account and person_id=old.id;
 end if;
 if new.account is distinct from old.account then new.pending_email:=null; end if;
 return new;
end $$;
create trigger crew_access_changed before update of account,access on business_private.crew
for each row execute function business_private.crew_access_changed();

create function public.business_accounts(p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 person business_private.crew%rowtype;
 mail text;
begin
 if auth.uid() is null then raise insufficient_privilege; end if;
 if p_data->>'operation'='accept' then
   select lower(to_jsonb(u)->>'email') into mail from auth.users u where u.id=auth.uid()
     and to_jsonb(u)->>'email_confirmed_at' is not null;
   update business_private.crew set account=auth.uid(),pending_email=null
    where pending_email=mail and account is null and access='active'
      and not exists(select from public.business_admins where user_id=auth.uid());
   return jsonb_build_object('linked',found);
 end if;
 if not coalesce(public.business_is_admin(),false) then raise insufficient_privilege; end if;
 select * into strict person from business_private.crew where id=(p_data->>'person')::uuid for update;
 if p_data->>'operation'='cancel' then
   update business_private.crew set pending_email=null where id=person.id;
   return '{}'::jsonb;
 end if;
 if person.access<>'active' then raise insufficient_privilege; end if;
 if p_data->>'operation'='invite' and person.account is null then
   mail:=lower(trim(p_data->>'email'));
   if mail is null or length(mail)>254 or mail!~'^[^ @]+@[^ @]+[.][^ @]+$' then raise invalid_parameter_value; end if;
   if exists(select from auth.users u where lower(to_jsonb(u)->>'email')=mail and
     (exists(select from public.business_admins b where b.user_id=u.id) or exists(select from business_private.crew c where c.account=u.id)))
     then raise unique_violation; end if;
   update business_private.crew set pending_email=mail where id=person.id;
 elsif p_data->>'operation'='recover' and person.account is not null then
   select to_jsonb(u)->>'email' into strict mail from auth.users u where u.id=person.account
     and not exists(select from public.business_admins b where b.user_id=u.id);
 else raise invalid_parameter_value;
 end if;
 return jsonb_build_object('email',mail);
end $$;
revoke all on function public.business_accounts(jsonb) from public,anon;
grant execute on function public.business_accounts(jsonb) to authenticated;
