# Arhitektura

Jedna aplikacija, jedna baza, jedan zapis po danu. Nema microservisa, nema reda poslova, nema drugog izvora istine.

## Servisi

- **GitHub** je izvor istine. `main` je jedina grana i svaki push diže CI.
- **Vercel** sam objavi svaki push na `main`. Dnevni cron u 4:30 UTC povlači Fitbit.
- **Supabase** drži bazu, prijavu i slike u Frankfurtu, u shemi `forma`. `keepalive` ga budi svaki dan u 5:17 UTC.

## Tijek podatka

1. Uređaj piše u `localStorage` (ključevi `forma:log`, `forma:checkin`, `forma:hrana`, `forma:profil`). Aplikacija radi bez mreže, i pretraga namirnica, jer je baza statična datoteka koju čuva servisni radnik.
2. Svaki zapis dobije vrijeme promjene u `forma:izmjena` i ide u red (`forma:red`).
3. `lib/sync.ts` čisti dan kroz `src/domain/paket.ts` (zarez u točku, bez lokalnih slika) i šalje ga jednim pozivom `forma.gurni_dan(vrsta, datum, podaci)`. Slike snimljene bez mreže prvo idu u storage, pa tek onda dan.
4. Dan izlazi iz reda tek kad baza potvrdi upis. Ako baza odbije zapis, ostaje u redu s porukom, a traka gore piše da nije spremljen.
5. `povuciPromjene(kursor)` vrati samo dane promijenjene od zadnjeg puta, po stranicama od 200, iz `forma.promjene` (migracija 0014). Okidači na `meals`, `sessions` i `checkins` bilježe svaku promjenu i brisanje u `forma.dani`, pa se i obrisan dan prenese na druge uređaje. Kursor se vraća 2 minute unatrag da ništa ne promakne. Noviji zapis pobjeđuje, a dan koji čeka u redu se ne gazi.
6. Uređaj pamti čiji je zapis (`forma:vlasnik`). Ako se prijavi drugi račun, lokalni zapis prethodnog se briše prije spajanja, pa ne može otići na tuđi račun.
7. Odjava pokuša isprazniti red, pa briše sve `forma:*` ključeve i stranice servisnog radnika. Server uz to šalje `Clear-Site-Data`.

Profil je na računu izvor istine. Uređaj ga drži samo zato da Hrana i Trening rade bez mreže. Novi račun bez tijela i cilja ide na `/dobrodosli`, tri koraka, i tek onda na Danas.

## Veze u bazi

```
auth.users
  └── forma.profiles     1:1   id = auth.users.id
  └── forma.checkins     1:n   user_id, jedinstveno (user_id, date)
  └── forma.sessions     1:n   user_id, jedinstveno (user_id, date, day_key)
        └── forma.sets   1:n   session_id, jedinstveno (session_id, exercise, set_no)
  └── forma.meals        1:n   user_id, datum nije jedinstven jer dan ima više obroka; grama, nutrijenti, izvor
  └── forma.dani         1:n   (user_id, vrsta, datum), vrijeme zadnje promjene dana
  └── forma.moji_proizvodi 1:n proizvodi s barkodom upisani s deklaracije, vidi ih samo vlasnik
forma.proizvodi                keš Open Food Factsa po barkodu, čitaju svi prijavljeni, piše samo server
```

Brisanje korisnika briše sve njegovo (`on delete cascade`). Brisanje treninga briše njegove serije. Korisnik sam briše račun kroz `forma.obrisi_racun()` (migracija 0015); aplikacija prije toga obriše slike iz storagea i opozove Google token.

Funkcije u shemi: `novi_profil`, `dotakni`, `gurni_dan`, `promjene`, `oznaci_dan`, `u_broj`, `veza_za_sync`, `aktivnost_upisi`, `uredaji_upisi`, `veza_postavi`, `veza_dohvati`, `veza_brisi`, `veza_stanje`, `veza_sync_zapis`, `api_novi_kljuc`, `api_kljucevi_lista`, `api_kljuc_opozovi`, `api_podaci`, `obrisi_racun`.

## Privatnost

Forma nema dijeljenja. Svatko vidi samo svoje redove, svoje slike i svoj Fitbit. Migracija `0013_privatno.sql` je uklonila tablicu `connections`, kod u profilu, funkcije `povezan`, `nadji_kod` i `odobri_vezu` i svaku politiku koja je tuđem računu davala čitanje. Stara politika na `connections` dopuštala je da onaj tko traži pristup sam postavi status na `active`; taj put više ne postoji.

## Sigurnost

- RLS je uključen na svim tablicama. Svatko čita i piše samo svoje redove (`user_id = auth.uid()`).
- Pisanje je dopušteno samo u svoje redove (`user_id = auth.uid()`).
- `anon` nema nikakva prava na schema `forma`. Svaki upit bez prijave puca na dozvolama.
- `gurni_dan` je jedina ulazna točka za pisanje dana. Provjeri prijavu, raspon datuma i veličinu zapisa (64 kB) prije ijednog upisa.
- Sve u jednom pozivu je jedna transakcija: obroci se brišu i upisuju zajedno, serije isto. Nema pola dana.
- Baza sama provjeri raspone (težina 20 do 400 kg, kcal do 5000, serije do 80, ponavljanja do 200) pa loš zapis ne može ući ni kroz grešku u kodu.
- Slike idu u bucket `checkini`, putanja počinje `auth.uid()`, pa tuđu sliku nitko ne može ni pročitati ni pregaziti.

