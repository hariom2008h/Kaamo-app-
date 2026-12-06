-- Adds ever_listed (any partners row, even removed) so the app can tell "never finished the provider form"
-- from "removed their listing on purpose". Applied live.
create or replace function public.my_account() returns jsonb
language sql stable security definer set search_path = public, auth as $$
  select coalesce(
    (
      select jsonb_build_object(
        'role', pr.role,
        'has_listing', exists (select 1 from public.partners p where p.user_id = pr.id and p.status is distinct from 'removed'),
        'ever_listed', exists (select 1 from public.partners p where p.user_id = pr.id),
        'name', pr.full_name,
        'email', pr.email,
        'phone', (select u.phone from auth.users u where u.id = pr.id)
      )
      from public.profiles pr
      where pr.id = auth.uid()
    ),
    jsonb_build_object('role', null, 'has_listing', false, 'ever_listed', false)
  )
$$;
revoke all on function public.my_account() from public, anon;
grant execute on function public.my_account() to authenticated;
