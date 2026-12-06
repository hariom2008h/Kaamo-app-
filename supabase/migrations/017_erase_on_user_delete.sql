-- Deleting a user from the Supabase dashboard failed with "this table is append-only" because only the
-- delete_my_account RPC set kaamo.erasing. Set it for every auth.users delete so cascades to audit tables are allowed.
create or replace function public.mark_erasing()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  perform set_config('kaamo.erasing', 'on', true);
  return old;
end $$;
revoke all on function public.mark_erasing() from public, anon, authenticated;

drop trigger if exists kaamo_mark_erasing on auth.users;
create trigger kaamo_mark_erasing before delete on auth.users
  for each row execute function public.mark_erasing();
