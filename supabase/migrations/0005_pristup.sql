-- Popravci nakon prvog postavljanja baze.

-- 0004 je napravio drugi trigger za istu stvar. 0001 ga vec ima (forma.novi_profil).
drop trigger if exists forma_novi_korisnik on auth.users;
drop function if exists public.forma_novi_korisnik();

-- anon i service_role nisu imali pristup schemi forma, pa je svaki REST poziv
-- s service kljucem padao na 'permission denied for schema forma'.
grant usage on schema forma to anon, service_role;
grant all on all tables in schema forma to service_role;
grant all on all sequences in schema forma to service_role;
grant execute on all functions in schema forma to authenticated, service_role;
