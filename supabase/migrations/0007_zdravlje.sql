-- Google Health (bivsi Fitbit) veza: OAuth tokeni po korisniku i dnevna aktivnost.
-- Tokeni se nikad ne salju u browser; citaju ih samo server i RLS-vlasnik.

create table if not exists forma.veze (
  user_id uuid primary key references auth.users(id) on delete cascade,
  pruzatelj text not null default 'google_health',
  health_user_id text,
  legacy_user_id text,
  pristup_token text not null,
  osvjezi_token text,
  istjece timestamptz,
  opseg text,
  zadnji_sync timestamptz,
  zadnja_greska text,
  created_at timestamptz not null default now()
);

alter table forma.veze enable row level security;

drop policy if exists veze_svoje on forma.veze;
create policy veze_svoje on forma.veze for select using (user_id = auth.uid());

create table if not exists forma.aktivnost (
  user_id uuid not null references auth.users(id) on delete cascade,
  datum date not null,
  koraci integer,
  aktivne_kcal integer,
  tezina_kg numeric(5,1),
  izvor text not null default 'google_health',
  updated_at timestamptz not null default now(),
  primary key (user_id, datum)
);

alter table forma.aktivnost enable row level security;

drop policy if exists aktivnost_svoje on forma.aktivnost;
create policy aktivnost_svoje on forma.aktivnost for select using (user_id = auth.uid());

-- Upis veze nakon OAuth razmjene. Radi samo za prijavljenog korisnika.
create or replace function forma.veza_postavi(
  p_health_user_id text,
  p_legacy_user_id text,
  p_pristup text,
  p_osvjezi text,
  p_istjece timestamptz,
  p_opseg text
) returns void
language plpgsql security definer set search_path = forma, public
as $$
declare
  ja uuid := auth.uid();
begin
  if ja is null then
    raise exception 'nisi prijavljen';
  end if;

  insert into forma.veze (user_id, health_user_id, legacy_user_id, pristup_token, osvjezi_token, istjece, opseg, zadnja_greska)
  values (
    ja, p_health_user_id, p_legacy_user_id, p_pristup,
    coalesce(p_osvjezi, (select osvjezi_token from forma.veze where user_id = ja)),
    p_istjece, p_opseg, null
  )
  on conflict (user_id) do update set
    health_user_id = excluded.health_user_id,
    legacy_user_id = excluded.legacy_user_id,
    pristup_token = excluded.pristup_token,
    osvjezi_token = excluded.osvjezi_token,
    istjece = excluded.istjece,
    opseg = excluded.opseg,
    zadnja_greska = null;
end $$;

-- Tokeni za server. Vraca ih samo vlasniku.
create or replace function forma.veza_dohvati()
returns table (health_user_id text, pristup_token text, osvjezi_token text, istjece timestamptz, opseg text)
language sql stable security definer set search_path = forma, public
as $$
  select v.health_user_id, v.pristup_token, v.osvjezi_token, v.istjece, v.opseg
  from forma.veze v
  where v.user_id = auth.uid();
$$;

-- Stanje za prikaz u aplikaciji, bez tokena.
create or replace function forma.veza_stanje()
returns jsonb
language sql stable security definer set search_path = forma, public
as $$
  select case when v.user_id is null then null else jsonb_build_object(
    'health_user_id', v.health_user_id,
    'povezano', true,
    'zadnji_sync', v.zadnji_sync,
    'zadnja_greska', v.zadnja_greska,
    'opseg', v.opseg
  ) end
  from (select 1) x
  left join forma.veze v on v.user_id = auth.uid();
$$;

create or replace function forma.veza_brisi()
returns void
language sql security definer set search_path = forma, public
as $$
  delete from forma.veze where user_id = auth.uid();
$$;

create or replace function forma.veza_sync_zapis(p_greska text default null, p_ok boolean default true)
returns void
language sql security definer set search_path = forma, public
as $$
  update forma.veze
  set zadnji_sync = case when p_ok then now() else zadnji_sync end,
      zadnja_greska = p_greska
  where user_id = auth.uid();
$$;

-- Dnevna aktivnost iz Google Healtha, upsert po datumu.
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

  insert into forma.aktivnost (user_id, datum, koraci, aktivne_kcal, tezina_kg, updated_at)
  select ja, (d->>'datum')::date, (d->>'koraci')::int, (d->>'aktivne_kcal')::int,
         nullif(d->>'tezina_kg', '')::numeric, now()
  from jsonb_array_elements(dani) d
  on conflict (user_id, datum) do update set
    koraci = coalesce(excluded.koraci, forma.aktivnost.koraci),
    aktivne_kcal = coalesce(excluded.aktivne_kcal, forma.aktivnost.aktivne_kcal),
    tezina_kg = coalesce(excluded.tezina_kg, forma.aktivnost.tezina_kg),
    updated_at = now();

  get diagnostics n = row_count;
  return n;
end $$;

-- Prosiri API sa aktivnoscu.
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
        'datum', a.datum, 'koraci', a.koraci, 'aktivne_kcal', a.aktivne_kcal, 'tezina_kg', a.tezina_kg
      ) order by a.datum)
      from forma.aktivnost a where a.user_id = k.user_id and a.datum >= od
    ), '[]'::jsonb)
  ) into rez;

  return rez;
end $$;

revoke all on function forma.api_podaci(text, integer) from public;
grant execute on function forma.api_podaci(text, integer) to anon, authenticated, service_role;

revoke all on function forma.veza_postavi(text, text, text, text, timestamptz, text) from public;
grant execute on function forma.veza_postavi(text, text, text, text, timestamptz, text) to authenticated, service_role;
revoke all on function forma.veza_dohvati() from public;
grant execute on function forma.veza_dohvati() to authenticated, service_role;
revoke all on function forma.veza_stanje() from public;
grant execute on function forma.veza_stanje() to authenticated, service_role;
revoke all on function forma.veza_brisi() from public;
grant execute on function forma.veza_brisi() to authenticated, service_role;
revoke all on function forma.veza_sync_zapis(text, boolean) from public;
grant execute on function forma.veza_sync_zapis(text, boolean) to authenticated, service_role;
revoke all on function forma.aktivnost_upisi(jsonb) from public;
grant execute on function forma.aktivnost_upisi(jsonb) to authenticated, service_role;

grant all on forma.veze to service_role;
grant all on forma.aktivnost to service_role;
