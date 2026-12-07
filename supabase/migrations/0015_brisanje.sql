-- 0015: korisnik sam brise svoj racun.
--
-- Brise se red u auth.users. Sve tablice u shemi forma vezane su na njega s
-- "on delete cascade", pa s njim nestaju profil, check-ini, treninzi i serije,
-- obroci, dani, veza s Googleom, aktivnost s Fitbita, API kljucevi i vlastiti
-- proizvodi. Slike iz storagea aplikacija brise prije ovoga, preko Storage
-- API-ja, jer Supabase ne dopusta brisanje datoteka izravno iz SQL-a.

-- Okidac iz 0014 biljezi obrisani dan i kad red nestaje zbog brisanja racuna.
-- Tada korisnika vise nema, pa bi upis u forma.dani pao na stranom kljucu i
-- srusio cijelo brisanje (i preko Supabase admin API-ja). Zato se dan biljezi
-- samo dok korisnik postoji.
create or replace function forma.oznaci_dan() returns trigger
language plpgsql security definer set search_path = forma, public as $$
declare
  v_vrsta text := case tg_table_name when 'meals' then 'hrana' when 'sessions' then 'log' else 'checkin' end;
begin
  if tg_op in ('UPDATE', 'DELETE') and exists (select 1 from auth.users where id = old.user_id) then
    insert into forma.dani (user_id, vrsta, datum, updated_at) values (old.user_id, v_vrsta, old.date, now())
    on conflict (user_id, vrsta, datum) do update set updated_at = excluded.updated_at;
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    insert into forma.dani (user_id, vrsta, datum, updated_at) values (new.user_id, v_vrsta, new.date, now())
    on conflict (user_id, vrsta, datum) do update set updated_at = excluded.updated_at;
  end if;
  return null;
end $$;

create or replace function forma.obrisi_racun()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'nisi prijavljen' using errcode = '28000';
  end if;
  delete from auth.users where id = v_uid;
end;
$$;

revoke all on function forma.obrisi_racun() from public;
revoke all on function forma.obrisi_racun() from anon;
grant execute on function forma.obrisi_racun() to authenticated;
