-- Spavanje i oporavak: san, puls u miru i HRV po danu.

alter table forma.aktivnost
  add column if not exists san_min smallint,
  add column if not exists san_duboki_min smallint,
  add column if not exists san_rem_min smallint,
  add column if not exists san_budan_min smallint,
  add column if not exists puls_odmor smallint,
  add column if not exists hrv_ms numeric(5,1);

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
    san_min, san_duboki_min, san_rem_min, san_budan_min, puls_odmor, hrv_ms, updated_at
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
    updated_at = now();

  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function forma.aktivnost_upisi(jsonb) from public;
grant execute on function forma.aktivnost_upisi(jsonb) to authenticated, service_role;

-- Isti API, sada s punim danom oporavka.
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
    'aktivnost', coalesce((
      select jsonb_agg(jsonb_build_object(
        'datum', a.datum, 'koraci', a.koraci, 'aktivne_kcal', a.aktivne_kcal,
        'tezina_kg', a.tezina_kg, 'san_min', a.san_min,
        'san_duboki_min', a.san_duboki_min, 'san_rem_min', a.san_rem_min,
        'san_budan_min', a.san_budan_min, 'puls_odmor', a.puls_odmor, 'hrv_ms', a.hrv_ms
      ) order by a.datum)
      from forma.aktivnost a where a.user_id = k.user_id and a.datum >= od
    ), '[]'::jsonb)
  ) into rez;

  return rez;
end $$;

revoke all on function forma.api_podaci(text, integer) from public;
grant execute on function forma.api_podaci(text, integer) to anon, authenticated, service_role;
