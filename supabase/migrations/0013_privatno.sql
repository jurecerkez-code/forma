-- 0013: Forma je privatna. Nema dijeljenja, svatko vidi samo svoje.
--
-- Brise vezu izmedju ljudi (tablica connections, kod u profilu, funkcije za
-- trazenje i odobravanje) i svaku politiku koja je tudjem racunu davala citanje.
-- Stara politika na connections dopustala je da onaj koji trazi pristup sam
-- postavi status na 'active'; ovo zatvara tu rupu tako da ni put vise ne postoji.
--
-- Usput: api_podaci racuna "danas" po Berlinu, ne po UTC-u.

-- 1. citanje samo svojih redova
drop policy if exists profil_svoj_citaj on forma.profiles;
create policy profil_svoj_citaj on forma.profiles for select to authenticated using (id = (select auth.uid()));

drop policy if exists checkin_svoj_citaj on forma.checkins;
create policy checkin_svoj_citaj on forma.checkins for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists obrok_svoj_citaj on forma.meals;
create policy obrok_svoj_citaj on forma.meals for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists trening_svoj_citaj on forma.sessions;
create policy trening_svoj_citaj on forma.sessions for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists serija_citaj on forma.sets;
create policy serija_citaj on forma.sets for select to authenticated
  using (exists (select 1 from forma.sessions s where s.id = sets.session_id and s.user_id = (select auth.uid())));

-- 2. slike: samo vlasnik
drop policy if exists "checkini povezani citaju" on storage.objects;

-- 3. veze izmedju ljudi vise ne postoje
drop function if exists forma.odobri_vezu(uuid);
drop function if exists forma.nadji_kod(text);
drop table if exists forma.connections;
drop function if exists forma.povezan(uuid, uuid);

drop index if exists forma.profiles_code_lower_idx;
alter table forma.profiles drop column if exists code;

-- 4. API: isti izlaz, danas po Berlinu
create or replace function forma.api_podaci(token text, dana integer default 60)
returns jsonb
language plpgsql security definer set search_path = forma, extensions, public
as $$
declare
  k forma.api_kljucevi;
  od date;
  rez jsonb;
  danas date := (now() at time zone 'Europe/Berlin')::date;
