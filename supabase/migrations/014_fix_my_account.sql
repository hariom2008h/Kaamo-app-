-- B-09: my_account() returned SQL NULL for a signed-in user with no profiles row yet, and
-- used "<>" which is NULL-unsafe. Now it always returns a JSON object and uses IS DISTINCT FROM.
-- NOTE: this keeps the LIVE definition's extra fields (name, email, phone) that migration 009 does not have.
-- Idempotent; touches no data rows.

create or replace function public.my_account() returns jsonb
language sql stable security definer set search_path = public, auth as $$
  select coalesce(
    (
      select jsonb_build_object(
        'role', pr.role,
        'has_listing', exists (
          select 1 from public.partners p
          where p.user_id = pr.id and p.status is distinct from 'removed'
        ),
        'name', pr.full_name,
        'email', pr.email,
        'phone', (select u.phone from auth.users u where u.id = pr.id)
      )
      from public.profiles pr
      where pr.id = auth.uid()
    ),
    jsonb_build_object('role', null, 'has_listing', false)
  )
$$;
revoke all on function public.my_account() from public, anon;
grant execute on function public.my_account() to authenticated;
