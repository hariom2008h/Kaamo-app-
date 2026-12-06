-- B-13: voice_pick() used to accept a guess when each of its words matched SOME listing, possibly
-- different ones ("मक्का" on listing A, a typo-match of "प्रेशर" on listing B), so a worse first guess could
-- beat a later guess whose words ALL match ONE listing ("मक्का थ्रेशर").
-- Now: pass 1 = first guess where one single active listing matches every word;
--      pass 2 = old behaviour (every word matches some listing) as a fallback.
-- Same signature, same grants, read-only. Idempotent; touches no data rows.

create or replace function public.voice_pick(p_candidates text[]) returns integer
language plpgsql stable security definer set search_path = public as $$
declare
  i int; w text; toks text[]; ok boolean;
begin
  if auth.uid() is null then return null; end if;

  -- pass 1: one listing that matches ALL words of the guess
  for i in 1 .. least(coalesce(array_length(p_candidates, 1), 0), 5) loop
    select coalesce(array_agg(x), '{}') into toks
      from (select distinct x from unnest(string_to_array(left(public.norm_text(p_candidates[i]), 80), ' ')) x
            where length(x) > 0 and not (x = any (public.search_stopwords())) limit 8) q;
    continue when coalesce(array_length(toks, 1), 0) = 0;
    if exists (select 1 from public.partners p
                where p.status = 'active' and p.phone_public and public.listing_is_current(p)
                  and not exists (select 1 from unnest(toks) u(tk)
                                   where not (public.expand_token(u.tk) && p.search_tokens))) then
      return i;
    end if;
  end loop;

  -- pass 2 (fallback): every word matches some active listing
  for i in 1 .. least(coalesce(array_length(p_candidates, 1), 0), 5) loop
    select coalesce(array_agg(x), '{}') into toks
      from (select distinct x from unnest(string_to_array(left(public.norm_text(p_candidates[i]), 80), ' ')) x
            where length(x) > 0 and not (x = any (public.search_stopwords())) limit 8) q;
    continue when coalesce(array_length(toks, 1), 0) = 0;
    ok := true;
    foreach w in array toks loop
      if not exists (select 1 from public.partners p
                      where p.status = 'active' and p.phone_public and public.listing_is_current(p)
                        and public.expand_token(w) && p.search_tokens) then
        ok := false; exit;
      end if;
    end loop;
    if ok then return i; end if;
  end loop;
  return null;
end $$;

revoke all on function public.voice_pick(text[]) from public, anon;
grant execute on function public.voice_pick(text[]) to authenticated;
