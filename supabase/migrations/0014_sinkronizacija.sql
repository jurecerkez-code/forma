-- 0014: sinkronizacija po promjenama, vlastiti program na racunu, obroci s nutrijentima.
--
-- 1. forma.dani pamti kad se koji dan zadnji put promijenio, i kad je obrisan.
--    Uredjaj trazi samo promjene od zadnjeg puta, po stranicama, pa vise ne
--    povlaci cijelu povijest i ne udara u Supabaseov limit od 1000 redova.
-- 2. Vlastiti program je na racunu, ne samo u pregledniku.
-- 3. Obrok nosi grame, sve nutrijente porcije i izvor, za mikronutrijente po danu.
-- 4. Kes proizvoda s barkodom (Open Food Facts) i vlastiti proizvodi s deklaracije.

-- Broj iz teksta: "72,5" i "72.5" daju 72.5, sve ostalo daje null umjesto greske.
create or replace function forma.u_broj(t text) returns numeric
language sql immutable as $$
  select case
    when t is null then null
    when replace(trim(t), ',', '.') ~ '^-?[0-9]+(\.[0-9]+)?$' then replace(trim(t), ',', '.')::numeric
    else null
  end
$$;

-- 1. dani -----------------------------------------------------------------

create table if not exists forma.dani (
  user_id uuid not null references auth.users(id) on delete cascade,
  vrsta text not null check (vrsta in ('checkin', 'log', 'hrana')),
  datum date not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, vrsta, datum)
);

create index if not exists dani_promjene_idx on forma.dani (user_id, updated_at, vrsta, datum);

alter table forma.dani enable row level security;
drop policy if exists dani_svoji on forma.dani;
create policy dani_svoji on forma.dani for select to authenticated using (user_id = (select auth.uid()));
revoke all on forma.dani from anon, authenticated;
grant select on forma.dani to authenticated;
grant all on forma.dani to service_role;

-- Svaki upis, promjena ili brisanje obroka, treninga ili check-ina oznaci dan.
create or replace function forma.oznaci_dan() returns trigger
language plpgsql security definer set search_path = forma, public as $$
declare
  v_vrsta text := case tg_table_name when 'meals' then 'hrana' when 'sessions' then 'log' else 'checkin' end;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    insert into forma.dani (user_id, vrsta, datum, updated_at) values (old.user_id, v_vrsta, old.date, now())
    on conflict (user_id, vrsta, datum) do update set updated_at = excluded.updated_at;
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    insert into forma.dani (user_id, vrsta, datum, updated_at) values (new.user_id, v_vrsta, new.date, now())
    on conflict (user_id, vrsta, datum) do update set updated_at = excluded.updated_at;
  end if;
  return null;
end $$;

drop trigger if exists oznaci_dan on forma.meals;
create trigger oznaci_dan after insert or update or delete on forma.meals for each row execute function forma.oznaci_dan();
drop trigger if exists oznaci_dan on forma.sessions;
create trigger oznaci_dan after insert or update or delete on forma.sessions for each row execute function forma.oznaci_dan();
drop trigger if exists oznaci_dan on forma.checkins;
create trigger oznaci_dan after insert or update or delete on forma.checkins for each row execute function forma.oznaci_dan();

-- Postojeci zapisi dobiju svoj dan, s vremenom zadnje promjene.
insert into forma.dani (user_id, vrsta, datum, updated_at)
select user_id, 'hrana', date, max(updated_at) from forma.meals group by user_id, date
on conflict (user_id, vrsta, datum) do nothing;
insert into forma.dani (user_id, vrsta, datum, updated_at)
select user_id, 'log', date, max(updated_at) from forma.sessions group by user_id, date
on conflict (user_id, vrsta, datum) do nothing;
insert into forma.dani (user_id, vrsta, datum, updated_at)
select user_id, 'checkin', date, max(updated_at) from forma.checkins group by user_id, date
on conflict (user_id, vrsta, datum) do nothing;

-- 2. vlastiti program --------------------------------------------------------

alter table forma.profiles add column if not exists vlastiti jsonb;
alter table forma.profiles add column if not exists vlastiti_updated_at timestamptz;
alter table forma.profiles drop constraint if exists profiles_vlastiti_check;
alter table forma.profiles add constraint profiles_vlastiti_check
  check (vlastiti is null or (jsonb_typeof(vlastiti) = 'object' and octet_length(vlastiti::text) <= 32768));

-- 3. obroci s nutrijentima ---------------------------------------------------

