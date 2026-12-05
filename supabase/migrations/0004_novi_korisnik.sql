-- Svaki novi Google racun dobije svoj red u forma.profiles, odmah pri prijavi.
-- Bez ovoga korisnik postoji u auth.users ali ga aplikacija ne vidi kao profil.

create or replace function public.forma_novi_korisnik()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into forma.profiles (id, name)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data->>'full_name', ''),
      nullif(new.raw_user_meta_data->>'name', ''),
      split_part(coalesce(new.email, ''), '@', 1)
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists forma_novi_korisnik on auth.users;
create trigger forma_novi_korisnik
  after insert on auth.users
  for each row execute function public.forma_novi_korisnik();
