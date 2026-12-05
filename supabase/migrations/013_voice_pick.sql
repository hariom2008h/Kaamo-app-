-- 013: voice search. Android gives up to 5 guesses of what was said ("मक्का प्रेशर", "मक्का थ्रेशर", ...).
-- voice_pick() returns the position (1-based) of the first guess where EVERY word matches some active listing
-- (same expansion as search_partners: synonyms + typos). Returns null if none does. It writes nothing, so wrong
-- guesses do not pollute search_misses. Login required.

create or replace function public.voice_pick(p_candidates text[]) returns integer
language plpgsql stable security definer set search_path = public as $$
declare
  i int; w text; toks text[]; ok boolean;
begin
  if auth.uid() is null then return null; end if;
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