## Provjereno

CI svaki push pusti sve migracije redom na prazan Postgres 16 (`supabase/test/0000_supabase_okvir.sql` glumi Supabase role, `auth` i `storage`), pa `supabase/test/provjera.sql`:

- Tablica `connections` i funkcije dijeljenja ne postoje.
- Ana upiše check-in s "61,5", trening s "42,5" i obrok. Baza spremi 61.5, obujam 740 kg, program iz ključa dana, i odbaci sliku poslanu kao data: URL.
- Bruno vidi 0 Aninih checkina, treninga, serija, obroka, slika, dana i promjena, i samo svoj profil.
- Obrisan dan stigne kroz `forma.promjene`, vlastiti program veći od 32 kB se odbije, `forma.proizvodi` nije moguće pisati s klijenta.
- Ana obriše račun: nestane sve njeno, Brunovo ostane; bez prijave brisanje ne prolazi.
- `anon` ne može čitati tablice ni brisati račune.

Ista provjera na shemi prije `0013` pada na prvom koraku, a ručno je potvrđeno da je tamo Bruno mogao sam odobriti vezu i vidjeti Anin profil.

Uz to `npm run bdd` vrti pravi produkcijski build protiv lažnog Supabasea (`tools/lazni-supabase.mjs`): Dobrodošli u tri koraka, obrok s Hrane na Danas i na račun, namirnica s vitaminima, barkod preko Open Food Factsa, proizvod s deklaracije, `/ljudi` vodi na Profil, odjava briše uređaj, preuzimanje podataka i brisanje računa, sljedeći dan i prijedlog težine s odmorom, trening bez mreže s obje slike vježbe, vlastiti program nakon ponovne prijave.

## Uređaj i aktivnost

Fitbit ne piše u dnevnik, piše u svoje dvije tablice. Dnevnik ostaje ručni i radi bez mreže.

```
forma.veze             1:1   user_id, pruzatelj, pristup_token, osvjezi_token, istjece, zadnji_sync, zadnja_greska
forma.aktivnost        1:n   user_id, datum, jedinstveno (user_id, datum)
forma.uredaji_treninzi 1:n   user_id, vanjski_id, jedinstveno (user_id, vanjski_id)
```

```mermaid
sequenceDiagram
    participant S as forma (server)
    participant V as forma.veze
    participant G as Google Health v4
    participant A as forma.aktivnost
    participant T as forma.uredaji_treninzi
    S->>V: procitaj pristup_token i refresh_token
    alt token istekao
        S->>G: refresh_token
        G-->>S: novi pristup_token
        S->>V: upisi novi token
    end
    S->>G: steps, resting HR, HRV, SpO2, disanje, san (dailyRollUp i dataPoints)
    G-->>S: dnevne tocke
    S->>A: aktivnost_upisi(jsonb), upsert po (user_id, datum)
    S->>G: exercise sesije
    G-->>S: treninzi sa zonama
    S->>T: uredaji_upisi(jsonb), upsert po (user_id, vanjski_id)
    S->>V: zadnji_sync = now(), zadnja_greska = null
```

Dvije tablice, dva upserta, nijedan duplikat pri ponovnom povlačenju.

`lib/health.ts` čita Google Health v4 i vraća `Dan[]` i treninge. `lib/health-sync.ts` to upisuje kroz `forma.aktivnost_upisi` i `forma.uredaji_upisi`, dvije funkcije koje rade upsert po ključu iz tablice. Ponovni sync istog dana ne pravi drugi red.

Google Health vraća `dailyRollUp` kao POST za dnevne metrike, a `dataPoints` s filterom za intervale (san, zone). Brojevi dolaze kao stringovi, sve prolazi kroz `broj()`.

## AI pristup

```
forma.api_kljucevi      1:n   user_id, prefiks, hash (SHA-256), naziv, zadnji_put, opozvan
```

Ključ se prikazuje jednom, u bazi je samo hash. `forma.api_podaci(kljuc)` je jedina funkcija koju rute zovu, sve ostalo je čitanje kroz nju.

## Ekrani i preusmjeravanja

`/` Danas, `/dobrodosli`, `/treniraj`, `/hrana`, `/checkin`, `/kardio`, `/kalendar`, `/izvjestaj`, `/profil`.
`/kljuc` i `/spremnost` vode na `/profil` odnosno `/`. `/nalog`, `/ljudi` i `/u/[id]` trajno vode na `/profil`.

Na telefonu donja traka nosi Danas, Trening, Hranu i Check-in, a ostalo je pod Više. Na širem ekranu sve stoji u jednom redu.

## Zapis na uređaju

Zapis se drži na uređaju (`localStorage`) i red čekanja ga gura na račun kad si prijavljen. Ključevi: `forma:log`, `forma:racun`, `forma:red`, `forma:vlasnik`, `forma:vlastiti`, `forma:profil`, `forma:dan`, `forma:hrana`, `forma:checkin`, `forma:program`, `forma:izmjena`, `forma:vrijeme`, `forma:kursor`, `forma:proizvodi`. Odjava ih sve briše.
