-- Every real search from the app failed with HTTP 400 (SQLSTATE 21000, "DELETE requires a WHERE clause").
-- Supabase loads the `safeupdate` guard for API sessions, and search_partners() had two DELETEs without WHERE.
-- (It worked in the SQL editor, which does not load safeupdate.) Same logic as before; only `where true` added.
-- Rule for the future: every DELETE/UPDATE inside an API-callable function needs a WHERE clause.
CREATE OR REPLACE FUNCTION public.search_partners(p_query text DEFAULT NULL::text, p_lat double precision DEFAULT NULL::double precision, p_lng double precision DEFAULT NULL::double precision, p_category text DEFAULT NULL::text, p_radius_km integer DEFAULT NULL::integer, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0)
 RETURNS TABLE(id uuid, full_name text, service_category text, sub_categories text[], extra_categories text[], services_text text, village text, district text, masked_phone text, phone_verified boolean, indicative_rate text, distance_km integer, extra jsonb, is_exact boolean, matched integer, exact_count bigint, related_count bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_lat double precision := case when p_lat between -90 and 90 then p_lat end;
  v_lng double precision := case when p_lng between -180 and 180 then p_lng end;
  v_limit int := least(greatest(coalesce(p_limit, 50), 1), 50);
  v_off int := greatest(coalesce(p_offset, 0), 0);
  v_qn text := left(public.norm_text(p_query), 80);
  v_toks text[];
  v_need int;
  v_exact bigint; v_total bigint;
  v_public text[] := coalesce((select array_agg(cf ->> 'id')
                               from public.form_config f, jsonb_array_elements(f.config -> 'custom') cf
                               where f.id = 1 and coalesce((cf ->> 'show_public')::boolean, false)
                                 and coalesce((cf ->> 'enabled')::boolean, true)), '{}');
begin
  if auth.uid() is null then return; end if;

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
    and (p_category is null or p.category = p_category or p_category = any (p.extra_categories))
    and (v_need = 0 or exists (select 1 from _sp_exp e where e.terms && p.search_tokens));

  if p_radius_km is not null and v_lat is not null and v_lng is not null then
    delete from _sp_hit h where h.distance_km is not null and h.distance_km > p_radius_km;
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
