<div align="center">
  <img src="docs/images/hero.png" alt="Forma: kalorije, makro i mikro nutrijenti, treninzi i progressive overload, tri režima, sedam šablona treninga" width="100%">
</div>

<p align="center">
  <a href="https://github.com/jurecerkez-code/forma/actions/workflows/ci.yml"><img src="https://github.com/jurecerkez-code/forma/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/testovi-292%20prolaze-2f5d46" alt="292 testa">
  <img src="https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white" alt="TypeScript strict">
  <img src="https://img.shields.io/badge/namirnice-3.096-b4471f" alt="3.096 namirnica">
  <img src="https://img.shields.io/badge/baza-12%20tablica-6f6a5e" alt="12 tablica">
</p>

<h3 align="center">Kalorije, makro i mikro nutrijenti, treninzi i napredak po mjesecima. Svatko ima svoj račun i vidi samo svoje.</h3>

<p align="center">
  Motor je gotov i pokriven testovima. Aplikacija je živa, prijava ide preko Googlea, zapis se veže na račun.
  <br>
  <a href="#što-danas-radi">Što radi</a> ·
  <a href="#kako-je-sve-povezano">Kako je povezano</a> ·
  <a href="#baza-i-sigurnost">Baza</a> ·
  <a href="docs/kako-je-napravljeno.md">Kako je napravljeno</a> ·
  <a href="PLAN.md">Plan</a> ·
  <a href="#brzi-start">Brzi start</a>
</p>

<p align="center">
  <b>Živo:</b> <a href="https://forma-five-beryl.vercel.app">forma-five-beryl.vercel.app</a>
</p>

<div align="center">
  <img src="docs/images/danas-fitbit.png" alt="Ekran Danas: spremnost 95 od 100, kardio zone, san, koraci i kalorije iz Fitbita" width="860">
  <br>
  <sub>Danas, sa stvarnim podacima od 5.12.2026: spremnost 95, 9 h 8 min sna, 48 aktivnih zona minuta, 1.515 koraka.</sub>
</div>

---

## Sadržaj

