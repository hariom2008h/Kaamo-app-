-- 012: Search phase 1 (no AI). Safe to re-run.
--  * partners gets extra_categories + services_text (a provider can offer many services, free text)
--  * norm_text(): one spelling for Hindi/Hinglish text (nukta, chandrabindu, long vowels, punctuation)
--  * search_synonyms: approved word groups (makka = makki = corn = maize ...). Only an admin adds to it.
--  * search_partners(): login required, exact matches first, then ALWAYS the "related" ones, by distance only
--    (no ranking by reviews or payment). Typo tolerance with levenshtein (fuzzystrmatch).
--  * search_misses: anonymous counter of searches that found nothing exact (no user id, auto-purged)
--  * admin_list_misses / admin_add_synonym / admin_dismiss_miss / admin_list_synonyms
-- register_partner and get_my_partner are NOT replaced; the new fields are saved with set_my_search_info().

create extension if not exists fuzzystrmatch with schema extensions;

alter table public.partners
  add column if not exists extra_categories text[] not null default '{}',
  add column if not exists services_text    text,
  add column if not exists search_tokens    text[] not null default '{}';
create index if not exists partners_search_tokens_idx on public.partners using gin (search_tokens);

-- ---------------------------------------------------------------- normalisation

create or replace function public.norm_text(p text) returns text
language sql immutable set search_path = public as $$
  -- drop zero-width chars + nukta; chandrabindu -> anusvara; long -> short vowels; precomposed nukta letters -> base letters
  select btrim(regexp_replace(
           translate(
             regexp_replace(lower(coalesce(p, '')), '[\u200b-\u200d\ufeff\u093c]', '', 'g'),
             U&'\0901\0940\0942\0908\090A\0958\0959\095A\095B\095C\095D\095E\095F',
             U&'\0902\093F\0941\0907\0909\0915\0916\0917\091C\0921\0922\092B\092F'),
           '[^a-z0-9\u0900-\u097f]+', ' ', 'g'), ' ');
$$;

create or replace function public.norm_tokens(p text) returns text[]
language sql immutable set search_path = public as $$
  select coalesce(array_agg(distinct w) filter (where length(w) > 0), '{}')
  from unnest(string_to_array(public.norm_text(p), ' ')) w;
$$;

-- ---------------------------------------------------------------- synonyms

create table if not exists public.search_synonyms (
  term       text primary key,            -- already normalised, one word
  group_key  text not null,
  status     text not null default 'approved' check (status in ('approved', 'rejected')),
  source     text not null default 'seed' check (source in ('seed', 'admin')),
  created_at timestamptz not null default now()
);
create index if not exists search_synonyms_group_idx on public.search_synonyms (group_key);

create table if not exists public.search_vocab (       -- every word that appears in a listing (for typo matching)
  tok text primary key
);

create table if not exists public.search_misses (      -- no user id on purpose
  q_norm     text primary key,
  hits       integer not null default 1,
  first_seen timestamptz not null default now(),
  last_seen  timestamptz not null default now()
);
create index if not exists search_misses_seen_idx on public.search_misses (last_seen);

alter table public.search_synonyms enable row level security;
alter table public.search_vocab     enable row level security;
alter table public.search_misses    enable row level security;
revoke all on public.search_synonyms, public.search_vocab, public.search_misses from anon, authenticated;

-- words that carry no meaning in a search ("chahiye", "near me" ...)
create or replace function public.search_stopwords() returns text[]
language sql immutable as $$
  select array['के','की','का','को','में','से','वाला','वाले','वाली','चाहिए','चाहिये','चहिए','है','हैं','मुझे','एक','पास','नजदीक',
               'आसपास','ke','ki','ka','ko','me','mein','se','wala','wale','wali','chahiye','chahie','chaiye','hai','hain','mujhe',
               'ek','near','nearby','nazdik','paas','for','in','the','a','of','and','aur','और','या','ya'];
$$;

-- ---------------------------------------------------------------- what text describes a listing