alter table forma.meals add column if not exists grama numeric;
alter table forma.meals add column if not exists nutrijenti jsonb;
alter table forma.meals add column if not exists izvor text;
alter table forma.meals drop constraint if exists meals_dodatno_check;
alter table forma.meals add constraint meals_dodatno_check check (
  (grama is null or grama between 0 and 5000)
  and (nutrijenti is null or (jsonb_typeof(nutrijenti) = 'object' and octet_length(nutrijenti::text) <= 4096))
  and (izvor is null or length(izvor) <= 60)
);

-- 4. proizvodi s barkodom ------------------------------------------------------

-- Kes Open Food Facts proizvoda. Nije osobni podatak, pa ga citaju svi prijavljeni;
-- pise samo server sa service rolom, da nitko ne moze podmetnuti krive brojeve.
create table if not exists forma.proizvodi (
  barkod text primary key check (barkod ~ '^[0-9]{6,14}$'),
  naziv text not null check (length(naziv) between 1 and 200),
  marka text check (marka is null or length(marka) <= 120),
  kolicina text check (kolicina is null or length(kolicina) <= 60),
  nutrijenti jsonb not null check (jsonb_typeof(nutrijenti) = 'object' and octet_length(nutrijenti::text) <= 4096),
  izvor text not null default 'off',
  azurirano timestamptz not null default now()
);
alter table forma.proizvodi enable row level security;
drop policy if exists proizvodi_citaj on forma.proizvodi;
create policy proizvodi_citaj on forma.proizvodi for select to authenticated using (true);
revoke all on forma.proizvodi from anon, authenticated;
grant select on forma.proizvodi to authenticated;
grant all on forma.proizvodi to service_role;

-- Proizvod koji nije u Open Food Factsu, upisan s deklaracije. Vidi ga samo onaj tko ga je upisao.
create table if not exists forma.moji_proizvodi (
  user_id uuid not null references auth.users(id) on delete cascade,
  barkod text not null check (barkod ~ '^[0-9]{6,14}$'),
  naziv text not null check (length(naziv) between 1 and 200),
  nutrijenti jsonb not null check (jsonb_typeof(nutrijenti) = 'object' and octet_length(nutrijenti::text) <= 4096),
  azurirano timestamptz not null default now(),
  primary key (user_id, barkod)
);
alter table forma.moji_proizvodi enable row level security;
drop policy if exists moji_proizvodi_svoji on forma.moji_proizvodi;
create policy moji_proizvodi_svoji on forma.moji_proizvodi for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on forma.moji_proizvodi from anon;
grant select, insert, update, delete on forma.moji_proizvodi to authenticated;
grant all on forma.moji_proizvodi to service_role;

-- 5. gurni_dan --------------------------------------------------------------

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
  v_kg numeric;
  v_struk numeric;
  v_ruka numeric;
  v_noga numeric;
  v_foto text[];
begin
  if v_uid is null then
    raise exception 'nije prijavljen' using errcode = '42501';
  end if;
  if p_vrsta not in ('checkin', 'log', 'hrana') then
    raise exception 'nepoznata vrsta zapisa';
  end if;
  if p_datum is null or p_datum < date '2000-01-01' or p_datum > date '2100-01-01' then
    raise exception 'datum van raspona';
  end if;
  if p_podaci is null or octet_length(p_podaci::text) > 65536 then
    raise exception 'zapis je prevelik';
  end if;

  if p_vrsta = 'checkin' then
    v_kg := forma.u_broj(p_podaci->>'kg');
    v_struk := forma.u_broj(p_podaci->>'struk');
    v_ruka := forma.u_broj(p_podaci->>'ruka');
    v_noga := forma.u_broj(p_podaci->>'noga');
    v_foto := coalesce((
      select array_agg(x)
      from jsonb_array_elements_text(case when jsonb_typeof(p_podaci->'foto') = 'array' then p_podaci->'foto' else '[]'::jsonb end) x
      where x <> '' and x not like 'data:%'
    ), '{}');

    -- Prazan check-in znaci brisanje dana.
    if v_kg is null and v_struk is null and v_ruka is null and v_noga is null and cardinality(v_foto) = 0 then
      delete from forma.checkins where user_id = v_uid and date = p_datum;
      return v_ts;
    end if;

    insert into forma.checkins (user_id, date, weight_kg, waist_cm, arm_cm, thigh_cm, photos, updated_at)
    values (v_uid, p_datum, v_kg, v_struk, v_ruka, v_noga, v_foto, v_ts)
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
    if jsonb_typeof(p_podaci) <> 'array' then
      raise exception 'hrana mora biti lista obroka';
    end if;
    delete from forma.meals where user_id = v_uid and date = p_datum;
    insert into forma.meals (user_id, date, name, kcal, protein_g, carbs_g, fat_g, grama, nutrijenti, izvor, updated_at)
    select
      v_uid,
      p_datum,
      left(trim(o->>'ime'), 120),
      greatest(0, least(5000, coalesce(forma.u_broj(o->>'kcal'), 0))),
      greatest(0, least(1000, coalesce(forma.u_broj(o->>'p'), 0))),
      greatest(0, least(1000, coalesce(forma.u_broj(o->>'u'), 0))),
      greatest(0, least(1000, coalesce(forma.u_broj(o->>'m'), 0))),
      greatest(0, least(5000, forma.u_broj(o->>'g'))),
      case when jsonb_typeof(o->'n') = 'object' and octet_length((o->'n')::text) <= 4096 then o->'n' end,
      left(o->>'izvor', 60),
      v_ts
    from jsonb_array_elements(p_podaci) o
    where jsonb_typeof(o) = 'object' and coalesce(trim(o->>'ime'), '') <> '';

    -- Okidac na meals oznaci dan i kad se obrisu svi obroci, pa brisanje stize do drugih uredjaja.
    return v_ts;
  end if;

  if jsonb_typeof(p_podaci) <> 'object' then
    raise exception 'trening mora biti objekt';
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
      greatest(0, least(600, forma.u_broj(s.value->>'kg'))),
      greatest(0, least(200, trunc(forma.u_broj(s.value->>'reps'))))::smallint
    from jsonb_each(case when jsonb_typeof(v_vjezbe) = 'object' then v_vjezbe else '{}'::jsonb end) e
    cross join lateral jsonb_array_elements(case when jsonb_typeof(e.value) = 'array' then e.value else '[]'::jsonb end) with ordinality s(value, ord)
    where coalesce((s.value->>'gotov')::boolean, false) and s.ord <= 60;

    select count(*)::int, coalesce(sum(kg * reps), 0)::int into v_broj, v_suma
    from forma.sets where session_id = v_sid;

    if v_broj = 0 then
      delete from forma.sessions where id = v_sid;
    else
      update forma.sessions set sets = v_broj, volume_kg = least(v_suma, 300000), updated_at = v_ts where id = v_sid;
    end if;
  end loop;

  return v_ts;
