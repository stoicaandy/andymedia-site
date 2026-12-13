-- Leave 1..51 available for the historical catalog, without importing any rows.
begin;
do $$
declare
  body text := pg_get_functiondef('business_private.business_logistics(text,jsonb)'::regprocedure);
  old_expression text := 'greatest(29,coalesce(max(inventory_number),0))+1';
begin
  if position(old_expression in body)=0 then raise exception 'Unexpected inventory allocator'; end if;
  execute replace(body,old_expression,'greatest(51,coalesce(max(inventory_number),0))+1');
end;
$$;
commit;
