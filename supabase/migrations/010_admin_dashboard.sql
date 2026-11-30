-- Admin dashboard: overview numbers, provider list, listing reports. All admin-only (is_admin()).
create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return jsonb_build_object(
    'providers', (select jsonb_build_object('total', count(*), 'active', count(*) filter (where status='active'),
        'suspended', count(*) filter (where status='suspended'), 'removed', count(*) filter (where status='removed'),
        'new7', count(*) filter (where created_at > now() - interval '7 days'),
        'new30', count(*) filter (where created_at > now() - interval '30 days'),
        'demo', count(*) filter (where is_demo)) from partners),
    'customers', (select count(*) from profiles where role = 'customer'),
    'reveals', (select jsonb_build_object('total', count(*), 'd7', count(*) filter (where created_at > now() - interval '7 days')) from contact_reveal_logs),
    'reports_open', (select count(*) from listing_reports where status = 'open'),
    'invites_active', (select count(*) from invites where status = 'active' and expires_at > now()),
    'deletions', (select count(*) from account_deletions),
    'by_category', coalesce((select jsonb_agg(x order by (x->>'n')::int desc) from (
        select jsonb_build_object('category', category, 'n', count(*)) x from partners where status='active' group by category) s), '[]'::jsonb),
    'by_district', coalesce((select jsonb_agg(x order by (x->>'n')::int desc) from (
        select jsonb_build_object('district', district, 'n', count(*)) x from partners where status='active' and coalesce(district,'')<>'' group by district limit 8) s), '[]'::jsonb)
  );
end $$;

create or replace function public.admin_list_partners(p_q text default null, p_status text default null, p_limit int default 100)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return coalesce((select jsonb_agg(to_jsonb(r)) from (
    select id, full_name, category, village, district, phone, status, is_demo, created_at
    from partners
    where (p_status is null or status = p_status)
      and (coalesce(p_q,'') = '' or full_name ilike '%'||p_q||'%' or phone like '%'||p_q||'%' or village ilike '%'||p_q||'%' or district ilike '%'||p_q||'%')
    order by created_at desc limit least(greatest(p_limit,1),200)) r), '[]'::jsonb);
end $$;

create or replace function public.admin_set_partner_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if p_status not in ('active','suspended','removed') then raise exception 'bad_status'; end if;
  update partners set status = p_status, updated_at = now() where id = p_id;
end $$;

create or replace function public.admin_list_reports() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return coalesce((select jsonb_agg(to_jsonb(r)) from (
    select l.id, l.partner_id, p.full_name as partner_name, p.category, l.reason, l.details, l.status, l.created_at
    from listing_reports l left join partners p on p.id = l.partner_id
    order by (l.status = 'resolved'), l.created_at desc limit 100) r), '[]'::jsonb);
end $$;

create or replace function public.admin_set_report_status(p_id bigint, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if p_status not in ('open','acknowledged','resolved') then raise exception 'bad_status'; end if;
  update listing_reports set status = p_status where id = p_id;
end $$;

revoke all on function public.admin_stats(), public.admin_list_partners(text,text,int), public.admin_set_partner_status(uuid,text),
  public.admin_list_reports(), public.admin_set_report_status(bigint,text) from public, anon;
grant execute on function public.admin_stats(), public.admin_list_partners(text,text,int), public.admin_set_partner_status(uuid,text),
  public.admin_list_reports(), public.admin_set_report_status(bigint,text) to authenticated;