end
$fn$;

revoke all on function forma.gurni_dan(text, date, jsonb) from public, anon;
grant execute on function forma.gurni_dan(text, date, jsonb) to authenticated;

-- 6. promjene: jedna stranica promijenjenih dana sa sadrzajem ----------------

create or replace function forma.promjene(
  p_ts timestamptz default null,
  p_vrsta text default null,
  p_datum date default null,
  p_limit integer default 200
) returns jsonb
language sql stable
set search_path = forma, public
as $$
  with d as (
    select vrsta, datum, updated_at
    from forma.dani
    where user_id = auth.uid()
      and (p_ts is null or (updated_at, vrsta, datum) > (p_ts, coalesce(p_vrsta, ''), coalesce(p_datum, date '0001-01-01')))
    order by updated_at, vrsta, datum
    limit greatest(1, least(coalesce(p_limit, 200), 500))
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'vrsta', d.vrsta,
    'datum', d.datum,
    'ts', d.updated_at,
    'sadrzaj', case d.vrsta
      when 'hrana' then (
        select coalesce(jsonb_agg(jsonb_build_object(
          'ime', m.name, 'kcal', m.kcal, 'p', m.protein_g, 'u', m.carbs_g, 'm', m.fat_g,
          'g', m.grama, 'n', m.nutrijenti, 'izvor', m.izvor
        ) order by m.id), '[]'::jsonb)
        from forma.meals m where m.user_id = auth.uid() and m.date = d.datum
      )
      when 'checkin' then (
        select jsonb_build_object(
          'kg', c.weight_kg, 'struk', c.waist_cm, 'ruka', c.arm_cm, 'noga', c.thigh_cm, 'foto', to_jsonb(c.photos)
        )
        from forma.checkins c where c.user_id = auth.uid() and c.date = d.datum
      )
      else (
        select coalesce(jsonb_object_agg(s.day_key, coalesce((
          select jsonb_object_agg(x.exercise, x.setovi)
          from (
            select t.exercise, jsonb_agg(jsonb_build_object('set_no', t.set_no, 'kg', t.kg, 'reps', t.reps) order by t.set_no) as setovi
            from forma.sets t where t.session_id = s.id group by t.exercise
          ) x
        ), '{}'::jsonb)), '{}'::jsonb)
        from forma.sessions s where s.user_id = auth.uid() and s.date = d.datum
      )
    end
  ) order by d.updated_at, d.vrsta, d.datum), '[]'::jsonb)
  from d;
$$;

revoke all on function forma.promjene(timestamptz, text, date, integer) from public, anon;
grant execute on function forma.promjene(timestamptz, text, date, integer) to authenticated;

notify pgrst, 'reload schema';
