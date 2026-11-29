-- Returning users skip registration (my_account) and can erase their account (delete_my_account).

create table if not exists public.account_deletions (   -- anonymous count only: no id, no contact details
  id         bigint generated always as identity primary key,
  role       text,
  deleted_at timestamptz not null default now()
);
alter table public.account_deletions enable row level security;
revoke all on public.account_deletions from anon, authenticated;

-- The consent log is append-only, except while an account is being erased on the user's own request.
create or replace function public.block_mutation() returns trigger
language plpgsql as $$
begin
  if tg_op = 'DELETE' and current_setting('kaamo.erasing', true) = 'on' then return old; end if;
  raise exception 'this table is append-only';
end;
$$;

create or replace function public.my_account() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('role', pr.role,
           'has_listing', exists (select 1 from public.partners p where p.user_id = pr.id and p.status <> 'removed'))
  from public.profiles pr where pr.id = auth.uid()
$$;
revoke all on function public.my_account() from public, anon;
grant execute on function public.my_account() to authenticated;

create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
declare v_uid uuid := auth.uid(); v_role text;
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  select role into v_role from public.profiles where id = v_uid;
  perform set_config('kaamo.erasing', 'on', true);
  update public.invites set used_by = null where used_by = v_uid;
  delete from auth.users where id = v_uid;       -- cascades: profile, listing, consent log, reveal log, reports
  insert into public.account_deletions (role) values (v_role);
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
