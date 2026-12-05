-- Kardio i sve ostalo sto Fitbit Air salje: udaljenost, ukupne kalorije,
-- aktivne zone minute, SpO2, disanje i uredajeve treninge po zonama.

alter table forma.aktivnost
  add column if not exists dist_m integer,
  add column if not exists ukupno_kcal integer,
  add column if not exists azm_min smallint,
  add column if not exists zona_sagor_min smallint,
  add column if not exists zona_kardio_min smallint,
  add column if not exists zona_vrh_min smallint,
  add column if not exists spo2_pct numeric(4,1),
  add column if not exists disanje_bpm numeric(4,1);

create table if not exists forma.uredaji_treninzi (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users on delete cascade,
  vanjski_id  text not null,
  datum       date not null,
  pocetak     timestamptz not null,
  kraj        timestamptz not null,
  tip         text,
  naziv       text,
  trajanje_s  integer,
  kcal        integer,
  dist_m      integer,
  koraci      integer,
  puls_prosj  smallint,
  zona_lako_s    integer,
  zona_umereno_s integer,
  zona_jako_s    integer,
  zona_vrh_s     integer,
  izvor       text not null default 'google_health',
  updated_at  timestamptz not null default now(),
  unique (user_id, vanjski_id)
);

create index if not exists uredaji_treninzi_po_danu
  on forma.uredaji_treninzi (user_id, pocetak desc);

alter table forma.uredaji_treninzi enable row level security;

drop policy if exists "own rows" on forma.uredaji_treninzi;
create policy "own rows" on forma.uredaji_treninzi
  for all using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, insert, update, delete on forma.uredaji_treninzi to authenticated;
grant all on forma.uredaji_treninzi to service_role;

create or replace function forma.aktivnost_upisi(dani jsonb)
returns integer
language plpgsql security definer set search_path = forma, public
as $$
declare
  ja uuid := auth.uid();
  n integer := 0;
begin
  if ja is null then
    raise exception 'nisi prijavljen';
  end if;

  insert into forma.aktivnost (
    user_id, datum, koraci, aktivne_kcal, tezina_kg,
    san_min, san_duboki_min, san_rem_min, san_budan_min, puls_odmor, hrv_ms,
    dist_m, ukupno_kcal, azm_min, zona_sagor_min, zona_kardio_min, zona_vrh_min, spo2_pct, disanje_bpm,
    updated_at
  )
  select ja,
         (d->>'datum')::date,
         (d->>'koraci')::int,
         (d->>'aktivne_kcal')::int,
         nullif(d->>'tezina_kg', '')::numeric,
         (d->>'san_min')::smallint,
         (d->>'san_duboki_min')::smallint,
         (d->>'san_rem_min')::smallint,
         (d->>'san_budan_min')::smallint,
         (d->>'puls_odmor')::smallint,
         nullif(d->>'hrv_ms', '')::numeric,
         (d->>'dist_m')::int,
         (d->>'ukupno_kcal')::int,
         (d->>'azm_min')::smallint,
         (d->>'zona_sagor_min')::smallint,
         (d->>'zona_kardio_min')::smallint,
         (d->>'zona_vrh_min')::smallint,
         nullif(d->>'spo2_pct', '')::numeric,
         nullif(d->>'disanje_bpm', '')::numeric,
         now()
  from jsonb_array_elements(dani) d
  on conflict (user_id, datum) do update set
    koraci = coalesce(excluded.koraci, forma.aktivnost.koraci),
    aktivne_kcal = coalesce(excluded.aktivne_kcal, forma.aktivnost.aktivne_kcal),
    tezina_kg = coalesce(excluded.tezina_kg, forma.aktivnost.tezina_kg),
    san_min = coalesce(excluded.san_min, forma.aktivnost.san_min),
    san_duboki_min = coalesce(excluded.san_duboki_min, forma.aktivnost.san_duboki_min),
    san_rem_min = coalesce(excluded.san_rem_min, forma.aktivnost.san_rem_min),
    san_budan_min = coalesce(excluded.san_budan_min, forma.aktivnost.san_budan_min),
    puls_odmor = coalesce(excluded.puls_odmor, forma.aktivnost.puls_odmor),
    hrv_ms = coalesce(excluded.hrv_ms, forma.aktivnost.hrv_ms),
    dist_m = coalesce(excluded.dist_m, forma.aktivnost.dist_m),
    ukupno_kcal = coalesce(excluded.ukupno_kcal, forma.aktivnost.ukupno_kcal),
    azm_min = coalesce(excluded.azm_min, forma.aktivnost.azm_min),
    zona_sagor_min = coalesce(excluded.zona_sagor_min, forma.aktivnost.zona_sagor_min),
    zona_kardio_min = coalesce(excluded.zona_kardio_min, forma.aktivnost.zona_kardio_min),
    zona_vrh_min = coalesce(excluded.zona_vrh_min, forma.aktivnost.zona_vrh_min),
    spo2_pct = coalesce(excluded.spo2_pct, forma.aktivnost.spo2_pct),
    disanje_bpm = coalesce(excluded.disanje_bpm, forma.aktivnost.disanje_bpm),
    updated_at = now();

  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function forma.aktivnost_upisi(jsonb) from public;
