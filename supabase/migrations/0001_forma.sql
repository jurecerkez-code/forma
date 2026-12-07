-- Forma: jedna baza, jedan vlasnik po redu, dijeljenje samo uz odobrenje.
--
-- POVIJESNA MIGRACIJA. Ne pokreci je rucno na postojecoj bazi: vratila bi
-- tablicu connections i pravila dijeljenja koja je 0013 uklonila. Migracije
-- idu samo redom, kroz `supabase db push`, i svaka se pusta jednom.

create schema if not exists forma;

create table if not exists forma.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text,
  sex text check (sex in ('male','female')),
  birth_year smallint,
  height_cm smallint,
  weight_kg numeric,
  activity text check (activity is null or activity in ('sedentary','light','moderate','heavy','high','athlete')),
  regime text check (regime in ('cut','maintain','gain_muscle')),
  training_days smallint check (training_days between 1 and 7),
  code text unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 8),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists forma.checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  weight_kg numeric,
  waist_cm numeric,
  arm_cm numeric,
  thigh_cm numeric,
  photos text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, date)
);

create table if not exists forma.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  program text not null,
  day_key text not null,
  volume_kg integer not null default 0,
  sets smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, date, day_key)
);

create table if not exists forma.sets (
  id bigserial primary key,
  session_id uuid not null references forma.sessions(id) on delete cascade,
  exercise text not null,
  set_no smallint not null,
  kg numeric,
  reps smallint,
  unique (session_id, exercise, set_no)
);

create table if not exists forma.meals (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  name text not null,
  kcal numeric not null default 0,
  protein_g numeric not null default 0,
  carbs_g numeric not null default 0,
  fat_g numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists forma.connections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  viewer_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','active','revoked')),
  created_at timestamptz not null default now(),
  unique (owner_id, viewer_id),
  check (owner_id <> viewer_id)
);

-- rasponi i imena
alter table forma.checkins drop constraint if exists checkins_weight_check;
alter table forma.checkins add constraint checkins_weight_check check (weight_kg is null or weight_kg between 20 and 400);
alter table forma.checkins drop constraint if exists checkins_waist_check;
alter table forma.checkins add constraint checkins_waist_check check (waist_cm is null or waist_cm between 0 and 300);
alter table forma.checkins drop constraint if exists checkins_arm_check;
alter table forma.checkins add constraint checkins_arm_check check (arm_cm is null or arm_cm between 0 and 200);
alter table forma.checkins drop constraint if exists checkins_thigh_check;
alter table forma.checkins add constraint checkins_thigh_check check (thigh_cm is null or thigh_cm between 0 and 200);
alter table forma.checkins drop constraint if exists checkins_foto_check;
alter table forma.checkins add constraint checkins_foto_check check (array_length(photos,1) is null or array_length(photos,1) <= 6);
alter table forma.checkins drop constraint if exists checkins_date_check;
alter table forma.checkins add constraint checkins_date_check check (date between date '2000-01-01' and date '2100-01-01');

alter table forma.meals drop constraint if exists meals_kcal_check;
alter table forma.meals add constraint meals_kcal_check check (kcal between 0 and 5000);
alter table forma.meals drop constraint if exists meals_makro_check;
alter table forma.meals add constraint meals_makro_check check (protein_g between 0 and 1000 and carbs_g between 0 and 1000 and fat_g between 0 and 1000);
alter table forma.meals drop constraint if exists meals_name_check;
alter table forma.meals add constraint meals_name_check check (length(name) between 1 and 120);
alter table forma.meals drop constraint if exists meals_date_check;
alter table forma.meals add constraint meals_date_check check (date between date '2000-01-01' and date '2100-01-01');

alter table forma.sessions drop constraint if exists sessions_volume_check;
alter table forma.sessions add constraint sessions_volume_check check (volume_kg between 0 and 300000);
alter table forma.sessions drop constraint if exists sessions_sets_check;
alter table forma.sessions add constraint sessions_sets_check check (sets between 0 and 80);
alter table forma.sessions drop constraint if exists sessions_kljuc_check;
alter table forma.sessions add constraint sessions_kljuc_check check (length(program) between 1 and 40 and length(day_key) between 1 and 60);
alter table forma.sessions drop constraint if exists sessions_date_check;
alter table forma.sessions add constraint sessions_date_check check (date between date '2000-01-01' and date '2100-01-01');