begin
  if token is null or length(token) < 20 then
    return null;
  end if;

  select * into k
  from forma.api_kljucevi
  where hash = encode(digest(token, 'sha256'), 'hex') and not opozvan;

  if k.id is null then
    return null;
  end if;

  update forma.api_kljucevi set zadnji_put = now() where id = k.id;

  dana := greatest(1, least(coalesce(dana, 60), 730));
  od := danas - (dana - 1);

  select jsonb_build_object(
    'od', od,
    'do', danas,
    'profil', (
      select jsonb_build_object(
        'ime', p.name, 'spol', p.sex, 'godina_rodenja', p.birth_year,
        'visina_cm', p.height_cm, 'tezina_kg', p.weight_kg,
        'aktivnost', p.activity, 'rezim', p.regime, 'treninga_tjedno', p.training_days
      )
      from forma.profiles p where p.id = k.user_id
    ),
    'checkins', coalesce((
      select jsonb_agg(jsonb_build_object(
        'datum', c.date, 'tezina_kg', c.weight_kg, 'struk_cm', c.waist_cm,
        'ruka_cm', c.arm_cm, 'noga_cm', c.thigh_cm
      ) order by c.date)
      from forma.checkins c where c.user_id = k.user_id and c.date >= od
    ), '[]'::jsonb),
    'obroci', coalesce((
      select jsonb_agg(jsonb_build_object(
        'datum', m.date, 'ime', m.name, 'kcal', m.kcal,
        'protein_g', m.protein_g, 'ugljik_g', m.carbs_g, 'masti_g', m.fat_g
      ) order by m.date, m.id)
      from forma.meals m where m.user_id = k.user_id and m.date >= od
    ), '[]'::jsonb),
    'treninzi', coalesce((
      select jsonb_agg(jsonb_build_object(
        'datum', s.date, 'program', s.program, 'dan', s.day_key,
        'volumen_kg', s.volume_kg, 'serija', s.sets,
        'setovi', coalesce((
          select jsonb_agg(jsonb_build_object(
            'vjezba', t.exercise, 'serija', t.set_no, 'kg', t.kg, 'ponavljanja', t.reps
          ) order by t.exercise, t.set_no)
          from forma.sets t where t.session_id = s.id
        ), '[]'::jsonb)
      ) order by s.date)
      from forma.sessions s where s.user_id = k.user_id and s.date >= od
    ), '[]'::jsonb),
    'kardio', coalesce((
      select jsonb_agg(jsonb_build_object(
        'pocetak', u.pocetak, 'kraj', u.kraj, 'tip', u.tip, 'naziv', u.naziv,
        'trajanje_min', round(u.trajanje_s / 60.0, 1), 'kcal', u.kcal,
        'dist_m', u.dist_m, 'koraci', u.koraci, 'puls_prosj', u.puls_prosj,
        'min_lako', round(u.zona_lako_s / 60.0, 1),
        'min_umereno', round(u.zona_umereno_s / 60.0, 1),
        'min_jako', round(u.zona_jako_s / 60.0, 1),
        'min_vrh', round(u.zona_vrh_s / 60.0, 1)
      ) order by u.pocetak desc)
      from forma.uredaji_treninzi u where u.user_id = k.user_id and u.datum >= od
    ), '[]'::jsonb),
    'aktivnost', coalesce((
      select jsonb_agg(jsonb_build_object(
        'datum', a.datum, 'koraci', a.koraci, 'aktivne_kcal', a.aktivne_kcal,
        'dist_m', a.dist_m, 'ukupno_kcal', a.ukupno_kcal, 'tezina_kg', a.tezina_kg, 'san_min', a.san_min,
        'san_duboki_min', a.san_duboki_min, 'san_rem_min', a.san_rem_min,
        'san_budan_min', a.san_budan_min, 'puls_odmor', a.puls_odmor, 'hrv_ms', a.hrv_ms,
        'azm_min', a.azm_min, 'zona_sagor_min', a.zona_sagor_min,
        'zona_kardio_min', a.zona_kardio_min, 'zona_vrh_min', a.zona_vrh_min,
        'spo2_pct', a.spo2_pct, 'disanje_bpm', a.disanje_bpm
      ) order by a.datum)
      from forma.aktivnost a where a.user_id = k.user_id and a.datum >= od
    ), '[]'::jsonb)
  ) into rez;

  return rez;
end $$;

revoke all on function forma.api_podaci(text, integer) from public;
grant execute on function forma.api_podaci(text, integer) to anon, authenticated, service_role;

-- 5. gurni_dan prima i decimalni zarez ("72,5"), jer ga stariji klijenti iz
--    offline predmemorije jos salju, i nikad ne sprema sliku kao data: URL.
create or replace function forma.gurni_dan(p_vrsta text, p_datum date, p_podaci jsonb)
returns timestamptz
language plpgsql
set search_path to 'forma', 'pg_temp'
as $fn$
declare
  v_uid uuid := auth.uid();
  v_ts timestamptz := now();
  v_dan text;
  v_vjezbe jsonb;
  v_sid uuid;
  v_suma integer;
  v_broj integer;
