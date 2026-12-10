-- 022: place lists also say whether Kaamo is open in each place, so the app can warn early
-- (while the user picks state / district / block) instead of only when the listing is saved.
-- Same rule as listing: most specific rule wins (block > district > state), else the default.
drop function if exists public.geo_units(text, integer);
create function public.geo_units(p_kind text, p_parent integer default 0)
returns table (code integer, name text, open boolean)
language sql stable security definer set search_path = public as $$
  select u.code, u.name,
    case u.kind
      when 'S' then public.area_open(u.code, null, null)
      when 'D' then public.area_open(u.parent, u.code, null)
      else public.area_open(
        (select d.parent from public.lgd_units d where d.kind = 'D' and d.code = u.parent), u.parent, u.code)
    end
  from public.lgd_units u
  where auth.uid() is not null and p_kind in ('S','D','T') and u.kind = p_kind
    and u.parent = case when p_kind = 'S' then 0 else coalesce(p_parent, -1) end
  order by u.name;
$$;
revoke all on function public.geo_units(text, integer) from public, anon;
grant execute on function public.geo_units(text, integer) to authenticated, service_role;
