# Arhitektura

Jedna aplikacija, jedna baza, jedan zapis po danu. Nema microservisa, nema reda poslova, nema drugog izvora istine.

## Tijek podatka

1. Uređaj piše u `localStorage` (ključevi `forma:log`, `forma:checkin`, `forma:hrana`, `forma:profil`). Aplikacija radi bez mreže.
2. Svaki zapis dobije vrijeme promjene u `forma:izmjena`.
3. `lib/sync.ts` pošalje cijeli dan preko jednog poziva `forma.gurni_dan(vrsta, datum, podaci)`.
4. Ako mreže nema, dan ide u red (`forma:red`) i pošalje se kad se veza vrati.
5. `povuciSve()` jednim upitom dohvati sve checkine, treninge sa serijama i obroke, pa se miješa po vremenu: noviji zapis pobjeđuje.

## Veze u bazi

```
auth.users
  └── forma.profiles     1:1   id = auth.users.id
  └── forma.checkins     1:n   user_id, jedinstveno (user_id, date)
  └── forma.sessions     1:n   user_id, jedinstveno (user_id, date, day_key)
        └── forma.sets   1:n   session_id, jedinstveno (session_id, exercise, set_no)
  └── forma.meals        1:n   user_id, datum nije jedinstven jer dan ima više obroka
  └── forma.connections  n:n   owner_id i viewer_id, jedinstveno (owner_id, viewer_id)
```

Brisanje korisnika briše sve njegovo (`on delete cascade`). Brisanje treninga briše njegove serije.

## Dijeljenje

1. Osoba A ima kod u `profiles.code` (8 znakova).
2. Osoba B upiše kod, nastaje red u `connections` sa `status = 'pending'`.
3. A odobri, `status = 'active'` u oba smjera.
4. Tek tada `forma.povezan(a, b)` vraća `true` i B vidi A preko politika, ništa prije toga.
5. Prekid veze je brisanje reda ili `status = 'revoked'`, pristup odmah prestaje.

## Sigurnost

- RLS je uključen na svih šest tablica. Svatko vidi svoje, tuđe samo ako je veza aktivna.
- Pisanje je dopušteno samo u svoje redove (`user_id = auth.uid()`).
- `anon` nema nikakva prava na schema `forma`. Svaki upit bez prijave puca na dozvolama.
- `gurni_dan` je jedina ulazna točka za pisanje dana. Provjeri prijavu, raspon datuma i veličinu zapisa (64 kB) prije ijednog upisa.
- Sve u jednom pozivu je jedna transakcija: obroci se brišu i upisuju zajedno, serije isto. Nema pola dana.
- Baza sama provjeri raspone (težina 20 do 400 kg, kcal do 5000, serije do 80, ponavljanja do 200) pa loš zapis ne može ući ni kroz grešku u kodu.
- Slike idu u bucket `checkini`, putanja počinje `auth.uid()`, pa tuđu sliku nitko ne može ni pročitati ni pregaziti.

## Provjereno

Test u jednoj transakciji, pa `rollback`:

- Osoba A upiše obrok, trening i checkin. Vidi ih: 1 obrok, 2 serije, obujam 1200 kg, težina 86.2.
- Osoba B bez veze vidi 0 obroka, 0 treninga, 0 serija, 0 checkina, 0 tuđih profila.
- B zatraži pristup, dok je `pending` još vidi 0. A odobri, B tada vidi A obrok i dva profila (svoj i A).
- Osoba C vidi 0 obroka i samo svoj profil.
- `anon` ne može ni čitati tablice.

SQL koji to postavlja je u `supabase/migrations/0001_forma.sql`. Idempotentan je, može se pustiti na prazan projekt ili na postojeći.

## Uređaj i aktivnost

Fitbit ne piše u dnevnik, piše u svoje dvije tablice. Dnevnik ostaje ručni i radi bez mreže.

```
forma.veze             1:1   user_id, pruzatelj, pristup_token, osvjezi_token, istjece, zadnji_sync, zadnja_greska
forma.aktivnost        1:n   user_id, datum, jedinstveno (user_id, datum)
forma.uredaji_treninzi 1:n   user_id, vanjski_id, jedinstveno (user_id, vanjski_id)
```

`lib/health.ts` čita Google Health v4 i vraća `Dan[]` i treninge. `lib/health-sync.ts` to upisuje kroz `forma.aktivnost_upisi` i `forma.uredaji_upisi`, dvije funkcije koje rade upsert po ključu iz tablice. Ponovni sync istog dana ne pravi drugi red.

Google Health vraća `dailyRollUp` kao POST za dnevne metrike, a `dataPoints` s filterom za intervale (san, zone). Brojevi dolaze kao stringovi, sve prolazi kroz `broj()`.

## AI pristup

```
forma.api_kljucevi      1:n   user_id, prefiks, hash (SHA-256), naziv, zadnji_put, opozvan
```

Ključ se prikazuje jednom, u bazi je samo hash. `forma.api_podaci(kljuc)` je jedina funkcija koju rute zovu, sve ostalo je čitanje kroz nju.

## Ekrani i preusmjeravanja

`/` Danas, `/kardio`, `/treniraj`, `/hrana`, `/kalendar`, `/checkin`, `/nalog`, `/ljudi`, `/u/[id]`.
`/profil`, `/kljuc` i `/spremnost` su preusmjeravanja na `/nalog` odnosno `/`. Jedna osoba ima jedan ekran, ne tri.
