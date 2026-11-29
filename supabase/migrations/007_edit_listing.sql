-- Lets a service provider load their own listing to edit it (register_partner already updates it in place),
-- and stops an admin-suspended listing from being re-activated by saving an edit.

create or replace function public.get_my_partner() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'full_name', p.full_name, 'village', p.village, 'district', p.district, 'tehsil', p.tehsil, 'state', p.state,
    'village_code', p.village_code, 'category', p.category, 'sub_categories', p.sub_categories,
    'service_areas', p.service_areas, 'cev_use', p.cev_use, 'indicative_rate', p.indicative_rate,
    'rc_number', p.rc_number, 'insurance_until', p.insurance_until, 'fitness_until', p.fitness_until,
    'phone_public', p.phone_public, 'notice_language', p.notice_language, 'status', p.status,
    'latitude', p.latitude, 'longitude', p.longitude, 'extra', p.extra,
    'state_code', s.code, 'district_code', d.code, 'tehsil_code', t.code)
  from public.partners p
  left join public.lgd_villages v on v.code = p.village_code
  left join public.lgd_units t on t.kind = 'T' and t.code = v.subdistrict_code
  left join public.lgd_units d on d.kind = 'D' and d.code = t.parent
  left join public.lgd_units s on s.kind = 'S' and s.code = d.parent
  where p.user_id = auth.uid()
$$;
revoke all on function public.get_my_partner() from public, anon;
grant execute on function public.get_my_partner() to authenticated;

create or replace function public.keep_suspended() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.status = 'suspended' and new.status <> 'suspended' and auth.uid() is not null and not public.is_admin() then
    new.status := 'suspended';
  end if;
  return new;
end;
$$;
drop trigger if exists partners_keep_suspended on public.partners;
create trigger partners_keep_suspended before update on public.partners
  for each row execute function public.keep_suspended();