begin
  if v_uid is null then
    raise exception 'nije prijavljen' using errcode = '42501';
  end if;
  if p_vrsta not in ('checkin','log','hrana') then
    raise exception 'nepoznata vrsta zapisa';
  end if;
  if p_datum is null or p_datum < date '2000-01-01' or p_datum > date '2100-01-01' then
    raise exception 'datum van raspona';
  end if;
  if p_podaci is null or octet_length(p_podaci::text) > 65536 then
    raise exception 'zapis je prevelik';
  end if;

  if p_vrsta = 'checkin' then
    insert into forma.checkins (user_id, date, weight_kg, waist_cm, arm_cm, thigh_cm, photos, updated_at)
    values (
      v_uid,
      p_datum,
      nullif(replace(trim(p_podaci->>'kg'), ',', '.'),'')::numeric,
      nullif(replace(trim(p_podaci->>'struk'), ',', '.'),'')::numeric,
      nullif(replace(trim(p_podaci->>'ruka'), ',', '.'),'')::numeric,
      nullif(replace(trim(p_podaci->>'noga'), ',', '.'),'')::numeric,
      coalesce((select array_agg(x) from jsonb_array_elements_text(coalesce(p_podaci->'foto','[]'::jsonb)) x where x <> '' and x not like 'data:%'), '{}'),
      v_ts
    )
    on conflict (user_id, date) do update set
      weight_kg = excluded.weight_kg,
      waist_cm = excluded.waist_cm,
      arm_cm = excluded.arm_cm,
      thigh_cm = excluded.thigh_cm,
      photos = excluded.photos,
      updated_at = v_ts;
    return v_ts;
  end if;

  if p_vrsta = 'hrana' then
    delete from forma.meals where user_id = v_uid and date = p_datum;
    insert into forma.meals (user_id, date, name, kcal, protein_g, carbs_g, fat_g, updated_at)
    select
      v_uid,
      p_datum,
      left(coalesce(o->>'ime','?'), 120),
      greatest(0, least(5000, coalesce((o->>'kcal')::numeric, 0))),
      greatest(0, least(1000, coalesce((o->>'p')::numeric, 0))),
      greatest(0, least(1000, coalesce((o->>'u')::numeric, 0))),
      greatest(0, least(1000, coalesce((o->>'m')::numeric, 0))),
      v_ts
    from jsonb_array_elements(p_podaci) o
    where coalesce(trim(o->>'ime'), '') <> '';
    return v_ts;
  end if;

  delete from forma.sessions s
  where s.user_id = v_uid
    and s.date = p_datum
    and not (s.day_key in (select jsonb_object_keys(p_podaci)));

  for v_dan, v_vjezbe in select key, value from jsonb_each(p_podaci) loop
    insert into forma.sessions (user_id, date, program, day_key, volume_kg, sets, updated_at)
    values (v_uid, p_datum, split_part(left(v_dan, 40), ':', 1), left(v_dan, 60), 0, 0, v_ts)
    on conflict (user_id, date, day_key) do update set updated_at = v_ts
    returning id into v_sid;

    delete from forma.sets where session_id = v_sid;

    insert into forma.sets (session_id, exercise, set_no, kg, reps)
    select
      v_sid,
      left(e.key, 80),
      (s.ord)::smallint,
      nullif(replace(trim(s.value->>'kg'), ',', '.'),'')::numeric,
      trunc(nullif(replace(trim(s.value->>'reps'), ',', '.'),'')::numeric)::smallint
    from jsonb_each(coalesce(v_vjezbe, '{}'::jsonb)) e
    cross join lateral jsonb_array_elements(e.value) with ordinality s(value, ord)
    where coalesce((s.value->>'gotov')::boolean, false);

    select count(*)::int, coalesce(sum(kg * reps), 0)::int into v_broj, v_suma
    from forma.sets where session_id = v_sid;

    if v_broj = 0 then
      delete from forma.sessions where id = v_sid;
    else
      update forma.sessions set sets = v_broj, volume_kg = v_suma, updated_at = v_ts where id = v_sid;
    end if;
  end loop;

  return v_ts;
end
$fn$;

revoke all on function forma.gurni_dan(text, date, jsonb) from public, anon;
grant execute on function forma.gurni_dan(text, date, jsonb) to authenticated;

notify pgrst, 'reload schema';