alter table forma.sets drop constraint if exists sets_kg_check;
alter table forma.sets add constraint sets_kg_check check (kg is null or kg between 0 and 600);
alter table forma.sets drop constraint if exists sets_reps_check;
alter table forma.sets add constraint sets_reps_check check (reps is null or reps between 0 and 200);
alter table forma.sets drop constraint if exists sets_set_no_check;
alter table forma.sets add constraint sets_set_no_check check (set_no between 1 and 60);
alter table forma.sets drop constraint if exists sets_exercise_check;
alter table forma.sets add constraint sets_exercise_check check (length(exercise) between 1 and 80);

alter table forma.profiles drop constraint if exists profiles_tjelo_check;
alter table forma.profiles add constraint profiles_tjelo_check check ((height_cm is null or height_cm between 100 and 250) and (weight_kg is null or weight_kg between 30 and 400) and (birth_year is null or birth_year between 1900 and 2020));

create index if not exists meals_user_date_idx on forma.meals (user_id, date);
create index if not exists sessions_user_date_idx on forma.sessions (user_id, date);
create index if not exists sets_session_idx on forma.sets (session_id);
create index if not exists checkins_user_idx on forma.checkins (user_id);
create index if not exists connections_viewer_idx on forma.connections (viewer_id);
create unique index if not exists profiles_code_lower_idx on forma.profiles (lower(code));

-- updated_at
create or replace function forma.dotakni() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists dotakni_profil on forma.profiles;
create trigger dotakni_profil before update on forma.profiles for each row execute function forma.dotakni();
drop trigger if exists dotakni_checkin on forma.checkins;
create trigger dotakni_checkin before update on forma.checkins for each row execute function forma.dotakni();
drop trigger if exists dotakni_sesiju on forma.sessions;
create trigger dotakni_sesiju before update on forma.sessions for each row execute function forma.dotakni();
drop trigger if exists dotakni_obrok on forma.meals;
create trigger dotakni_obrok before update on forma.meals for each row execute function forma.dotakni();

