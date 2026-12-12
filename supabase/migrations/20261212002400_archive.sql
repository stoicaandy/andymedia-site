-- Search immutable metadata only. Never return the PDF bytes in a listing.
create function public.business_archive(p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 first_day timestamptz:=nullif(p_data->>'from','')::date::timestamp at time zone 'Europe/Bucharest';
 end_day timestamptz:=(nullif(p_data->>'to','')::date+1)::timestamp at time zone 'Europe/Bucharest';
 page_no int:=greatest(1,least(1000000,coalesce((p_data->>'page')::int,1)));
begin
 if not coalesce(public.business_is_admin(),false) then raise insufficient_privilege; end if;
 return (
 with docs as (
   select d.id,'logistics' as kind,d.created_at,coalesce(d.snapshot->>'title','Document logistic') as title,
     d.number::text as number,coalesce(d.snapshot->>'project',split_part(d.snapshot->>'context',E'\n',1),'') as project,
     coalesce(d.snapshot->>'beneficiary','') as beneficiary,coalesce(d.snapshot->>'reference','') as reference
     from business_private.logistics_documents d
   union all select q.quote_id,'quote',q.completed_at,'Ofertă',coalesce(q.snapshot->>'number',''),
     coalesce(q.snapshot->>'event',''),coalesce(q.snapshot#>>'{client,name}',''),'' from business_private.quote_documents q where q.pdf is not null
   union all select r.id,'rates',r.created_at,'Listă de tarife',r.reference_year::text,'','','' from business_private.rate_list_documents r
 ), matches as (
    select * from docs d where (first_day is null or d.created_at>=first_day) and (end_day is null or d.created_at<end_day)
    and (nullif(p_data->>'kind','') is null or d.kind=p_data->>'kind' or (d.kind='logistics' and d.title=p_data->>'kind'))
    and strpos(lower(d.number||' '||d.reference||' '||d.id::text),lower(coalesce(p_data->>'number','')))>0
    and strpos(lower(d.project),lower(coalesce(p_data->>'project','')))>0
    and strpos(lower(d.beneficiary),lower(coalesce(p_data->>'beneficiary','')))>0
    and strpos(lower(concat_ws(' ',d.title,d.reference,d.number,d.project,d.beneficiary,d.id)),lower(coalesce(p_data->>'q','')))>0
 )
 select jsonb_build_object('total',(select count(*) from matches),'documents',coalesce((select jsonb_agg(r) from
    (select * from matches order by created_at desc,id desc limit 20 offset (page_no-1)*20) r),'[]'::jsonb))
 );
end $$;
revoke all on function public.business_archive(jsonb) from public,anon;
grant execute on function public.business_archive(jsonb) to authenticated;
