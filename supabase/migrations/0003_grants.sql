-- Shemu forma mora vidjeti i anon i authenticator.
-- authenticator je rola s kojom se PostgREST spaja, anon je ona u koju se prebaci
-- kad zahtjev nema korisnika. Bez USAGE na shemi PostgREST vrati 401 prije RLS-a.
grant usage on schema forma to anon, authenticator;

-- Tablice ostaju bez granta za anon. Neprijavljeni klijent ne smije čitati ništa,
-- RLS na tablicama ionako nema politiku za anon.
grant usage on schema forma to authenticated;
