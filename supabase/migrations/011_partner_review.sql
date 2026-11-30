-- Applied live. New service-provider listings wait for admin review ('pending'); an invite can skip the review.
-- Statuses: active | pending | rejected | suspended | removed. Directory queries already show only 'active'.
do $$ declare c text; begin
  select conname into c from pg_constraint where conrelid = 'public.partners'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%removed%suspended%';
  if c is not null then execute format('alter table public.partners drop constraint %I', c); end if;
  alter table public.partners add constraint partners_status_check check (status in ('active','removed','suspended','pending','rejected'));
end $$;
alter table public.invites add column if not exists skip_review boolean not null default false;
-- admin_create_invite(p_name, p_mobile, p_category, p_days, p_skip_review), admin_list_invites() (+skip_review),
-- admin_set_partner_status (+pending/rejected) and admin_stats (+providers.pending) were replaced in the live database.
-- register_partner was patched in place: inserts status 'pending' (or 'active' when the invite has skip_review);
-- editing an already active listing keeps it active; a rejected/removed listing that is resubmitted goes back to 'pending'.
