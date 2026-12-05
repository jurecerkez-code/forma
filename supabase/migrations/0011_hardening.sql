-- 0011: veza pamti i istek refresh tokena, tokeni nedostupni klijentu, uredaji_treninzi samo citanje

alter table forma.veze add column if not exists osvjezi_istjece timestamptz;

-- stara funkcija nije primala istek refresh tokena, pa se nikad nije znalo kad veza pada
drop function if exists forma.veza_postavi(text, text, text, text, timestamptz, text);

create or replace function forma.veza_postavi(
  p_health_user_id text,
  p_legacy_user_id text,
  p_pristup text,
  p_osvjezi text,
  p_istjece timestamptz,
  p_opseg text,
  p_osvjezi_istjece timestamptz default null
) returns void
language plpgsql
security definer
set search_path = forma, public
as $$
declare
  ja uuid := auth.uid();
begin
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

revoke all on function forma.veza_postavi(text, text, text, text, timestamptz, text, timestamptz) from public;
revoke all on function forma.veza_postavi(text, text, text, text, timestamptz, text, timestamptz) from anon;
grant execute on function forma.veza_postavi(text, text, text, text, timestamptz, text, timestamptz) to authenticated, service_role;

-- stanje veze bez tokena, plus istek pristupnog i osvjezavajuceg tokena
create or replace function forma.veza_stanje() returns jsonb
language sql
security definer
set search_path = forma, public
as $$
  select case when v.user_id is null then null else jsonb_build_object(
    'health_user_id', v.health_user_id,
    'povezano', true,
    'zadnji_sync', v.zadnji_sync,
    'zadnja_greska', v.zadnja_greska,
    'opseg', v.opseg,
    'istjece', v.istjece,
    'osvjezi_istjece', v.osvjezi_istjece
  ) end
  from (select 1) x
  left join forma.veze v on v.user_id = auth.uid();
$$;

-- tokeni se citaju samo kroz veza_dohvati, koja je security definer
revoke select, insert, update, delete on forma.veze from authenticated;
revoke select, insert, update, delete on forma.veze from anon;

-- uredaji_treninzi se pisu iskljucivo kroz uredaji_upisi
drop policy if exists "own rows" on forma.uredaji_treninzi;
drop policy if exists "own rows read" on forma.uredaji_treninzi;
create policy "own rows read" on forma.uredaji_treninzi
  for select to authenticated using (user_id = (select auth.uid()));
