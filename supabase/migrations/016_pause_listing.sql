-- Owner decision: providers can pause/resume their own listing.
-- 'paused' is separate from 'suspended' (set by admin), so a provider can never undo an admin suspension.
alter table public.partners drop constraint partners_status_check;
alter table public.partners add constraint partners_status_check
  check (status = any (array['active','removed','suspended','pending','rejected','paused']));

create or replace function public.set_listing_paused(p_paused boolean)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if p_paused then
    update public.partners set status = 'paused', updated_at = now() where user_id = auth.uid() and status = 'active';
  else
    update public.partners set status = 'active', updated_at = now() where user_id = auth.uid() and status = 'paused';
  end if;
end $$;
revoke all on function public.set_listing_paused(boolean) from public, anon;
grant execute on function public.set_listing_paused(boolean) to authenticated;

create or replace function public.admin_set_partner_status(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if p_status not in ('active','suspended','removed','pending','rejected','paused') then raise exception 'bad_status'; end if;
  update partners set status = p_status, updated_at = now() where id = p_id;
end $$;
