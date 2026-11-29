-- Work-type groups and search keywords; more work types allowed (up to 300).
-- Admin-entered search words for a work type or sub-type (up to 20, each 1..40 characters).
create or replace function public.clean_keywords(j jsonb) returns jsonb
language sql immutable set search_path = public as $$
  select coalesce(jsonb_agg(w), '[]'::jsonb) from (
    select distinct trim(x) as w from jsonb_array_elements_text(case when jsonb_typeof(j) = 'array' then j else '[]'::jsonb end) x
    where length(trim(x)) between 1 and 40 limit 20) q
$$;

create or replace function public.admin_save_form_config(p_config jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare
  c jsonb; s jsonb; cf jsonb; o jsonb; f jsonb; k text;
  v_codes text[] := '{}'; v_ids text[] := '{}'; v_text text := '';
  v_cats jsonb := '[]'; v_fields jsonb := '{}'; v_custom jsonb := '[]'; v_subs jsonb; v_opts jsonb; v_cc jsonb;
  v_code text; v_enabled int := 0; v_veh boolean; v_fit boolean; v_ver int; v_pol jsonb; v_cfg jsonb;
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if p_config is null or length(p_config::text) > 400000 then raise exception 'bad_config'; end if;
  if jsonb_typeof(p_config -> 'categories') <> 'array' or jsonb_array_length(p_config -> 'categories') not between 1 and 300 then
    raise exception 'bad_categories';
  end if;

  for c in select * from jsonb_array_elements(p_config -> 'categories') loop
    v_code := c ->> 'code';
    if coalesce(v_code, '') !~ '^[a-z][a-z0-9_]{1,29}$' then raise exception 'bad_code'; end if;
    if v_code = any(v_codes) then raise exception 'duplicate_code'; end if;
    v_codes := v_codes || v_code;
    if length(trim(coalesce(c ->> 'label_en', ''))) not between 1 and 60 then raise exception 'bad_label'; end if;
    v_subs := '[]';
    if jsonb_typeof(c -> 'subs') = 'array' then
      if jsonb_array_length(c -> 'subs') > 30 then raise exception 'too_many_subs'; end if;
      for s in select * from jsonb_array_elements(c -> 'subs') loop
        if length(trim(coalesce(s ->> 'en', ''))) not between 1 and 60 then raise exception 'bad_sub'; end if;
        v_subs := v_subs || jsonb_build_object('en', trim(s ->> 'en'),
                    'hi', left(coalesce(nullif(trim(s ->> 'hi'), ''), trim(s ->> 'en')), 60),
                    'keywords', public.clean_keywords(s -> 'keywords'));
        v_text := v_text || ' ' || (s ->> 'en') || ' ' || coalesce(s ->> 'hi', '') || ' ' || public.clean_keywords(s -> 'keywords')::text;
      end loop;
    end if;
    v_fit := v_code in ('borewell', 'jcb', 'transport') or coalesce((c ->> 'fitness')::boolean, false);
    v_veh := v_fit or v_code in ('tractor') or coalesce((c ->> 'vehicle')::boolean, false);
    v_cats := v_cats || jsonb_build_object(
      'code', v_code, 'label_en', trim(c ->> 'label_en'),
      'label_hi', left(coalesce(nullif(trim(c ->> 'label_hi'), ''), trim(c ->> 'label_en')), 60),
      'enabled', coalesce((c ->> 'enabled')::boolean, true),
      'group_en', left(coalesce(trim(c ->> 'group_en'), ''), 40), 'group_hi', left(coalesce(trim(c ->> 'group_hi'), ''), 40),
      'keywords', public.clean_keywords(c -> 'keywords'),
      'vehicle', v_veh, 'fitness', v_fit,
      'cev', (v_code = 'jcb'),
      'subs', v_subs);
    if coalesce((c ->> 'enabled')::boolean, true) then v_enabled := v_enabled + 1; end if;
    v_text := v_text || ' ' || (c ->> 'label_en') || ' ' || coalesce(c ->> 'label_hi', '') || ' ' || coalesce(c ->> 'group_en', '') || ' ' || coalesce(c ->> 'group_hi', '') || ' ' || public.clean_keywords(c -> 'keywords')::text;
  end loop;
  if v_enabled = 0 then raise exception 'no_enabled_category'; end if;

  foreach k in array array['village', 'district', 'areas', 'rate', 'gps', 'rc', 'insurance', 'fitness'] loop
    f := coalesce(p_config -> 'fields' -> k, '{}'::jsonb);
    v_fields := v_fields || jsonb_build_object(k, jsonb_build_object(
      'enabled',  k in ('rc', 'insurance', 'fitness') or coalesce((f ->> 'enabled')::boolean, true),
      'required', k in ('rc', 'insurance', 'fitness')
                  or (coalesce((f ->> 'enabled')::boolean, true) and coalesce((f ->> 'required')::boolean, false)),
      'label_en', left(coalesce(f ->> 'label_en', ''), 80),
      'label_hi', left(coalesce(f ->> 'label_hi', ''), 80)));
    v_text := v_text || ' ' || coalesce(f ->> 'label_en', '') || ' ' || coalesce(f ->> 'label_hi', '');
  end loop;

  if jsonb_typeof(p_config -> 'custom') = 'array' then
    if jsonb_array_length(p_config -> 'custom') > 20 then raise exception 'too_many_custom'; end if;
    for cf in select * from jsonb_array_elements(p_config -> 'custom') loop
      if coalesce(cf ->> 'id', '') !~ '^[a-z][a-z0-9_]{1,29}$' then raise exception 'bad_field_id'; end if;
      if (cf ->> 'id') = any(v_ids) then raise exception 'duplicate_field_id'; end if;
      v_ids := v_ids || (cf ->> 'id');
      if coalesce(cf ->> 'type', '') not in ('text', 'number', 'select', 'yesno') then raise exception 'bad_field_type'; end if;
      if length(trim(coalesce(cf ->> 'label_en', ''))) not between 1 and 80 then raise exception 'bad_label'; end if;
      v_opts := '[]';
      if cf ->> 'type' = 'select' then
        if jsonb_typeof(cf -> 'options') <> 'array' or jsonb_array_length(cf -> 'options') not between 2 and 20 then
          raise exception 'bad_options';
        end if;
        for o in select * from jsonb_array_elements(cf -> 'options') loop
          if length(trim(coalesce(o ->> 'en', ''))) not between 1 and 60 then raise exception 'bad_options'; end if;
          v_opts := v_opts || jsonb_build_object('en', trim(o ->> 'en'),
                      'hi', left(coalesce(nullif(trim(o ->> 'hi'), ''), trim(o ->> 'en')), 60));
          v_text := v_text || ' ' || (o ->> 'en') || ' ' || coalesce(o ->> 'hi', '');
        end loop;
      end if;
      v_cc := '["*"]';
      if jsonb_typeof(cf -> 'categories') = 'array' and jsonb_array_length(cf -> 'categories') > 0 then
        v_cc := cf -> 'categories';
        for k in select jsonb_array_elements_text(v_cc) loop
          if k <> '*' and not (k = any(v_codes)) then raise exception 'bad_field_category'; end if;
        end loop;
      end if;
      v_custom := v_custom || jsonb_build_object(
        'id', cf ->> 'id', 'type', cf ->> 'type', 'label_en', trim(cf ->> 'label_en'),
        'label_hi', left(coalesce(nullif(trim(cf ->> 'label_hi'), ''), trim(cf ->> 'label_en')), 80),
        'required', coalesce((cf ->> 'required')::boolean, false),
        'enabled', coalesce((cf ->> 'enabled')::boolean, true),
        'show_public', coalesce((cf ->> 'show_public')::boolean, false),
        'options', v_opts, 'categories', v_cc);
      v_text := v_text || ' ' || (cf ->> 'label_en') || ' ' || coalesce(cf ->> 'label_hi', '');
    end loop;
  end if;

  v_pol := coalesce(p_config -> 'policy', '{}'::jsonb);
  if length(trim(coalesce(v_pol ->> 'version', ''))) not between 1 and 30 then raise exception 'bad_policy_version'; end if;
  v_pol := jsonb_build_object('version', trim(v_pol ->> 'version'),
             'summary_en', left(coalesce(v_pol ->> 'summary_en', ''), 2000),
             'summary_hi', left(coalesce(v_pol ->> 'summary_hi', ''), 2000));

  if public.has_prohibited_term(v_text) then raise exception 'prohibited_term'; end if;

  v_cfg := jsonb_build_object('categories', v_cats, 'fields', v_fields, 'custom', v_custom, 'policy', v_pol,
             'registration', jsonb_build_object('invite_only', coalesce((p_config -> 'registration' ->> 'invite_only')::boolean, false)));

  update public.form_config set version = version + 1, config = v_cfg, updated_at = now(), updated_by = auth.uid()
  where id = 1 returning version into v_ver;
  insert into public.form_config_history (version, config, saved_by) values (v_ver, v_cfg, auth.uid());
  return v_ver;
end;
$$;