1. [Zašto](#zašto)
2. [Što danas radi](#što-danas-radi)
3. [Kako je sve povezano](#kako-je-sve-povezano)
4. [Baza i sigurnost](#baza-i-sigurnost)
5. [Kako je napravljeno](docs/kako-je-napravljeno.md)
6. [Tri režima](#tri-režima)
7. [Osam šablona treninga](#osam-šablona-treninga)
8. [Kako se računa](#kako-se-računa)
9. [Progresija i deload](#progresija-i-deload)
10. [Nutrijenti](#nutrijenti)
11. [Brzi start](#brzi-start)
12. [AI pristup](#ai-pristup)
13. [Google Health (Fitbit)](#google-health-fitbit)
14. [Struktura repoa](#struktura-repoa)
15. [Gate za dizajn](#gate-za-dizajn)
16. [Što je sljedeće](#što-je-sljedeće)

---

## Zašto

Trener koji mi je vodio prehranu i trening košta mjesečno, a sve što radi svodi se na pet formula i jednu tablicu. Kahunas to naplaćuje kao proizvod. Forma je isti posao, bez pretplate i bez tuđeg mišljenja o tome što bih trebao raditi.

Dvije stvari me zanimaju: da brojevi budu točni i da se vide kroz vrijeme. Zato prvo gradim motor koji se može dokazati testovima, a ekran dolazi na vrh kad motor drži.

---

## Što danas radi

| Modul | Što radi | Fajl |
|---|---|---|
| Kalorije | Mifflin-St Jeor i Katch-McArdle, šest razina aktivnosti, ciljni tjedni tempo | `src/domain/tdee.ts` |
| Režimi | cut, maintain, gain_muscle, svaki s odvojenim danom treninga i odmora | `src/domain/regimes.ts` |
| Vlastiti plan | tvoj postotak cilja, tvoj protein po kg, tvoj udio ugljikohidrata | `src/domain/regimes.ts` |
| Hrana | namirnice, obroci, dnevni zbroj makra i mikra | `src/domain/food.ts` |
| Nutrijenti | 36 nutrijenata s EU referentnim vrijednostima | `src/domain/nutrients.ts` |
| Trening | vježbe, serije, RIR, e1RM, tonnage | `src/domain/training.ts` |
| Šabloni | PPL, Upper/Lower, Full Body, Bro Split, Arnold, Mentzer Heavy Duty, Doma bez opreme, Jurin program, custom | `src/domain/programs.ts` |
| Progresija | dvostruka progresija, autoregulacija po RIR-u, mjesečna provjera, deload | `src/domain/progression.ts` |
| Trening po redu | sljedeći dan programa, prijedlog težine za danas, odmor između setova, zaboravljen trening se zatvara sam | `src/domain/plan.ts`, `app/treniraj/Sesija.tsx` |
| Metrike | trend težine, readiness iz HRV-a, pulsa i sna, adherencija, nizovi navika | `src/domain/metrics.ts` |
| Baza namirnica | 3.096 namirnica iz ANSES CIQUAL 2020 s vitaminima i mineralima, hrvatski nazivi za čestu hranu i domaća jela, pretraga bez kvačica, radi bez mreže | `public/podaci/namirnice.json`, `src/domain/pretraga.ts`, `scripts/namirnice.py` |
| Barkod | skeniranje kamerom (Android BarcodeDetector, iPhone zxing WebAssembly), Open Food Facts s kešom, proizvod koji fali upisuje se s deklaracije | `lib/Skener.tsx`, `app/api/namirnica/[code]/route.ts`, `src/domain/off.ts` |
| Prijava | Google preko Supabase Autha, jedan popis zaštićenih stranica u proxyju (Next 16 middleware) | `proxy.ts` |
| Dobrodošli | tri koraka za novi račun: tijelo, cilj i tjedan, pa odmah tvoji brojevi | `app/dobrodosli` |
| Sinkronizacija | zapis prvo lokalno, pa red čekanja i push na račun; zarez u brojevima, slike bez mreže i promjena računa riješeni prije slanja | `lib/sync.ts`, `src/domain/paket.ts` |
| Privatnost | nema dijeljenja; odjava briše uređaj, drugi račun na istom uređaju ne vidi ni ne šalje tuđe; preuzimanje svih podataka i brisanje računa | `supabase/migrations/0013_privatno.sql`, `0015_brisanje.sql`, `app/api/izvoz`, `lib/ObrisiRacun.tsx` |
| Check-in | težina, struk, ruka, bedro i tri slike u privatni storage | `app/checkin`, `lib/slike.ts` |
| Kalendar | mjesec s oznakama za trening, check-in i hranu | `app/kalendar` |
| Fitbit | Google Health u četiri koraka: koraci i kalorije, san po fazama, HRV i puls, zone i treninzi | `lib/health.ts`, `lib/health-sync.ts` |
| Danas | hrana prema cilju dana, trening i check-in bez Fitbita; s Fitbitom spremnost, san, kardio zone i koraci | `app/page.tsx`, `app/DanasPlan.tsx` |
| Kardio | treninzi po danu i vrijeme po zonama iz Fitbita | `app/kardio` |
| AI pristup | ključ, REST i MCP, sve samo za čitanje | `app/api/v1`, `app/api/mcp` |

314 testova u 31 fajlu. Nijedan test ne dira mrežu, bazu ni sistemski sat. Datumi se ubacuju, ne čitaju. Uz to CI pusti sve migracije na prazan Postgres i provjeri privatnost i brisanje računa, a dvadeset i tri scenarija u `features/` prolaze cijeli put kroz pravi build.

### Kardio

<div align="center">
  <img src="docs/images/kardio.png" alt="Kardio: zadnjih sedam dana, aktivne zone minute, kalorije i treninzi po danu" width="860">
</div>

### Profil

<div align="center">
  <img src="docs/images/profil.png" alt="Profil: tijelo i ciljevi, Fitbit veza, AI ključ" width="860">
</div>

Slike nisu crtane rukom: `node tools/screens.mjs` ih snimi s produkcije u 1440 px, s pravim podacima. E-mail je maskiran prije snimke.

---

## Kako je sve povezano

```mermaid
flowchart LR
    L["Laptop<br/>npm run dev"] --> G["GitHub<br/>jurecerkez-code/forma"]
    G --> CI["GitHub Actions<br/>typecheck, test, dizajn, build,<br/>migracije, scenariji"]
    G --> V["Vercel<br/>deploy s main grane"]
    V --> S["Supabase<br/>projekt forma, Frankfurt"]
    V --> CR["Vercel cron<br/>Google Health sync u 4:30 UTC"]
    CR --> S
    L --> S
    CI --> K["keepalive<br/>svaki dan u 5:17 UTC"]
    K --> S
```

Tijekom sinkronizacije:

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

Tri servisa, tri jasne uloge:

- **GitHub** je izvor istine. `main` je jedina grana, svaki push diže CI koji vrti `typecheck`, `test`, `design:check` i `build`, pusti sve migracije na prazan Postgres i prođe scenarije iz `features/` nad pravim buildom. Repo je javan dok se sve ne završi, pa u njega ne ide ništa osim koda i primjera env varijabli.
- **Vercel** je povezan na `jurecerkez-code/forma` kroz Git integraciju. Push na `main` sam napravi produkcijski deploy na `forma-five-beryl.vercel.app`. Ručni `vercel --prod` treba samo kad se mijenjaju env varijable.
- **Supabase** drži bazu, prijavu i slike. Projekt `wlninanpqzgrjymohcsm`, regija Frankfurt, shema `forma`, odvojen od ostalih projekata. Migracije su u repou i idu gore s CLI-jem.

Envarijable, iste lokalno i na Vercelu:

```
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SCHEMA=forma
```

Lokalno stoje u `.env.local`, koji je u `.gitignore`. U repo ide samo `.env.example` s praznim vrijednostima. Na Vercelu se upisuju u Project Settings > Environment Variables za production, preview i development. Anon ključ je javan po dizajnu, sigurnost nosi RLS u bazi, nikad ključ.

Postavke projekta, jednom po projektu (dashboard ili Management API):

| Gdje | Što |
|---|---|
| Settings > API | Exposed schemas: `public, forma` |
| Auth > URL Configuration | Site URL `https://forma-five-beryl.vercel.app`, redirect `https://forma-five-beryl.vercel.app/**` |
| Auth > Providers > Google | Client ID i secret iz Google Cloudu, provider uključen |
| Google Cloud > OAuth client | Authorized redirect `https://wlninanpqzgrjymohcsm.supabase.co/auth/v1/callback` |

Shema ide na bazu ovako:

```bash
supabase link --project-ref wlninanpqzgrjymohcsm
supabase db push --remote
supabase migration list --remote
```

---

## Baza i sigurnost

Dvanaest tablica u shemi `forma`: `profiles`, `checkins`, `sessions`, `sets`, `meals`, `dani`, `aktivnost`, `uredaji_treninzi`, `veze`, `api_kljucevi`, `moji_proizvodi` i `proizvodi`. Sve imaju uključen RLS. Jedanaest je osobnih, svaki red nosi `user_id`. Jedina zajednička je `proizvodi`, keš proizvoda s Open Food Factsa: čitaju je svi prijavljeni, a piše samo server sa service rolom, da nitko ne može podmetnuti krive brojeve.

Pravila, ukratko:

- Vidiš samo svoj red, osim zajedničkog keša proizvoda. Dijeljenja nema: `0013_privatno.sql` je uklonio veze između ljudi i svaku politiku koja je tuđem računu davala čitanje.
- Pišeš isključivo svoj red. Nijedna politika ne dopušta upis u tuđe ime. U `dani` ne piše nitko ručno, nego okidač kad se promijeni obrok, trening ili check-in, pa uređaj povlači samo promjene.
- Jedan dan hrane, treninga ili check-ina ide kroz `gurni_dan` RPC, sve u jednoj transakciji, pa nema pola zapisa.
- `gurni_dan` provjerava raspon svakog broja prije upisa. Težina, ponavljanja, makro, sve ima granicu.
- Slike su u bucketu `checkini`, putanja je `<user_id>/...`, vlasnik piše i čita, nitko drugi ih ne vidi.

Funkcije u shemi: `novi_profil`, `dotakni`, `gurni_dan`, `promjene`, `oznaci_dan`, `u_broj`, `veza_za_sync`, `aktivnost_upisi`, `uredaji_upisi`, `veza_postavi`, `veza_dohvati`, `veza_brisi`, `veza_stanje`, `veza_sync_zapis`, `api_novi_kljuc`, `api_kljucevi_lista`, `api_kljuc_opozovi`, `api_podaci`, `obrisi_racun`.

---

## Tri režima

Šablon: muško, 28 godina, 180 cm, 80 kg, umjereno aktivan, 4 treninga tjedno. Ovo su stvarni brojevi iz koda, ne procjena.

| Režim | Dan | kcal | Protein | Ugljikohidrati | Masti |
|---|---|---|---|---|---|
| cut | trening | **2398** | 176 | 180 | 108 |
| cut | odmor | **1983** | 176 | 74 | 109 |
| maintain | trening | **2997** | 144 | 337 | 119 |
| maintain | odmor | **2479** | 144 | 217 | 115 |
| gain_muscle | trening | **3296** | 160 | 453 | 94 |
| gain_muscle | odmor | **2727** | 160 | 307 | 95 |

Dan treninga nosi 8% više kalorija, dan odmora vraća razliku. Tjedan ostaje na kalorijama režima: kod cuta to je 2220 kcal prosječno, i poklapa se do decimale.

Režim nosi i provjeru obećanja. Iz kalorija se računa očekivana promjena težine po tjednu i uspoređuje s pojasom režima. Ako šablon na tvoje tijelo ne drži ono što obećava, vidi se prije nego što ga odabereš.

Sva tri su šabloni. Ako želiš -0.3 kg tjedno, 2.4 g proteina po kg i 35% ugljikohidrata, to je vlastiti plan i računa se istim putem.

---

## Osam šablona treninga

| Šablon | Dana/tj | Rotacija | Ciljni RIR |
|---|---|---|---|
| Push / Pull / Legs | 6 | push, pull, legs, push B, pull B, legs B | 2 |
| Upper / Lower | 4 | upper A, lower A, upper B, lower B | 2 |
| Full Body | 3 | A, B, C | 2 |
| Bro Split | 5 | prsa, leđa, ramena, ruke, noge | 1 do 2 |
| Arnold Split | 6 | prsa+leđa, ramena+ruke, noge, pa B varijante | 2 |
| Mentzer Heavy Duty | 3 | prsa+leđa, noge, ramena+ruke | 0, sve do otkaza, 1 serija |
| Doma bez opreme | 2 do 3 | jedan trening za cijelo tijelo, ponavlja se | 2 |
| Jurin program | 4 | upper 1, lower, upper 2, ruke | 1 do 2 |
| Vlastiti | koliko hoćeš | slažeš sam | biraš |

Svi šabloni se mjere na isti način: tvrde serije po mišiću po tjednu, e1RM po vježbi, promjena po mjesecu. Mentzer nije poseban motor, samo najkraći raspored. 51 vježba dolazi s opisom i slikom izvođenja iz `data/exercises.json`.

---

## Kako se računa

```mermaid
flowchart TD
    P["Profil: spol, godine, visina, težina, aktivnost, postotak masti"] --> TDEE["TDEE: Mifflin-St Jeor ili Katch-McArdle"]
    TDEE --> R["Režim: cut, maintain, gain_muscle"]
    R --> D["Dan: trening ili odmor"]
    D --> M["Makro: protein po kg, ugljikohidrati po udjelu, mast ostatak"]
    M --> C["Dnevni ciljevi, spremni za praćenje"]

    P2["Tjelesna težina po danu"] --> T["Trend i tjedni prosjek"]
    T --> ADJ["Korekcija kalorija za sljedeći tjedan"]

    S["Serija: težina, ponavljanja, RIR"] --> E["e1RM i tonnage"]
    E --> V["Tjedni volumen po mišiću"]
    E --> MO["Mjesečna provjera: raste, stoji, pada"]
    MO --> DL["Prijedlog deloada"]
```

Mast je uvijek ostatak kalorija nakon proteina i ugljikohidrata, nikad ispod 0.6 g/kg. Protein se ne diže iznad 2.6 g/kg jer iznad toga nema dokazanog efekta.

---

## Progresija i deload

Dvostruka progresija, bez magije:

1. Puni raspon ponavljanja na istoj težini.
2. Kad sve serije dođu do vrha raspona, dodaj korak (2.5 kg velika šipka, 5 kg mašina, 2 kg bučice) i vrati se na dno raspona.
3. Ako sve serije padnu ispod raspona do otkaza, skini 5% i vrati se na dno.
4. Ako je ostalo 3 ili više ponavljanja u rezervi, težina je premala, ide gore prije nego se raspon popuni.

Tijelo bez težine napreduje po ponavljanjima. Deload se predlaže kad su zadnja tri treninga blizu otkaza i e1RM stoji. To je jedina automatika, sve ostalo korisnik potvrđuje.

---

## Nutrijenti

36 nutrijenata: energija, makro, 13 vitamina, 11 minerala. Referentne vrijednosti iz Uredbe EU 1169/2011, dodatak XIII. Svaki nutrijent nosi USDA broj da se baza namirnica može puniti bez ručnog mapiranja.

Ciljevi su po danu i mogu se nadjačati po nutrijentu. Ako želiš 4000 IU vitamina D dnevno, to je tvoj broj, ne EU referenca.

---

## Brzi start

```bash
git clone https://github.com/jurecerkez-code/forma.git
cd forma
npm ci
npm test
npm run typecheck
npm run dev
```

Prije prvog dizanja kopiraj `.env.example` u `.env.local` i upiši URL i anon ključ iz Supabase dashboarda (Project Settings > API). `.env.local` je ignoriran, u repo ne ide.

Živo: https://forma-five-beryl.vercel.app

Što se može kliknuti:

- `/` Danas: hrana prema cilju dana, trening i check-in, a s Fitbitom i spremnost, san, kardio zone i koraci.
- `/dobrodosli` Dobrodošli: novi račun u tri koraka, tijelo, cilj i tjedan, pa brojevi. Danas vodi ovamo dok profil nije potpun.
- `/treniraj` Trening: sljedeći dan programa, vježbe sa slikama izvođenja, prijedlog težine za danas, unos kg i ponavljanja po seriji, odmor između setova, obujam se zbraja.
- `/treniraj/vlastiti` Vlastiti program: slažeš dane i vježbe sam.
- `/kalendar` Kalendar: mjesec s oznakama za trening, check-in i hranu, detalj po danu.
- `/checkin` Check-in: težina, struk, ruka, bedro i tri slike (sprijeda, sa strane, straga).
- `/hrana` Hrana: skener barkoda, pretraga 3.096 namirnica, nedavno, promjena količine, zbroj prema cilju i vitamini i minerali dana.
- `/kardio` Kardio: treninzi po danu i vrijeme po zonama.
- `/izvjestaj` Izvještaj: tjedan ili mjesec, što ispraviti (treninzi, hrana, san, kilaža), napredak po vježbi i ispis u PDF. Zadnji dan mjeseca i prvih pet dana sljedećeg Danas nudi mjesečni izvještaj.
- `/profil` Profil: tijelo i ciljevi, Fitbit veza, AI ključ, preuzimanje podataka, brisanje računa, odjava.
- `/kljuc`, `/spremnost` ne postoje kao zasebni ekrani, preusmjeravaju na `/profil` odnosno `/`.
- `/nalog`, `/ljudi` i `/u/[id]` trajno vode na `/profil`.
- `/login` Google prijava.

Zapis se drži na uređaju (`localStorage`) i red čekanja ga gura na račun kad si prijavljen. Ključevi: `forma:log`, `forma:racun`, `forma:red`, `forma:vlasnik`, `forma:vlastiti`, `forma:profil`, `forma:dan`, `forma:hrana`, `forma:checkin`, `forma:program`, `forma:izmjena`, `forma:vrijeme`, `forma:kursor`, `forma:proizvodi`. Odjava ih sve briše.

`npm run dev` diže ekran na `localhost:3000`. `npm run build` mora proći prije svakog commita, isto kao testovi.

Scenariji ponašanja su u `features/`, a vrte se nad pravim produkcijskim buildom protiv lažnog Supabasea (`tools/lazni-supabase.mjs`), bez mreže i bez prave baze:

```bash
npx playwright install chromium
npm run bdd
```

Izvor istine za bazu su SQL migracije u `supabase/migrations/`; idu gore samo kroz `supabase db push`, redom i jednom. Lokalno se provjere ovako:

```bash
psql -f supabase/test/0000_supabase_okvir.sql
for f in supabase/migrations/*.sql; do psql -v ON_ERROR_STOP=1 -f "$f"; done
psql -v ON_ERROR_STOP=1 -f supabase/test/provjera.sql
```

Broj `0009` je preskočen. Postojeće migracije se ne preimenuju, jer Supabase pamti njihove brojeve u povijesti.

Slika za README se regenerira skriptom, ne rukom:

```bash
npm run hero
```


---

## AI pristup

Tvoj AI čita Formu kroz ključ koji sam stvoriš u Profilu, sekcija AI pristup. Ključ se prikazuje jednom, u bazi stoji samo SHA-256 hash i prefiks. Sve rute su samo za čitanje.

MCP, za Claude i alate koji podržavaju konektore:

```
https://forma-five-beryl.vercel.app/api/mcp
Authorization: Bearer [kljuc]
```

Prijenos je Streamable HTTP, JSON-RPC 2.0, protokol `2025-06-18`. Alati: `forma_sazetak`, `forma_dan`, `forma_treninzi`, `forma_prehrana`, `forma_tezina`, `forma_aktivnost`, `forma_oporavak`, `forma_kardio`, `forma_profil`. `forma_dan` i `/api/v1/dan` dosežu bilo koji dan unazad 730 dana, a "danas" je dan u Berlinu.

REST, za sve ostalo:

```bash
curl -H "Authorization: Bearer [kljuc]" https://forma-five-beryl.vercel.app/api/v1/sazetak?dana=30
```

| Ruta | Što vraća |
| --- | --- |
| `/api/v1` | popis ruta i alata |
| `/api/v1/sazetak?dana=30` | sve sažeto: ciljevi iz motora, prehrana, treninzi, težina, aktivnost |
| `/api/v1/dan?datum=2026-12-05` | jedan dan |
| `/api/v1/povijest?dana=90` | sirovi redovi |
| `/api/v1/aktivnost?dana=30` | koraci, aktivne kalorije, težina |
| `/api/v1/profil` | profil i ciljevi |

Brojevi u sažetku izlaze iz motora (`src/domain`), ništa se ne upisuje rukom.

## Google Health (Fitbit)

Fitbit Web API je ugašen 2.11.2026, podaci idu preko Google Health API-a (`health.googleapis.com/v4`). Veza se pravi na `/profil` gumbom `Poveži Google Health`: pristanak na Googleu, povratak na `/api/zdravlje/povratak`, tokeni u `forma.veze`, pa povlačenje zadnjih 30 dana.

Što se povlači i gdje pada:

| Podatak | Tablica | Polja |
|---|---|---|
| koraci, udaljenost, aktivne i ukupne kalorije, težina | `forma.aktivnost` | `koraci`, `dist_m`, `aktivne_kcal`, `ukupno_kcal`, `tezina_kg` |
| san | `forma.aktivnost` | `san_min`, `san_duboki_min`, `san_rem_min`, `san_budan_min` |
| srce i disanje | `forma.aktivnost` | `puls_odmor`, `hrv_ms`, `spo2_pct`, `disanje_bpm` |
| aktivne zone | `forma.aktivnost` | `azm_min`, `zona_sagor_min`, `zona_kardio_min`, `zona_vrh_min` |
| treninzi | `forma.uredaji_treninzi` | trajanje, kalorije, udaljenost, koraci, prosječan puls, sekunde po zonama |

Upis je idempotentan: dnevni red se veže na `(user_id, datum)`, trening na `(user_id, vanjski_id)`. Ponovni sync prepisuje isti red, ne udvostručuje ga. Poslije prvog povlačenja `Povuci sad` osvježi ručno, a svaki dan u 4:30 UTC Vercel cron (`vercel.json`) povuče zadnjih 30 dana za sve veze, i kad nitko nije otvorio aplikaciju. Dashboard se otvara tek kad veza postoji.

Tokeni stoje u bazi pod RLS-om, čita ih samo vlasnik reda i server. Refresh token se koristi sam kad istekne.

Što mora stajati u okolini (lokalno u `.env.local`, na Vercelu u Project Settings > Environment Variables):

| Varijabla | Vrijednost |
| --- | --- |
| `GOOGLE_HEALTH_CLIENT_ID` | OAuth client iz Google Clouda |
| `GOOGLE_HEALTH_CLIENT_SECRET` | njegov secret |
| `HEALTH_STATE_SECRET` | bilo koji dugi niz, potpisuje `state` |
| `HEALTH_REDIRECT_URI` | `https://forma-five-beryl.vercel.app/api/zdravlje/povratak` |
| `CRON_SECRET` | bilo koji dugi niz; Vercel ga šalje dnevnom cronu u zaglavlju `Authorization`, bez njega cron vraća 401 |

U Google Cloudu projekt mora imati uključen Google Health API, tri `googlehealth` scopea na Data Access i tvoj račun kao test korisnika dok app nije objavljen. Dok je OAuth aplikacija u statusu Testing, Google briše vezu nakon 7 dana; Profil tada pokaže gumb Poveži ponovno. Objava aplikacije (Publishing status: In production) to pravilo makne, uz Googleovo upozorenje o neprovjerenoj aplikaciji i granicu od 100 korisnika.

Server treba `SUPABASE_SERVICE_ROLE_KEY` za dnevni cron, keš proizvoda s barkodom i brisanje računa prije migracije 0015. Bez njega skener radi, samo bez zajedničkog keša, a Fitbit se osvježava samo kad netko klikne `Povuci sad`.

---

## Struktura repoa

```
forma/
├─ src/domain/          motor, bez UI-a i bez baze
│  ├─ tdee.ts           kalorije i aktivnost
│  ├─ regimes.ts        tri režima plus vlastiti plan
│  ├─ food.ts           namirnice i obroci
│  ├─ nutrients.ts      36 nutrijenata s EU referencama
│  ├─ training.ts       vježbe, serije, e1RM
│  ├─ programs.ts       osam šablona plus custom
│  ├─ progression.ts    dvostruka progresija, RIR, deload
│  ├─ plan.ts           sljedeći dan, prijedlog težine, odmor, samozatvaranje
│  ├─ pretraga.ts       pretraga namirnica i porcije
│  ├─ off.ts            Open Food Facts u nutrijente, kontrola barkoda
│  ├─ obrok.ts          obrok s gramima i nutrijentima, nedavno, mikro dana
│  ├─ metrics.ts        težina, readiness, adherencija
│  ├─ ciljevi.ts        dnevni ciljevi iz profila, isti za Danas, Izvještaj i API
│  ├─ profile.ts        red iz baze u brojeve za ekrane, ciljevi tek kad je sve upisano
│  ├─ sesija.ts         jedan trening: obujam, rekordi, trajanje
│  ├─ spremnost.ts      spremnost iz sna, HRV-a i pulsa
│  ├─ opterecenje.ts    opterećenje dana u aktivnim zona minutama
│  ├─ kardio.ts         kardio zone: zbrojevi, udjeli, usporedbe
│  ├─ izvjestaj.ts      tjedni i mjesečni izvještaj, bez izmišljanja
│  ├─ napredak.ts       progressive overload po vježbi i što ispraviti
│  ├─ paket.ts          zapis u oblik za bazu, zarez u broju ne zaglavi red
│  ├─ spajanje.ts       zapis s računa i s uređaja u jedan, noviji dan pobjeđuje
│  ├─ dalje.ts          kamo nakon prijave, samo na istu adresu
│  └─ dates.ts          tjedni i mjeseci, bez sistemskog sata
├─ app/                 ekrani i rute
├─ lib/                 store, sync, actions, Supabase klijenti, Google Health
│  └─ ui/              komponente izgleda: Gumb, Kartica, Popis, Brojka, Traka, Prsten, Krivulja, Segment
├─ supabase/migrations/ SQL koji ide na bazu, izvor istine
├─ supabase/test/       Supabase okvir i provjera privatnosti za CI
├─ data/exercises.json  51 vježba s opisom
├─ public/podaci/       baza namirnica (CIQUAL), servisni radnik je čuva za rad bez mreže
├─ scripts/
│  ├─ namirnice.py      gradi bazu namirnica iz CIQUAL tablice
│  ├─ uvuci_slike.py    slike vježbi u public/vjezbe, bez CDN-a
│  └─ ikone.py          favicon i ikone za početni ekran
├─ test/                314 testova u 31 fajlu
├─ features/            Gherkin scenariji, cijeli put kroz pravi build
├─ docs/
│  ├─ arhitektura.md    kako su dijelovi povezani i tko što smije
│  ├─ design-rules.md   pravila koja se provjeravaju prije svakog UI PR-a
│  ├─ kako-je-napravljeno.md  redoslijed gradnje, odluke i greške
│  └─ images/           hero i figure
├─ tools/
│  ├─ make-hero.mjs     generira hero iz HTML-a
│  ├─ lazni-supabase.mjs  lažni Supabase i Open Food Facts za scenarije
│  ├─ kopiraj-zxing.mjs  čitač barkoda za iPhone u public/zxing prije builda
│  ├─ screens.mjs       snimke ekrana s produkcije za docs/images
│  └─ sloplint.mjs      gate za dizajn, MIT
└─ PLAN.md              plan i obrazloženja
```

---

## Gate za dizajn

Izgled ide u smjeru iOS aplikacija: grupirane kartice na sivoj pozadini, sistemski font, donja traka s ikonama, plava za radnje i boje kategorija za podatke kao u Apple Healthu. Svijetli i tamni način prate postavku sustava. Sve je složeno od jednog skupa komponenti u `lib/ui` i klasa u `app/globals.css`, pa novi ekran ne dobiva svoje gumbe ni boje.

UI se ne piše dok ne prođe pravila iz `docs/design-rules.md`. Kratko: tokeni za sve boje i fontove, tap target 44 px, focus vidljiv, kontrast WCAG 2.2 AA u obje teme, bez izmišljenih metrika.

```bash
npm run design:check
```

`FAIL` se popravlja. `REFLEX` se popravlja ili odbacuje s razlogom u opisu PR-a.

---

## Što je sljedeće

- [x] Motor kalorija, tri režima, dan treninga i odmor
- [x] 36 nutrijenata s EU referencama
- [x] Osam šablona treninga, uključujući Doma bez opreme i Jurin program, i vlastiti raspored
- [x] Navike i voda na Danas
- [x] Jezik na računu (hrvatski ili engleski), izbor na prijavi i u Profilu
- [x] Cijela aplikacija na engleskom, hrana na oba jezika
- [x] Vlastita jela i opis obroka rečenicom, s AI-jem na zahtjev
- [x] Dvostruka progresija, RIR, mjesečna provjera, deload
- [x] Next.js 16, Tailwind 4, ekran danas s pravim brojevima iz motora
- [x] Baza namirnica s mikronutrijentima i skener barkoda kamerom
- [x] Supabase projekt, RLS, RPC po danu
- [x] Prijava, sinkronizacija zapisa, slike u storage
- [x] Privatnost: bez dijeljenja, odjava briše uređaj
- [x] Trening, hrana, check-in, kalendar, vlastiti program
- [x] Fitbit Air preko Google Health API-ja: san, HRV, puls, zone, treninzi
- [x] Tjedni i mjesečni izvještaj, ispis u PDF iz preglednika
- [x] Progressive overload po vježbi i što ispraviti u izvještaju
- [x] Dobrodošli za novi račun u tri koraka
- [x] Puni offline rad: ljuska, sat i zapis rade bez mreže, red čekanja se prazni sam
- [x] Preuzimanje svih podataka i brisanje računa
- [ ] Novi izgled aplikacije, kad tehnički dio bude stabilan

Otvoreno, da se ne zaboravi: Google provider i Exposed schemas se postavljaju ručno po projektu, u dashboardu. Kad se doda novi Supabase projekt, četiri polja iz tablice gore su obavezna, inače prijava i REST ne rade.

---

<p align="center">
  <sub>Napravio Jure Čerkez. Motor je TypeScript bez frameworka, UI dolazi na Next.js. Sloplint je MIT, autori Hallmark.</sub>
</p>