-- novi korisnik dobiva profil i kod
create or replace function forma.novi_profil() returns trigger
language plpgsql security definer set search_path to 'forma' as $$
begin
  insert into forma.profiles (id, name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists novi_korisnik on auth.users;
create trigger novi_korisnik after insert on auth.users for each row execute function forma.novi_profil();

-- veza je aktivna tek kad je obje strane odobre
create or replace function forma.povezan(a uuid, b uuid) returns boolean
language sql stable security definer set search_path to 'forma' as $$
  select exists (
    select 1 from forma.connections c
    where c.status = 'active'
      and ((c.owner_id = a and c.viewer_id = b) or (c.owner_id = b and c.viewer_id = a))
  );
$$;

create or replace function forma.nadji_kod(k text) returns uuid
language sql stable security definer set search_path to 'forma' as $$
  select id from forma.profiles where lower(code) = lower(trim(k));
$$;

create or replace function forma.odobri_vezu(veza uuid) returns void
language plpgsql security definer set search_path to 'forma' as $$
declare v forma.connections;
begin
  select * into v from forma.connections where id = veza;
  if v.id is null or v.owner_id <> auth.uid() then
    raise exception 'nije tvoja veza' using errcode = '42501';
  end if;
  update forma.connections set status = 'active' where id = veza;
  insert into forma.connections (owner_id, viewer_id, status)
  values (v.viewer_id, v.owner_id, 'active')
  on conflict (owner_id, viewer_id) do update set status = 'active';
end $$;

-- jedan dan = jedan zapis, sve ili nista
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
      nullif(p_podaci->>'kg','')::numeric,
      nullif(p_podaci->>'struk','')::numeric,
      nullif(p_podaci->>'ruka','')::numeric,
      nullif(p_podaci->>'noga','')::numeric,
      coalesce((select array_agg(x) from jsonb_array_elements_text(coalesce(p_podaci->'foto','[]'::jsonb)) x), '{}'),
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
      nullif(s.value->>'kg','')::numeric,
      nullif(s.value->>'reps','')::smallint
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

-- sigurnost: svatko vidi svoje, tudje samo ako je veza aktivna
alter table forma.profiles enable row level security;
alter table forma.checkins enable row level security;
alter table forma.meals enable row level security;
alter table forma.sessions enable row level security;
alter table forma.sets enable row level security;
alter table forma.connections enable row level security;

do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies where schemaname = 'forma' loop
    execute format('drop policy %I on forma.%I', r.policyname, r.tablename);
  end loop;
end $$;

create policy profil_svoj_citaj on forma.profiles for select to authenticated using (id = auth.uid() or forma.povezan(auth.uid(), id));
create policy profil_svoj_pisi on forma.profiles for insert to authenticated with check (id = auth.uid());
create policy profil_svoj_mijenjaj on forma.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy checkin_svoj_citaj on forma.checkins for select to authenticated using (user_id = auth.uid() or forma.povezan(auth.uid(), user_id));
create policy checkin_svoj_pisi on forma.checkins for insert to authenticated with check (user_id = auth.uid());
create policy checkin_svoj_mijenjaj on forma.checkins for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy checkin_svoj_brisi on forma.checkins for delete to authenticated using (user_id = auth.uid());

create policy obrok_svoj_citaj on forma.meals for select to authenticated using (user_id = auth.uid() or forma.povezan(auth.uid(), user_id));
create policy obrok_svoj_pisi on forma.meals for insert to authenticated with check (user_id = auth.uid());
create policy obrok_svoj_mijenjaj on forma.meals for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy obrok_svoj_brisi on forma.meals for delete to authenticated using (user_id = auth.uid());

create policy trening_svoj_citaj on forma.sessions for select to authenticated using (user_id = auth.uid() or forma.povezan(auth.uid(), user_id));
create policy trening_svoj_pisi on forma.sessions for insert to authenticated with check (user_id = auth.uid());
create policy trening_svoj_mijenjaj on forma.sessions for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy trening_svoj_brisi on forma.sessions for delete to authenticated using (user_id = auth.uid());

create policy serija_citaj on forma.sets for select to authenticated using (exists (select 1 from forma.sessions s where s.id = sets.session_id and (s.user_id = auth.uid() or forma.povezan(auth.uid(), s.user_id))));
create policy serija_pisi on forma.sets for insert to authenticated with check (exists (select 1 from forma.sessions s where s.id = sets.session_id and s.user_id = auth.uid()));
create policy serija_mijenjaj on forma.sets for update to authenticated using (exists (select 1 from forma.sessions s where s.id = sets.session_id and s.user_id = auth.uid()));
create policy serija_brisi on forma.sets for delete to authenticated using (exists (select 1 from forma.sessions s where s.id = sets.session_id and s.user_id = auth.uid()));

create policy veza_svoja_citaj on forma.connections for select to authenticated using (owner_id = auth.uid() or viewer_id = auth.uid());
create policy veza_moja_zatrazi on forma.connections for insert to authenticated with check (viewer_id = auth.uid() and status = 'pending');
create policy veza_svoja_mijenjaj on forma.connections for update to authenticated using (owner_id = auth.uid() or viewer_id = auth.uid()) with check (owner_id = auth.uid() or viewer_id = auth.uid());
create policy veza_svoja_brisi on forma.connections for delete to authenticated using (owner_id = auth.uid() or viewer_id = auth.uid());

grant usage on schema forma to authenticated;
grant select, insert, update, delete on all tables in schema forma to authenticated;
grant usage, select on all sequences in schema forma to authenticated;
alter default privileges in schema forma grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema forma grant usage, select on sequences to authenticated;
revoke all on all tables in schema forma from anon;
revoke all on all sequences in schema forma from anon;

revoke all on function forma.gurni_dan(text, date, jsonb) from public, anon;
grant execute on function forma.gurni_dan(text, date, jsonb) to authenticated;
revoke all on function forma.nadji_kod(text) from public, anon;
grant execute on function forma.nadji_kod(text) to authenticated;
revoke all on function forma.odobri_vezu(uuid) from public, anon;
grant execute on function forma.odobri_vezu(uuid) to authenticated;

-- slike: putanja pocinje tvojim id-om
insert into storage.buckets (id, name, public) values ('checkini', 'checkini', false) on conflict (id) do nothing;

drop policy if exists "checkini vlasnik pise" on storage.objects;
create policy "checkini vlasnik pise" on storage.objects for insert to authenticated
  with check (bucket_id = 'checkini' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "checkini vlasnik cita" on storage.objects;
create policy "checkini vlasnik cita" on storage.objects for select to authenticated
  using (bucket_id = 'checkini' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "checkini vlasnik mijenja" on storage.objects;
create policy "checkini vlasnik mijenja" on storage.objects for update to authenticated
  using (bucket_id = 'checkini' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'checkini' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "checkini vlasnik brise" on storage.objects;
create policy "checkini vlasnik brise" on storage.objects for delete to authenticated
  using (bucket_id = 'checkini' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "checkini povezani citaju" on storage.objects;
create policy "checkini povezani citaju" on storage.objects for select to authenticated
  using (bucket_id = 'checkini' and forma.povezan(auth.uid(), ((storage.foldername(name))[1])::uuid));
