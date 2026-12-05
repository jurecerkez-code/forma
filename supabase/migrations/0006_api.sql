-- AI pristup: osobni kljuc po korisniku, citanje samo svojih podataka.
-- Kljuc se nikad ne sprema u cistom obliku, samo sha256.

create extension if not exists pgcrypto with schema extensions;

create table if not exists forma.api_kljucevi (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  naziv text not null default 'AI pristup',
  prefiks text not null,
  hash text not null unique,
  created_at timestamptz not null default now(),
  zadnji_put timestamptz,
  opozvan boolean not null default false,
  check (length(naziv) between 1 and 40)
);

create index if not exists api_kljucevi_user_idx on forma.api_kljucevi (user_id);

alter table forma.api_kljucevi enable row level security;

drop policy if exists api_kljucevi_svoje on forma.api_kljucevi;
create policy api_kljucevi_svoje on forma.api_kljucevi
  for select using (user_id = auth.uid());

-- Novi kljuc. Vraca ga u cistom obliku samo ovaj jedan put.
create or replace function forma.api_novi_kljuc(naziv text default 'AI pristup')
returns text
language plpgsql security definer set search_path = forma, extensions, public
as $$
declare
  ja uuid := auth.uid();
  token text;
  ime text := coalesce(nullif(trim(naziv), ''), 'AI pristup');
begin
  if ja is null then
    raise exception 'nisi prijavljen';
  end if;
  if (select count(*) from forma.api_kljucevi where user_id = ja and not opozvan) >= 10 then
    raise exception 'najvise 10 aktivnih kljuceva';
  end if;

  token := 'frm_' || encode(gen_random_bytes(24), 'hex');

  insert into forma.api_kljucevi (user_id, naziv, prefiks, hash)
  values (ja, left(ime, 40), left(token, 12), encode(digest(token, 'sha256'), 'hex'));

  return token;
end $$;

create or replace function forma.api_kljucevi_lista()
returns table (id uuid, naziv text, prefiks text, created_at timestamptz, zadnji_put timestamptz, opozvan boolean)
language sql stable security definer set search_path = forma, public
as $$
  select k.id, k.naziv, k.prefiks, k.created_at, k.zadnji_put, k.opozvan
  from forma.api_kljucevi k
  where k.user_id = auth.uid()
  order by k.created_at desc;
$$;

create or replace function forma.api_kljuc_opozovi(kljuc uuid)
returns void
language sql security definer set search_path = forma, public
as $$
  update forma.api_kljucevi
  set opozvan = true
  where id = kljuc and user_id = auth.uid();
$$;

-- Svi podaci korisnika za zadnjih N dana, kao jedan JSON.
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
    ), '[]'::jsonb)
  ) into rez;

  return rez;
end $$;

revoke all on function forma.api_podaci(text, integer) from public;
grant execute on function forma.api_podaci(text, integer) to anon, authenticated, service_role;

revoke all on function forma.api_novi_kljuc(text) from public;
grant execute on function forma.api_novi_kljuc(text) to authenticated, service_role;
revoke all on function forma.api_kljucevi_lista() from public;
grant execute on function forma.api_kljucevi_lista() to authenticated, service_role;
revoke all on function forma.api_kljuc_opozovi(uuid) from public;
grant execute on function forma.api_kljuc_opozovi(uuid) to authenticated, service_role;

grant all on forma.api_kljucevi to service_role;
