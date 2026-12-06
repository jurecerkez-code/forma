-- Provjera nakon svih migracija: privatnost, zarez u brojevima, API kljuc.
-- Svaki neuspjeh baca iznimku, pa psql s ON_ERROR_STOP vraca gresku i CI pada.
\set ON_ERROR_STOP 1

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a@primjer.hr', '{"full_name":"Ana"}'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'b@primjer.hr', '{"full_name":"Bruno"}');
insert into storage.objects (bucket_id, name) values ('checkini', 'aaaaaaaa-0000-0000-0000-000000000001/2026-12-06-0.jpg');

do $$
begin
  if to_regclass('forma.connections') is not null then raise exception 'connections jos postoji'; end if;
  if exists (select 1 from pg_proc where proname in ('povezan', 'nadji_kod', 'odobri_vezu')) then raise exception 'funkcije dijeljenja jos postoje'; end if;
  if exists (select 1 from pg_policies where policyname = 'checkini povezani citaju') then raise exception 'slike su jos dijeljene'; end if;
  if (select count(*) from forma.profiles) <> 2 then raise exception 'trigger nije napravio profile'; end if;
end $$;

-- Ana upisuje dan sa zarezima, kako ih tipka na mobitelu.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);
select forma.gurni_dan('checkin', '2026-12-06', '{"kg":"61,5","noga":"55,5","foto":["aaaaaaaa-0000-0000-0000-000000000001/2026-12-06-0.jpg","data:image/jpeg;base64,AAAA"]}');
select forma.gurni_dan('log', '2026-12-06', '{"ppl:push":{"Bench Press":[{"kg":"42,5","reps":"8","gotov":true},{"kg":"40","reps":"10,0","gotov":true},{"kg":"","reps":"","gotov":false}]}}');
select forma.gurni_dan('hrana', '2026-12-06', '[{"ime":"Zob","kcal":303,"p":11,"u":53,"m":6}]');
do $$
begin
  if (select weight_kg from forma.checkins) <> 61.5 then raise exception 'zarez u tezini nije prosao'; end if;
  if (select array_length(photos, 1) from forma.checkins) <> 1 then raise exception 'data: slika je zavrsila u bazi'; end if;
  if (select volume_kg from forma.sessions) <> 740 then raise exception 'obujam nije 740'; end if;
  if (select program from forma.sessions) <> 'ppl' then raise exception 'program se ne cita iz kljuca dana'; end if;
end $$;
commit;

-- Bruno ne vidi nista od Ane, ni preko slika.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000002', true);
do $$
begin
  if (select count(*) from forma.profiles) <> 1 then raise exception 'Bruno vidi tudji profil'; end if;
  if (select count(*) from forma.checkins) <> 0 then raise exception 'Bruno vidi tudji check-in'; end if;
  if (select count(*) from forma.sessions) <> 0 then raise exception 'Bruno vidi tudji trening'; end if;
  if (select count(*) from forma.sets) <> 0 then raise exception 'Bruno vidi tudje serije'; end if;
  if (select count(*) from forma.meals) <> 0 then raise exception 'Bruno vidi tudje obroke'; end if;
  if (select count(*) from storage.objects) <> 0 then raise exception 'Bruno vidi tudje slike'; end if;
end $$;
commit;

-- Neprijavljeni nema pristup tablicama.
do $$
begin
  if has_table_privilege('anon', 'forma.profiles', 'select') then raise exception 'anon cita profile'; end if;
  if has_table_privilege('anon', 'forma.checkins', 'select') then raise exception 'anon cita check-ine'; end if;
end $$;

select 'Sve provjere su prosle.' as rezultat;
