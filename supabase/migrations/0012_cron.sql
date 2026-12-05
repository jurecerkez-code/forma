-- 0012: iste funkcije, ali ih smije pozvati i cron sa service rolom umjesto korisnicke sesije
-- Guard: p_user se prihvaca samo ako poziv dolazi sa service_role, inace se ignorira i baca greska.

drop function if exists forma.aktivnost_upisi(jsonb);
create or replace function forma.aktivnost_upisi(dani jsonb, p_user uuid default null)
returns integer
language plpgsql
security definer
set search_path = forma, public
as $$
declare
  ja uuid := coalesce(p_user, auth.uid());
  n integer := 0;
begin
  if p_user is not null and auth.role() <> 'service_role' then
    raise exception 'nije dopusteno';
  end if;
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
end;
$$;

drop function if exists forma.uredaji_upisi(jsonb);
create or replace function forma.uredaji_upisi(treninzi jsonb, p_user uuid default null)
returns integer
language plpgsql
security definer
set search_path = forma, public
as $$
declare
  ja uuid := coalesce(p_user, auth.uid());
  n integer := 0;
begin
  if p_user is not null and auth.role() <> 'service_role' then
    raise exception 'nije dopusteno';
  end if;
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
end;
$$;

drop function if exists forma.veza_sync_zapis(text, boolean);
create or replace function forma.veza_sync_zapis(p_greska text default null, p_ok boolean default true, p_user uuid default null)
returns void
language plpgsql
security definer
set search_path = forma, public
as $$
declare
  ja uuid := coalesce(p_user, auth.uid());
begin
  if p_user is not null and auth.role() <> 'service_role' then
    raise exception 'nije dopusteno';
  end if;
  if ja is null then
    raise exception 'nisi prijavljen';
  end if;

  update forma.veze
  set zadnji_sync = case when p_ok then now() else zadnji_sync end,
      zadnja_greska = p_greska
  where user_id = ja;
end;
$$;

-- cron cita sve veze; dostupno samo service roli
create or replace function forma.veza_za_sync()
returns table (
  user_id uuid,
  health_user_id text,
  pristup_token text,
  osvjezi_token text,
  istjece timestamptz,
  osvjezi_istjece timestamptz
)
language plpgsql
security definer
set search_path = forma, public
as $$
begin
  if auth.role() <> 'service_role' then
    raise exception 'nije dopusteno';
  end if;
  return query
    select v.user_id, v.health_user_id, v.pristup_token, v.osvjezi_token, v.istjece, v.osvjezi_istjece
    from forma.veze v;
end;
$$;

-- cron mora moci upisati osvjezene tokene, pa i veza_postavi prima p_user
drop function if exists forma.veza_postavi(text, text, text, text, timestamptz, text, timestamptz);

create or replace function forma.veza_postavi(
  p_health_user_id text,
  p_legacy_user_id text,
  p_pristup text,
  p_osvjezi text,
  p_istjece timestamptz,
  p_opseg text,
  p_osvjezi_istjece timestamptz default null,
  p_user uuid default null
) returns void
language plpgsql
security definer
set search_path = forma, public
as $$
declare
  ja uuid := coalesce(p_user, auth.uid());
begin
  if p_user is not null and auth.role() <> 'service_role' then
    raise exception 'nije dopusteno';
  end if;
  if ja is null then
    raise exception 'nisi prijavljen';
  end if;

  insert into forma.veze (
    user_id, health_user_id, legacy_user_id, pristup_token, osvjezi_token,
    istjece, osvjezi_istjece, opseg, zadnja_greska
  )
  values (
    ja, p_health_user_id, p_legacy_user_id, p_pristup,
    coalesce(p_osvjezi, (select osvjezi_token from forma.veze where user_id = ja)),
    p_istjece, p_osvjezi_istjece, p_opseg, null
  )
  on conflict (user_id) do update set
    health_user_id = excluded.health_user_id,
    legacy_user_id = excluded.legacy_user_id,
    pristup_token = excluded.pristup_token,
    osvjezi_token = excluded.osvjezi_token,
    istjece = excluded.istjece,
    osvjezi_istjece = coalesce(excluded.osvjezi_istjece, forma.veze.osvjezi_istjece),
    opseg = excluded.opseg,
    zadnja_greska = null;
end;
$$;

revoke all on function forma.veza_postavi(text, text, text, text, timestamptz, text, timestamptz, uuid) from public;
revoke all on function forma.veza_postavi(text, text, text, text, timestamptz, text, timestamptz, uuid) from anon;
grant execute on function forma.veza_postavi(text, text, text, text, timestamptz, text, timestamptz, uuid) to authenticated, service_role;

revoke all on function forma.aktivnost_upisi(jsonb, uuid) from public;
revoke all on function forma.aktivnost_upisi(jsonb, uuid) from anon;
grant execute on function forma.aktivnost_upisi(jsonb, uuid) to authenticated, service_role;

revoke all on function forma.uredaji_upisi(jsonb, uuid) from public;
revoke all on function forma.uredaji_upisi(jsonb, uuid) from anon;
grant execute on function forma.uredaji_upisi(jsonb, uuid) to authenticated, service_role;

revoke all on function forma.veza_sync_zapis(text, boolean, uuid) from public;
revoke all on function forma.veza_sync_zapis(text, boolean, uuid) from anon;
grant execute on function forma.veza_sync_zapis(text, boolean, uuid) to authenticated, service_role;

revoke all on function forma.veza_za_sync() from public;
revoke all on function forma.veza_za_sync() from anon;
revoke all on function forma.veza_za_sync() from authenticated;
grant execute on function forma.veza_za_sync() to service_role;
