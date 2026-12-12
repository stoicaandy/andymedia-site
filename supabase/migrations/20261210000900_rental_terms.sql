alter table public.business_company add column rental_terms text not null default '' check(length(rental_terms)<=4000);
grant insert(rental_terms),update(rental_terms) on public.business_company to authenticated;
alter table public.business_rates drop constraint business_rates_billing_unit_check;
alter table public.business_rates add constraint business_rates_billing_unit_check
  check (billing_unit in ('bucată','pereche','set','case','sistem','m²','m','prestație','zi','oră','eveniment','km','fix'));