grant execute on function forma.aktivnost_upisi(jsonb) to authenticated, service_role;

-- Uredajevi treninzi: upsert po vanjskom id-u, nikad duplikat.
create or replace function forma.uredaji_upisi(treninzi jsonb)
returns integer
language plpgsql security definer set search_path = forma, public
as $$
declare
  ja uuid := auth.uid();
  n integer := 0;
begin
  if ja is null then
    raise exception 'nisi prijavljen';
  end if;

  insert into forma.uredaji_treninzi (
    user_id, vanjski_id, datum, pocetak, kraj, tip, naziv, trajanje_s, kcal, dist_m, koraci,
    puls_prosj, zona_lako_s, zona_umereno_s, zona_jako_s, zona_vrh_s, izvor, updated_at
  )
  select ja,
         d->>'vanjski_id',
         (d->>'datum')::date,
         (d->>'pocetak')::timestamptz,
         (d->>'kraj')::timestamptz,
         d->>'tip',
         d->>'naziv',
         (d->>'trajanje_s')::int,
         (d->>'kcal')::int,
         (d->>'dist_m')::int,
         (d->>'koraci')::int,
         (d->>'puls_prosj')::smallint,
         (d->>'zona_lako_s')::int,
         (d->>'zona_umereno_s')::int,
         (d->>'zona_jako_s')::int,
         (d->>'zona_vrh_s')::int,
         coalesce(d->>'izvor', 'google_health'),
         now()
  from jsonb_array_elements(treninzi) d
  where d->>'vanjski_id' is not null
  on conflict (user_id, vanjski_id) do update set
    datum = excluded.datum,
    pocetak = excluded.pocetak,
    kraj = excluded.kraj,
    tip = excluded.tip,
    naziv = excluded.naziv,
    trajanje_s = excluded.trajanje_s,
    kcal = excluded.kcal,
    dist_m = excluded.dist_m,
    koraci = excluded.koraci,
    puls_prosj = excluded.puls_prosj,
    zona_lako_s = excluded.zona_lako_s,
    zona_umereno_s = excluded.zona_umereno_s,
    zona_jako_s = excluded.zona_jako_s,
    zona_vrh_s = excluded.zona_vrh_s,
    updated_at = now();

  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function forma.uredaji_upisi(jsonb) from public;
grant execute on function forma.uredaji_upisi(jsonb) to authenticated, service_role;

-- API za vanjske citace: dodaje kardio polja i uredajeve treninge.
create or replace function forma.api_podaci(token text, dana integer default 60)
returns jsonb
language plpgsql security definer set search_path = forma, extensions, public
as $$
declare
  k forma.api_kljucevi;
  od date;
  rez jsonb;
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
  od := current_date - (dana - 1);

  select jsonb_build_object(
    'od', od,
    'do', current_date,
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

notify pgrst, 'reload schema';
