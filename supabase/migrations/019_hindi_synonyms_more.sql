-- More everyday Hindi words for search (applied live). Terms are normalised with norm_text(); existing terms are left alone.
insert into public.search_synonyms (term, group_key, status, source)
select public.norm_text(t), g, 'approved', 'seed'
from (values
  ('नलसाज','plumber'),('नलकार','plumber'),('पाइपमिस्त्री','plumber'),('पानी की टोंटी','plumber'),
  ('मकान','mason'),('घर','mason'),('चिनाई','mason'),('निर्माण','mason'),('ठेकेदार','mason'),('कंस्ट्रक्शन','mason'),('construction','mason'),('contractor','mason'),
  ('ड्राइवर','transport'),('ड्रायवर','transport'),('चालक','transport'),('driver','transport'),
  ('मैकेनिक','mechanic'),('मिकेनिक','mechanic'),('mechanic','mechanic'),('mistri','mechanic'),
  ('एसी','ac'),('ac','ac'),('कूलर','ac'),('फ्रिज','ac'),('फ्रीज','ac'),('cooler','ac'),('fridge','ac'),
  ('ईंट','brick'),('ईट','brick'),('इंट','brick'),('brick','brick'),('bricks','brick'),
  ('सरिया','rebar'),('सरीया','rebar'),('सरिये','rebar'),('saria','rebar'),('rebar','rebar'),
  ('कुआं','well'),('कुआँ','well'),('कुंआ','well'),('kuan','well'),('well','well'),
  ('मोटरसाइकिल','bike'),('बाइक','bike'),('bike','bike'),
  ('जेसीबी','jcb'),('जेसिबी','jcb'),('जेसीबि','jcb')
) as v(t,g)
where public.norm_text(t) <> '' and public.norm_text(t) not like '% %'
on conflict (term) do nothing;