create or replace function public.partner_search_text(p public.partners) returns text
language plpgsql stable security definer set search_path = public as $$
declare
  v_cfg jsonb := (select config from public.form_config where id = 1);
  t text := '';
  code text;
  c jsonb; s jsonb; sub text;
begin
  foreach code in array (array[p.category] || coalesce(p.extra_categories, '{}')) loop
    select x into c from jsonb_array_elements(coalesce(v_cfg -> 'categories', '[]'::jsonb)) x where x ->> 'code' = code limit 1;
    if c is null then t := t || ' ' || code; continue; end if;
    t := t || ' ' || code || ' ' || coalesce(c ->> 'label_en', '') || ' ' || coalesce(c ->> 'label_hi', '')
           || ' ' || coalesce(c ->> 'group_en', '') || ' ' || coalesce(c ->> 'group_hi', '')
           || ' ' || coalesce((select string_agg(k, ' ') from jsonb_array_elements_text(coalesce(c -> 'keywords', '[]'::jsonb)) k), '');
  end loop;
  -- chosen sub-categories (stored by English name) with their Hindi name and keywords
  foreach sub in array coalesce(p.sub_categories, '{}') loop
    t := t || ' ' || sub;
    select x into s from jsonb_array_elements(coalesce(v_cfg -> 'categories', '[]'::jsonb)) cc,
                         jsonb_array_elements(coalesce(cc -> 'subs', '[]'::jsonb)) x
     where x ->> 'en' = sub limit 1;
    if s is not null then
      t := t || ' ' || coalesce(s ->> 'hi', '')
             || ' ' || coalesce((select string_agg(k, ' ') from jsonb_array_elements_text(coalesce(s -> 'keywords', '[]'::jsonb)) k), '');
    end if;
  end loop;
  return t || ' ' || coalesce(p.services_text, '');
end $$;

create or replace function public.partners_set_search_tokens() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.search_tokens := public.norm_tokens(public.partner_search_text(new));
  insert into public.search_vocab (tok) select unnest(new.search_tokens) on conflict do nothing;
  return new;
end $$;
drop trigger if exists partners_search_tokens on public.partners;
create trigger partners_search_tokens before insert or update of category, sub_categories, extra_categories, services_text
  on public.partners for each row execute function public.partners_set_search_tokens();

create or replace function public.reindex_search() returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.partners set category = category;   -- naming a column in SET makes the UPDATE OF trigger run for every row
end $$;
revoke all on function public.reindex_search() from public, anon, authenticated;

-- config changed (categories / keywords) -> rebuild
create or replace function public.form_config_reindex() returns trigger
language plpgsql security definer set search_path = public as $$
begin perform public.reindex_search(); return null; end $$;
drop trigger if exists form_config_reindex on public.form_config;
create trigger form_config_reindex after update on public.form_config
  for each statement execute function public.form_config_reindex();

-- ---------------------------------------------------------------- provider edits their own search info

create or replace function public.get_my_search_info() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('extra_categories', p.extra_categories, 'services_text', coalesce(p.services_text, ''))
  from public.partners p where p.user_id = auth.uid();
$$;

