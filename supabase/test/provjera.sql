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

-- Promjene: sadrzaj dana, obroci s nutrijentima, brisanje stize kao promjena.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);
select forma.gurni_dan('hrana', '2026-12-07', '[{"ime":"Jaje","kcal":"143","p":"12,6","u":0.7,"m":9.5,"g":60,"n":{"vitamin_d_ug":1.2},"izvor":"ciqual:22000"}]');
do $$
declare
  p jsonb := forma.promjene(null, null, null, 200);
  zadnji jsonb;
begin
  if jsonb_array_length(p) <> 4 then raise exception 'promjene: ocekivana 4 dana, dobio %', jsonb_array_length(p); end if;
  if (select (e->'sadrzaj'->0->>'p')::numeric from jsonb_array_elements(p) e where e->>'vrsta' = 'hrana' and e->>'datum' = '2026-12-07') <> 12.6 then
    raise exception 'promjene: zarez u proteinima nije prosao';
  end if;
  if (select e->'sadrzaj'->0->'n'->>'vitamin_d_ug' from jsonb_array_elements(p) e where e->>'datum' = '2026-12-07') <> '1.2' then
    raise exception 'promjene: nutrijenti obroka nisu spremljeni';
  end if;
  if (select jsonb_array_length(e->'sadrzaj'->'ppl:push'->'Bench Press') from jsonb_array_elements(p) e where e->>'vrsta' = 'log') <> 2 then
    raise exception 'promjene: serije treninga nisu u sadrzaju';
  end if;
  zadnji := p->(jsonb_array_length(p) - 1);
  perform set_config('forma.kursor', zadnji->>'ts', true);
  perform set_config('forma.kursor_vrsta', zadnji->>'vrsta', true);
  perform set_config('forma.kursor_datum', zadnji->>'datum', true);
end $$;
commit;

-- Brisanje dana u novoj transakciji, pa promjene od kursora vide samo to.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);
select forma.gurni_dan('hrana', '2026-12-07', '[]');
select forma.gurni_dan('checkin', '2026-12-06', '{}');
do $$
declare
  p jsonb := forma.promjene(now() - interval '1 microsecond', null, null, 200);
begin
  if (select count(*) from forma.checkins) <> 0 then raise exception 'prazan check-in nije obrisan'; end if;
  if (select count(*) from forma.meals where date = '2026-12-07') <> 0 then raise exception 'prazna hrana nije obrisala obroke'; end if;
  if jsonb_array_length(p) <> 2 then raise exception 'brisanje: ocekivana 2 dana u promjenama, dobio %', jsonb_array_length(p); end if;
  if (select e->'sadrzaj' from jsonb_array_elements(p) e where e->>'vrsta' = 'hrana') <> '[]'::jsonb then raise exception 'obrisana hrana nije prazna lista'; end if;
  if (select e->'sadrzaj' from jsonb_array_elements(p) e where e->>'vrsta' = 'checkin') <> 'null'::jsonb then raise exception 'obrisani check-in nije null'; end if;
end $$;
commit;

-- Vlastiti program ide na racun, a prevelik ne prolazi.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);
update forma.profiles set vlastiti = '{"days":[{"key":"d1","name":"Dan 1","focus":"","exercises":[]}]}', vlastiti_updated_at = now() where id = auth.uid();
do $$
begin
  begin
    update forma.profiles set vlastiti = jsonb_build_object('x', repeat('a', 40000)) where id = auth.uid();
    raise exception 'prevelik vlastiti program je prosao';
  exception when check_violation then null;
  end;
  begin
    insert into forma.proizvodi (barkod, naziv, nutrijenti) values ('3850000000000', 'Podmetnuto', '{}');
    raise exception 'prijavljeni korisnik smije pisati u kes proizvoda';
  exception when insufficient_privilege then null;
  end;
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
  if jsonb_array_length(forma.promjene(null, null, null, 200)) <> 0 then raise exception 'Bruno vidi tudje promjene'; end if;
  if (select count(*) from forma.dani) <> 0 then raise exception 'Bruno vidi tudje dane'; end if;
end $$;
commit;

-- Ana brise racun: nestaje sve njeno, Brunovo ostaje.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);
select forma.obrisi_racun();
commit;

do $$
begin
  if exists (select 1 from auth.users where id = 'aaaaaaaa-0000-0000-0000-000000000001') then raise exception 'Anin racun nije obrisan'; end if;
  if exists (select 1 from forma.profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001') then raise exception 'Anin profil je ostao'; end if;
  if exists (select 1 from forma.checkins where user_id = 'aaaaaaaa-0000-0000-0000-000000000001') then raise exception 'Anini check-ini su ostali'; end if;
  if exists (select 1 from forma.sessions where user_id = 'aaaaaaaa-0000-0000-0000-000000000001') then raise exception 'Anini treninzi su ostali'; end if;
  if exists (select 1 from forma.meals where user_id = 'aaaaaaaa-0000-0000-0000-000000000001') then raise exception 'Anini obroci su ostali'; end if;
  if exists (select 1 from forma.dani where user_id = 'aaaaaaaa-0000-0000-0000-000000000001') then raise exception 'Anini dani su ostali'; end if;
  if not exists (select 1 from forma.profiles where id = 'bbbbbbbb-0000-0000-0000-000000000002') then raise exception 'Brunov profil je nestao'; end if;
  if has_function_privilege('anon', 'forma.obrisi_racun()', 'execute') then raise exception 'anon smije brisati racun'; end if;
end $$;

-- Neprijavljeni ne moze obrisati nicije racun.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '', true);
do $$
begin
  begin
    perform forma.obrisi_racun();
    raise exception 'brisanje bez prijave je proslo';
  exception when invalid_authorization_specification then null;
  end;
end $$;
commit;

-- Neprijavljeni nema pristup tablicama.
do $$
begin
  if has_table_privilege('anon', 'forma.profiles', 'select') then raise exception 'anon cita profile'; end if;
  if has_table_privilege('anon', 'forma.checkins', 'select') then raise exception 'anon cita check-ine'; end if;
end $$;

select 'Sve provjere su prosle.' as rezultat;
