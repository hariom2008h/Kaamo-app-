-- 021: admin control. Area on/off (state / district / tehsil), app settings, announcement, admin list.
-- RULE (see 020): every DELETE/UPDATE inside an API-callable function needs a WHERE clause (use `where true`).

create table if not exists public.area_rules (
  kind char(1) not null check (kind in ('S','D','T')),
  code int not null,
  enabled boolean not null,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (kind, code)
);
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
alter table public.area_rules enable row level security;
alter table public.app_settings enable row level security;
-- no policies on purpose: only the SECURITY DEFINER functions below touch these tables.

-- Is this place open? Most specific rule wins (tehsil, then district, then state), else the global default.
create or replace function public.area_open(p_state int, p_district int, p_tehsil int)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select coalesce(
    (select r.enabled from public.area_rules r where r.kind = 'T' and r.code = p_tehsil),
    (select r.enabled from public.area_rules r where r.kind = 'D' and r.code = p_district),
    (select r.enabled from public.area_rules r where r.kind = 'S' and r.code = p_state),
    coalesce((select s.value #>> '{}' from public.app_settings s where s.key = 'areas_default'), 'open') <> 'closed');
$$;

-- Same, from a village code. Unknown village = follows the global default.
create or replace function public.partner_area_open(p_village_code int)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select coalesce(
    (select public.area_open(s.code, d.code, t.code)
       from public.lgd_villages v
       join public.lgd_units t on t.kind = 'T' and t.code = v.subdistrict_code
       join public.lgd_units d on d.kind = 'D' and d.code = t.parent
       join public.lgd_units s on s.kind = 'S' and s.code = d.parent
      where v.code = p_village_code),
    public.area_open(null, null, null));
$$;

-- New listing (or a changed village) in a closed area is refused.
create or replace function public.guard_partner_area() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if tg_op = 'INSERT' or old.village_code is distinct from new.village_code then
    if not public.partner_area_open(new.village_code) then
      raise exception 'area_closed' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_partner_area on public.partners;
create trigger guard_partner_area before insert or update of village_code on public.partners
  for each row execute function public.guard_partner_area();

-- ---------- admin: areas ----------
create or replace function public.admin_area_tree(p_kind text, p_parent int default null)
returns table(code int, name text, kind text, rule boolean, effective boolean, providers bigint)
language plpgsql stable security definer set search_path to 'public' as $$
#variable_conflict use_column
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if p_kind not in ('S','D','T') then raise exception 'bad_kind'; end if;
  return query
  with pc as (
    select t.code tc, d.code dc, s.code sc, count(*) n
      from public.partners p
      join public.lgd_villages v on v.code = p.village_code
      join public.lgd_units t on t.kind = 'T' and t.code = v.subdistrict_code
      join public.lgd_units d on d.kind = 'D' and d.code = t.parent
      join public.lgd_units s on s.kind = 'S' and s.code = d.parent
     where p.status in ('active','pending','paused')
     group by 1, 2, 3)
  select u.code, u.name, u.kind::text,
         (select r.enabled from public.area_rules r where r.kind = u.kind and r.code = u.code),
         public.area_open(
           case u.kind when 'S' then u.code when 'D' then u.parent
                else (select dd.parent from public.lgd_units dd where dd.kind = 'D' and dd.code = u.parent) end,
           case u.kind when 'D' then u.code when 'T' then u.parent end,
           case u.kind when 'T' then u.code end),
         coalesce((select sum(pc.n) from pc
                    where case u.kind when 'S' then pc.sc when 'D' then pc.dc else pc.tc end = u.code), 0)::bigint
    from public.lgd_units u
   where u.kind = p_kind and (p_parent is null or u.parent = p_parent)
   order by u.name;
end $$;

-- p_enabled: true = open, false = closed, null = remove my rule (inherit from above).
create or replace function public.admin_set_area_rule(p_kind text, p_code int, p_enabled boolean)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if p_kind not in ('S','D','T') then raise exception 'bad_kind'; end if;
  if not exists (select 1 from public.lgd_units u where u.kind = p_kind and u.code = p_code) then raise exception 'unknown_area'; end if;
  if p_enabled is null then
    delete from public.area_rules where kind = p_kind and code = p_code;
  else
    insert into public.area_rules (kind, code, enabled, updated_by) values (p_kind, p_code, p_enabled, auth.uid())
    on conflict (kind, code) do update set enabled = excluded.enabled, updated_at = now(), updated_by = auth.uid();
  end if;
end $$;

-- Every rule that is set, with names (for the summary list).
create or replace function public.admin_list_area_rules()
returns table(kind text, code int, name text, parent_name text, enabled boolean, updated_at timestamptz)
language plpgsql stable security definer set search_path to 'public' as $$
#variable_conflict use_column
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return query
  select r.kind::text, r.code, u.name,
         case r.kind when 'T' then (select d.name from public.lgd_units d where d.kind = 'D' and d.code = u.parent)
                     when 'D' then (select s.name from public.lgd_units s where s.kind = 'S' and s.code = u.parent) end,
         r.enabled, r.updated_at
    from public.area_rules r
    join public.lgd_units u on u.kind = r.kind and u.code = r.code
   order by r.updated_at desc;
end $$;

-- ---------- admin: settings + announcement ----------
create or replace function public.admin_get_settings() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return coalesce((select jsonb_object_agg(s.key, s.value) from public.app_settings s), '{}'::jsonb);
end $$;

create or replace function public.admin_set_setting(p_key text, p_value jsonb) returns void
language plpgsql security definer set search_path to 'public' as $$
declare n numeric;
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if p_key = 'areas_default' then
    if p_value not in ('"open"'::jsonb, '"closed"'::jsonb) then raise exception 'bad_value'; end if;
  elsif p_key in ('search_default_radius_km', 'search_max_radius_km') then
    if p_value is null or jsonb_typeof(p_value) = 'null' then
      delete from public.app_settings where key = p_key;
      return;
    end if;
    if jsonb_typeof(p_value) <> 'number' then raise exception 'bad_value'; end if;
    n := (p_value #>> '{}')::numeric;
    if n < 1 or n > 500 then raise exception 'bad_value'; end if;
  elsif p_key = 'notice' then
    if jsonb_typeof(p_value) <> 'object' then raise exception 'bad_value'; end if;
    p_value := jsonb_build_object(
      'active', coalesce((p_value ->> 'active')::boolean, false),
      'level', case when p_value ->> 'level' = 'warn' then 'warn' else 'info' end,
      'en', left(coalesce(p_value ->> 'en', ''), 300),
      'hi', left(coalesce(p_value ->> 'hi', ''), 300));
  else
    raise exception 'unknown_setting';
  end if;
  insert into public.app_settings (key, value, updated_by) values (p_key, p_value, auth.uid())
  on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = auth.uid();
end $$;

-- Read by the apps (also before login): the announcement, or null.
create or replace function public.get_app_notice() returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select case when coalesce((s.value ->> 'active')::boolean, false)
               and (coalesce(s.value ->> 'en', '') <> '' or coalesce(s.value ->> 'hi', '') <> '')
              then s.value || jsonb_build_object('updated_at', s.updated_at) end
    from public.app_settings s where s.key = 'notice';
$$;

-- ---------- admin: admins and customers ----------
create or replace function public.admin_list_admins()
returns table(mobile text, note text, added_at timestamptz, is_me boolean)
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return query select a.mobile, a.note, a.added_at, a.mobile = public.current_mobile()
                 from public.admin_mobiles a order by a.added_at;
end $$;

create or replace function public.admin_add_admin(p_mobile text, p_note text default null) returns void
language plpgsql security definer set search_path to 'public' as $$
declare m text := right(regexp_replace(coalesce(p_mobile, ''), '[^0-9]', '', 'g'), 10);
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if m !~ '^[6-9][0-9]{9}$' then raise exception 'bad_mobile'; end if;
  insert into public.admin_mobiles (mobile, note) values (m, left(nullif(trim(coalesce(p_note, '')), ''), 80))
  on conflict (mobile) do update set note = excluded.note;
end $$;

create or replace function public.admin_remove_admin(p_mobile text) returns void
language plpgsql security definer set search_path to 'public' as $$
declare m text := right(regexp_replace(coalesce(p_mobile, ''), '[^0-9]', '', 'g'), 10);
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if m = public.current_mobile() then raise exception 'cannot_remove_self'; end if;
  delete from public.admin_mobiles where mobile = m;
end $$;

create or replace function public.admin_list_customers(p_q text default null, p_limit int default 100)
returns table(id uuid, full_name text, mobile text, email text, location text, created_at timestamptz)
language plpgsql stable security definer set search_path to 'public', 'auth' as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return query
  select pr.id, pr.full_name, coalesce(pr.contact_mobile, right(regexp_replace(coalesce(u.phone, ''), '[^0-9]', '', 'g'), 10)),
         pr.email, pr.location, pr.created_at
    from public.profiles pr left join auth.users u on u.id = pr.id
   where pr.role = 'customer'
     and (nullif(trim(coalesce(p_q, '')), '') is null
          or pr.full_name ilike '%' || trim(p_q) || '%' or coalesce(pr.contact_mobile, u.phone, '') like '%' || trim(p_q) || '%')
   order by pr.created_at desc
   limit least(greatest(coalesce(p_limit, 100), 1), 200);
end $$;

-- ---------- search: closed areas are hidden, radius limits from settings ----------
create or replace function public.search_partners(p_query text default null, p_lat double precision default null, p_lng double precision default null, p_category text default null, p_radius_km integer default null, p_limit integer default 50, p_offset integer default 0)
 returns table(id uuid, full_name text, service_category text, sub_categories text[], extra_categories text[], services_text text, village text, district text, masked_phone text, phone_verified boolean, indicative_rate text, distance_km integer, extra jsonb, is_exact boolean, matched integer, exact_count bigint, related_count bigint)
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_lat double precision := case when p_lat between -90 and 90 then p_lat end;
  v_lng double precision := case when p_lng between -180 and 180 then p_lng end;
  v_limit int := least(greatest(coalesce(p_limit, 50), 1), 50);
  v_off int := greatest(coalesce(p_offset, 0), 0);
  v_qn text := left(public.norm_text(p_query), 80);
  v_toks text[];
  v_need int;
  v_exact bigint; v_total bigint;
  v_def int := (select (s.value #>> '{}')::int from public.app_settings s where s.key = 'search_default_radius_km');
  v_max int := (select (s.value #>> '{}')::int from public.app_settings s where s.key = 'search_max_radius_km');
  v_rad int;
  v_public text[] := coalesce((select array_agg(cf ->> 'id')
                               from public.form_config f, jsonb_array_elements(f.config -> 'custom') cf
                               where f.id = 1 and coalesce((cf ->> 'show_public')::boolean, false)
                                 and coalesce((cf ->> 'enabled')::boolean, true)), '{}');
begin
  if auth.uid() is null then return; end if;

  v_rad := coalesce(p_radius_km, v_def);
  if v_max is not null then v_rad := least(coalesce(v_rad, v_max), v_max); end if;

  select coalesce(array_agg(w), '{}') into v_toks
  from (select distinct w from unnest(string_to_array(v_qn, ' ')) w
        where length(w) > 0 and not (w = any (public.search_stopwords())) limit 8) q;
  v_need := coalesce(array_length(v_toks, 1), 0);

  create temp table if not exists _sp_exp (i int, terms text[]) on commit drop;
  delete from _sp_exp where true;
  for i in 1 .. v_need loop
    insert into _sp_exp values (i, public.expand_token(v_toks[i]));
  end loop;

  create temp table if not exists _sp_hit (
    id uuid, full_name text, category text, sub_categories text[], extra_categories text[], services_text text,
    village text, district text, phone text, indicative_rate text, distance_km integer, extra jsonb,
    matched integer) on commit drop;
  delete from _sp_hit where true;

  insert into _sp_hit
  select p.id, p.full_name, p.category, p.sub_categories, p.extra_categories, p.services_text, p.village, p.district,
         p.phone, p.indicative_rate,
         case when v_lat is not null and v_lng is not null and p.latitude is not null and p.longitude is not null
              then public.distance_km(v_lat, v_lng, p.latitude, p.longitude) end,
         coalesce((select jsonb_object_agg(e.key, e.value) from jsonb_each(p.extra) e where e.key = any (v_public)), '{}'::jsonb),
         case when v_need = 0 then 0
              else (select count(*)::int from _sp_exp e where e.terms && p.search_tokens) end
  from public.partners p
  where p.status = 'active' and p.phone_public and public.listing_is_current(p)
    and public.partner_area_open(p.village_code)
    and (p_category is null or p.category = p_category or p_category = any (p.extra_categories))
    and (v_need = 0 or exists (select 1 from _sp_exp e where e.terms && p.search_tokens));

  if v_rad is not null and v_lat is not null and v_lng is not null then
    delete from _sp_hit h where h.distance_km is not null and h.distance_km > v_rad;
  end if;

  select count(*) filter (where v_need = 0 or h.matched >= v_need), count(*) into v_exact, v_total from _sp_hit h;

  if v_need > 0 and v_exact = 0 and v_off = 0 and length(v_qn) >= 2 then
    if random() < 0.01 then delete from public.search_misses where last_seen < now() - interval '90 days'; end if;
    if (select count(*) from public.search_misses) < 5000 or exists (select 1 from public.search_misses where q_norm = v_qn) then
      insert into public.search_misses (q_norm) values (v_qn)
      on conflict (q_norm) do update set hits = public.search_misses.hits + 1, last_seen = now();
    end if;
  end if;

  return query
    select h.id, h.full_name, h.category, h.sub_categories, h.extra_categories, h.services_text, h.village, h.district,
           '+91 ' || left(h.phone, 2) || 'XXX XX' || right(h.phone, 3), true, h.indicative_rate,
           h.distance_km, h.extra, (v_need = 0 or h.matched >= v_need), h.matched, v_exact, v_total - v_exact
    from _sp_hit h
    order by (v_need = 0 or h.matched >= v_need) desc, h.matched desc, h.distance_km asc nulls last, h.full_name
    limit v_limit offset v_off;
end $function$;

-- ---------- grants ----------
revoke all on function public.admin_area_tree(text, int), public.admin_set_area_rule(text, int, boolean),
  public.admin_list_area_rules(), public.admin_get_settings(), public.admin_set_setting(text, jsonb),
  public.admin_list_admins(), public.admin_add_admin(text, text), public.admin_remove_admin(text),
  public.admin_list_customers(text, int) from public, anon;
grant execute on function public.admin_area_tree(text, int), public.admin_set_area_rule(text, int, boolean),
  public.admin_list_area_rules(), public.admin_get_settings(), public.admin_set_setting(text, jsonb),
  public.admin_list_admins(), public.admin_add_admin(text, text), public.admin_remove_admin(text),
  public.admin_list_customers(text, int) to authenticated;
grant execute on function public.get_app_notice() to anon, authenticated;
revoke all on function public.area_open(int, int, int), public.partner_area_open(int), public.guard_partner_area() from public, anon, authenticated;