create or replace function public.set_my_search_info(p_extra_categories text[], p_services_text text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_primary text;
  v_extra text[] := '{}';
  v_text text := nullif(btrim(coalesce(p_services_text, '')), '');
  code text;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select category into v_primary from public.partners where user_id = auth.uid();
  if not found then raise exception 'no_listing'; end if;

  foreach code in array coalesce(p_extra_categories, '{}') loop
    continue when code = v_primary or code = any (v_extra);
    if public.config_category(code) is null or coalesce((public.config_category(code) ->> 'enabled')::boolean, true) = false then
      raise exception 'bad_category';
    end if;
    v_extra := v_extra || code;
  end loop;
  if coalesce(array_length(v_extra, 1), 0) > 8 then raise exception 'too_many_categories'; end if;
  if v_text is not null and length(v_text) > 300 then raise exception 'services_too_long'; end if;
  if public.has_prohibited_term(coalesce(v_text, '') || ' ' || array_to_string(v_extra, ' ')) then
    raise exception 'prohibited_term';
  end if;

  update public.partners set extra_categories = v_extra, services_text = v_text, updated_at = now()
  where user_id = auth.uid();
end $$;

revoke all on function public.get_my_search_info(), public.set_my_search_info(text[], text) from public, anon;
grant execute on function public.get_my_search_info(), public.set_my_search_info(text[], text) to authenticated;

-- ---------------------------------------------------------------- expand a query word

-- word -> every spelling we should accept: itself, same-group synonyms, and (for typos) near words from the
-- vocabulary / synonym list and their groups. Fuzzy only for words of 4+ characters.
create or replace function public.expand_token(p_tok text) returns text[]
language plpgsql stable security definer set search_path = public, extensions as $$
declare
  n int := char_length(p_tok);
  maxd int := case when n >= 7 then 2 when n >= 4 then 1 else 0 end;
  v_terms text[] := array[p_tok];
  v_near text[];
begin
  if maxd > 0 then
    select coalesce(array_agg(w), '{}') into v_near from (
      select tok as w from public.search_vocab
       where abs(char_length(tok) - n) <= maxd and levenshtein(tok, p_tok) <= maxd
      union
      select term from public.search_synonyms
       where status = 'approved' and abs(char_length(term) - n) <= maxd and levenshtein(term, p_tok) <= maxd
    ) q;
    v_terms := v_terms || v_near;
  end if;
  return (select coalesce(array_agg(distinct x), '{}') from (
            select unnest(v_terms) x
            union
            select s2.term from public.search_synonyms s1
              join public.search_synonyms s2 on s2.group_key = s1.group_key and s2.status = 'approved'
             where s1.status = 'approved' and s1.term = any (v_terms)) u);
end $$;
revoke all on function public.expand_token(text) from public, anon, authenticated;

-- ---------------------------------------------------------------- search

drop function if exists public.search_partners(text, double precision, double precision, text, integer, integer, integer);

create or replace function public.search_partners(
  p_query text default null, p_lat double precision default null, p_lng double precision default null,
  p_category text default null, p_radius_km integer default null, p_limit integer default 50, p_offset integer default 0)
returns table (
  id uuid, full_name text, service_category text, sub_categories text[], extra_categories text[], services_text text,
  village text, district text, masked_phone text, phone_verified boolean, indicative_rate text,
  distance_km integer, extra jsonb, is_exact boolean, matched integer, exact_count bigint, related_count bigint)
language plpgsql security definer set search_path = public as $$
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
  delete from _sp_exp;
  for i in 1 .. v_need loop
    insert into _sp_exp values (i, public.expand_token(v_toks[i]));
  end loop;

  create temp table if not exists _sp_hit (
    id uuid, full_name text, category text, sub_categories text[], extra_categories text[], services_text text,
    village text, district text, phone text, indicative_rate text, distance_km integer, extra jsonb,
    matched integer) on commit drop;
  delete from _sp_hit;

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

  -- anonymous miss counter: a real search that found no exact match (first page only)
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
end $$;

revoke all on function public.search_partners(text, double precision, double precision, text, integer, integer, integer) from public, anon;
grant execute on function public.search_partners(text, double precision, double precision, text, integer, integer, integer) to authenticated;

-- ---------------------------------------------------------------- admin: misses and synonyms

create or replace function public.admin_list_misses(p_limit integer default 50) returns jsonb
language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return coalesce((select jsonb_agg(r order by (r ->> 'hits')::int desc, r ->> 'last_seen' desc) from (
    select jsonb_build_object(
      'q', m.q_norm, 'hits', m.hits, 'last_seen', m.last_seen,
      'suggestions', coalesce((
        select jsonb_agg(jsonb_build_object('word', w, 'near', n.term, 'group', n.group_key))
        from unnest(string_to_array(m.q_norm, ' ')) w
        cross join lateral (
          select s.term, s.group_key from public.search_synonyms s
           where s.status = 'approved' and w <> s.term and char_length(w) >= 4
             and abs(char_length(s.term) - char_length(w)) <= 2
             and levenshtein(s.term, w) <= case when char_length(w) >= 7 then 2 else 1 end
             and not exists (select 1 from public.search_synonyms x where x.term = w)
           order by levenshtein(s.term, w) limit 1) n
        where not (w = any (public.search_stopwords()))), '[]'::jsonb)) r
    from public.search_misses m order by m.hits desc, m.last_seen desc limit least(greatest(p_limit, 1), 200)) q), '[]'::jsonb);
end $$;

-- p_like_term: an existing word whose group the new word joins. Without it a brand new group is made.
create or replace function public.admin_add_synonym(p_term text, p_like_term text default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  t text := public.norm_text(p_term);
  l text := public.norm_text(p_like_term);
  g text;
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if t = '' or t like '% %' or char_length(t) > 30 then raise exception 'bad_term'; end if;
  if public.has_prohibited_term(t) then raise exception 'prohibited_term'; end if;
  if l <> '' then
    select group_key into g from public.search_synonyms where term = l and status = 'approved';
    if g is null then raise exception 'unknown_like_term'; end if;
  else
    g := 'g_' || t;
  end if;
  insert into public.search_synonyms (term, group_key, status, source) values (t, g, 'approved', 'admin')
  on conflict (term) do update set group_key = excluded.group_key, status = 'approved', source = 'admin';
  delete from public.search_misses where position(t in q_norm) > 0;
end $$;

create or replace function public.admin_dismiss_miss(p_q text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  delete from public.search_misses where q_norm = public.norm_text(p_q);
end $$;

create or replace function public.admin_list_synonyms(p_q text default null, p_limit integer default 200) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return coalesce((select jsonb_agg(r) from (
    select group_key as "group", array_agg(term order by term) as terms
    from public.search_synonyms
    where status = 'approved' and (coalesce(p_q, '') = '' or term like '%' || public.norm_text(p_q) || '%' or group_key like '%' || lower(p_q) || '%')
    group by group_key order by group_key limit least(greatest(p_limit, 1), 500)) r), '[]'::jsonb);
end $$;

revoke all on function public.admin_list_misses(integer), public.admin_add_synonym(text, text),
  public.admin_dismiss_miss(text), public.admin_list_synonyms(text, integer) from public, anon;
grant execute on function public.admin_list_misses(integer), public.admin_add_synonym(text, text),
  public.admin_dismiss_miss(text), public.admin_list_synonyms(text, integer) to authenticated;

-- ---------------------------------------------------------------- seed: one row per group, terms are normalised
-- Spellings people really type: Devanagari, Hinglish, English. Edit freely in the admin screen later.

insert into public.search_synonyms (term, group_key, source)
select public.norm_text(t), g.k, 'seed'
from (values
 ('maize',     'मक्का मक्की मकई मका makka makki makai maka corn maize भुट्टा bhutta'),
 ('wheat',     'गेहूं गेहूँ गेंहू गेहु गेहुं gehu gehun gehoon wheat कनक kanak'),
 ('paddy',     'धान चावल dhaan dhan paddy rice'),
 ('mustard',   'सरसों सरसो sarson mustard'),
 ('soybean',   'सोयाबीन soyabean soybean'),
 ('thresher',  'थ्रेशर थ्रेसर थ्रैशर थ्रेशर thresher thrasher thresar thrashar मड़ाई मढ़ाई madai मड़ाइ'),
 ('harvester', 'हार्वेस्टर हार्वेस्टर कंबाइन कम्बाइन combine harvester कटाई katai kataai कटर'),
 ('jcb',       'जेसीबी जेसिबी जेसीबि jcb jsb जेसीवी backhoe बैकहो loader लोडर'),
 ('excavator', 'पोकलेन पोकलैन poclain poklen pokland excavator एक्सकेवेटर एक्सावेटर पोकलिन'),
 ('earthmover','अर्थमूवर earthmover earthmoving मिट्टीखुदाई'),
 ('khudai',    'खुदाई khudai khudayi digging dig excavation खोदाई खोदना'),
 ('foundation','नींव नीव नीँव neev niv foundation फाउंडेशन फाउन्डेशन बुनियाद buniyad'),
 ('drain',     'नाली नाला नाले naali nali nala drain ड्रेन drainage'),
 ('leveling',  'समतलीकरण लेवलिंग leveling levelling समतल samtal'),
 ('demolition','तोड़फोड़ तोडफोड todfod demolition तोड़ना'),
 ('tractor',   'ट्रैक्टर ट्रेक्टर ट्रक्टर टैक्टर tractor tractar tractr'),
 ('trolley',   'ट्रॉली ट्राली ट्रोली trolley trali troli'),
 ('cultivator','कल्टीवेटर कल्टिवेटर cultivator कल्टी kalti'),
 ('rotavator', 'रोटावेटर रोटावेटर रोटावेटर rotavator rotavater रोटोवेटर रोटावीटर'),
 ('plough',    'हल जुताई जोताई jotai jutai plough plow जुताइ हैरो harrow'),
 ('seeder',    'सीडड्रिल बुवाई बुआई buwai seeddrill seeder planter बीज'),
 ('sprayer',   'स्प्रेयर sprayer छिड़काव chhidkav spray स्प्रे'),
 ('water_tanker','टैंकर टेंकर tanker tankar'),
 ('plumber',   'प्लंबर प्लम्बर प्लमबर plumber plumbar plumbr नल nal plumbing पाइपफिटर'),
 ('leakage',   'लीकेज लीक leak leakage रिसाव risav टपकना'),
 ('pipe',      'पाइप pipe pipeline पाइपलाइन'),
 ('bathroom',  'बाथरूम bathroom टॉयलेट toilet शौचालय'),
 ('water_tank','टंकी tanki tank टैंक'),
 ('electrician','इलेक्ट्रीशियन इलेक्ट्रिशियन इलेक्ट्रीशन electrician electrisian electrician बिजली bijli lineman लाइनमैन'),
 ('wiring',    'वायरिंग wiring wireing तार'),
 ('inverter',  'इन्वर्टर इन्वर्टर inverter ups यूपीएस बैटरी battery'),
 ('fan_light', 'पंखा pankha fan लाइट light बल्ब bulb'),
 ('borewell',  'बोरवेल बोर borewell borwell bore बोरिंग boring ट्यूबवेल tubewell नलकूप ट्यूबवैल हैंडपंप handpump'),
 ('pump_motor','मोटर motor पंप pump सबमर्सिबल submersible सबमर्सिबल मोटरपंप'),
 ('flushing',  'फ्लशिंग flushing'),
 ('labour',    'मज़दूर मजदूर मजूर mazdoor majdoor mazdur labour labor labourer लेबर dihadi दिहाड़ी'),
 ('mason',     'राजमिस्त्री राजमिस्री rajmistri rajmistry mason मेसन'),
 ('painter',   'पेंटर पेन्टर painter पेंट paint रंगाई पुताई putai पुताइ'),
 ('carpenter', 'बढ़ई बढई बड़ई barhai badhai carpenter कारपेंटर कारपेन्टर'),
 ('tiles',     'टाइल्स टाइल tiles tile टाईल'),
 ('welder',    'वेल्डर वेल्डिंग welder welding वैल्डिंग'),
 ('transport', 'ट्रांसपोर्ट ट्रान्सपोर्ट transport ट्रक truck lorry ट्रेलर trailer ढुलाई dhulai गाड़ी gadi'),
 ('hydra',     'हाइड्रा hydra क्रेन crane')
) g(k, words),
lateral unnest(string_to_array(g.words, ' ')) t
where t <> ''
on conflict (term) do nothing;

-- fill the vocabulary and the listing tokens for rows that already exist
select public.reindex_search();

-- internal helpers: not callable from the API
alter function public.search_stopwords() set search_path = public;
revoke all on function public.form_config_reindex(), public.partners_set_search_tokens(),
  public.partner_search_text(public.partners), public.search_stopwords() from public, anon, authenticated;
