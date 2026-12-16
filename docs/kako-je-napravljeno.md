# Kako je Forma napravljena

Redoslijed kojim je aplikacija građena, s odlukama i greškama koje su je stvarno oblikovale. Svaka faza ima svoj commit, a brojevi u tekstu su izmjereni na ovoj bazi, ne procjena.

Datumi su u 2026. Repo: `jurecerkez-code/forma`, grana `main`, živo na `forma-five-beryl.vercel.app`.

---

## 1. Motor prije ekrana

Prvo je napisan `src/domain`, čisti TypeScript bez UI-a i bez baze: TDEE (Mifflin-St Jeor i Katch-McArdle), tri režima s odvojenim danom treninga i odmora, hrana, 36 nutrijenata s EU referencama, trening, šest šablona, progresija, metrike, datumi.

Zašto tako: ako motor laže, laže svaki ekran iznad njega. Zato su prvo testovi, pa UI.

Pravilo koje se drži cijelim putem: nijedan test ne dira mrežu, bazu ni sistemski sat. Datumi se ubacuju kao argument.

Prvi kapitalni brojevi, muško 28 godina, 180 cm, 80 kg, umjereno aktivan, 4 treninga tjedno:

| Režim | Dan | kcal | P | C | F |
|---|---|---|---|---|---|
| cut | trening | 2398 | 176 | 180 | 108 |
| cut | odmor | 1983 | 176 | 74 | 109 |
| maintain | trening | 2997 | 144 | 337 | 119 |
| maintain | odmor | 2479 | 144 | 217 | 115 |
| gain_muscle | trening | 3296 | 160 | 453 | 94 |
| gain_muscle | odmor | 2727 | 160 | 307 | 95 |

`test/docs.test.ts` čita ovu tablicu iz `docs/izracun.md` i PLAN-a i pada ako se broj u dokumentaciji razdvoji od broja u kodu.

---

## 2. Baza i prijava

Supabase projekt `wlninanpqzgrjymohcsm`, regija Frankfurt, shema `forma`, odvojen od ostalih projekata. Google prijava kroz Supabase Auth, `proxy.ts` (do Nexta 16 middleware) čuva privatne rute.

Prva greška koja je pojela sat: PostgREST nije vidio shemu `forma` (`PGRST205`, `404 na forma.profiles`). Rješenje nije kod, nego postavka projekta: Settings > API > Exposed schemas `public, forma`. Isto vrijedi za Google provider, koji se uključuje ručno po projektu.

Pravilo za bazu: svaka tablica nosi `user_id` i RLS policy `user_id = auth.uid()`. Piše se i čita samo svoj red. Dijeljenje kroz `connections` je postojalo do `0013_privatno.sql`, pa je uklonjeno jer je onaj koji traži pristup mogao sam postaviti vezu na aktivnu.

---

## 3. Ekrani i zapis

Ekrani: Danas, Trening, Hrana, Kalendar, Check-in, Nalog, Ljudi. Zapis ide prvo u `localStorage` (aplikacija radi bez mreže), pa red čekanja i push na račun kroz `forma.gurni_dan(vrsta, datum, podaci)`: jedan dan, jedna transakcija, nema pola zapisa.

Hrana je dobila 7.748 namirnica iz USDA SR Legacy i barkod preko Open Food Factsa. Vježbe 37 komada s opisom izvođenja iz `data/exercises.json`.

---

## 4. AI pristup prije uređaja

Ključ se stvara u aplikaciji (`frm_...`), u bazi stoji samo SHA-256 hash i prefiks. Rute su samo za čitanje, kroz jedan sloj `lib/api/podaci.ts` i `lib/api/sazetak.ts`.

REST: `/api/v1`, `/api/v1/sazetak`, `/api/v1/dan`, `/api/v1/povijest`, `/api/v1/aktivnost`, `/api/v1/profil`.
MCP: `/api/mcp`, Streamable HTTP, JSON-RPC 2.0, alati `forma_sazetak`, `forma_dan`, `forma_treninzi`, `forma_prehrana`, `forma_tezina`, `forma_aktivnost`, `forma_profil`.

Zašto prije Fitbita: tako je izvor istine jedan (`sazetak.ts`) i kad podaci narastu, mijenja se jedno mjesto, ne šest.

---

## 5. Fitbit: prvo slijepa ulica

Fitbit Web API je ugašen 2.11.2026. i vraća `410 Gone`. Sat se zove Fitbit Air, screenless, i sinkronizira kroz Google Health. Znači Google OAuth 2.0 i `health.googleapis.com/v4`, bez obzira na ime uređaja.

Postupak povezivanja:

1. Google Cloud projekt `449891683967`, OAuth client za web aplikaciju.
2. Authorized redirect: `https://forma-five-beryl.vercel.app/api/zdravlje/povratak`.
3. Tri `googlehealth` scopea na Data Access.
4. Consent screen ostaje u statusu Testing, s tvojim računom na listi test korisnika.

Prva greška: `403 access_denied` na Googleu. Uzrok nije kod nego Testing: račun nije bio na listi test korisnika. Dodan, veza prošla.

Cijena Testing statusa: refresh token istječe nakon 7 dana. Zato u Profilu postoji `Povuci sad`, a kad token istekne Profil pokaže gumb `Poveži ponovno` (Google tada vraća `invalid_grant`). Trajno rješenje je Google verifikacija s CASA auditom, što za tri osobe nema smisla.

---

## 6. Google Health v4: što stvarno vraća

Endpointi koji rade:

```
POST /v4/users/me/dataTypes/steps/dataPoints:dailyRollUp
POST /v4/users/me/dataTypes/daily-resting-heart-rate/dataPoints:dailyRollUp
GET  /v4/users/me/dataTypes/sleep/dataPoints?filter=sleep.interval.civil_end_time >= "2026-12-01" ...
GET  /v4/users/me/dataTypes/active-zone-minutes/dataPoints?filter=active_zone_minutes.interval.civil_start_time >= "2026-12-05"
```

Tri stvari koje su trebale mjerenje, ne čitanje dokumentacije:

1. `dailyRollUp` je POST s tijelom `{"range": {"start": civil, "end": civil}, "windowSizeDays": 1}`, a odgovor je u `rollupDataPoints`. GET varijanta ne vraća ništa.
2. Brojevi dolaze kao stringovi (`"1515"`), pa svaki prolazi kroz `broj()` prije upisa. Bez toga baza dobije nule.
3. Faze sna nisu uvijek u intervalima sesije, nego u `summary.stagesSummary`. Kad intervala nema, zbroj se čita odande.

Što se povlači: koraci, udaljenost, aktivne i ukupne kalorije, težina, san ukupno i po fazama (duboki, REM, budan), HRV, puls u miru, aktivne zone minute (sagorijevanje, kardio, vrh), SpO2 i disanje. Uz to `exercise` sesije: trajanje, kalorije, udaljenost, koraci, prosječan puls i vrijeme po zonama.

Prvo povlačenje: 30 dana, 61 trening.

---

## 7. Greška koja je izgledala kao prazna baza

Zone su pisale `null` iako je dnevni zbroj aktivnih zona bio 48 minuta. Uzrok: `msIz()` je radio `Number()` nad ISO stringom (`"2026-12-05T19:42:00Z"`), dobio `NaN`, a `Math.max(1, NaN)` vraća `NaN`. Zapis u bazi je onda `null`.

Popravak: ISO string ide kroz `Date.parse`, broj ostaje broj. Provjera je bila aritmetička: 44 minute sagorijevanja plus 2 u kardiju daju 48 aktivnih zona minuta, točno kao dnevni zbroj iz Googlea.

Naučeno: kad API vrati broj, provjeri je li `NaN` prije nego optužiš bazu.

---

## 8. Jedan dashboard, a ne tri

Prva verzija je imala odvojeno Spremnost, Profil i Ključ, uz Ljude i Nalog. Tri mjesta za jednu osobu, i dashboard koji je izgledao pun i kad ništa nije povezano.

Sada:

- `/` Danas: spremnost, san, kardio zone, zadnji trening, koraci i kalorije. Ako Fitbit nije povezan, nema dashboarda nego jedna rečenica i gumb na Profil. Nema praznih prstena.
- `/kardio` Kardio: treninzi po danu, zone po treningu, tjedni zbroj.
- `/profil` Profil (do prosinca 2026. zvao se Nalog): tijelo i ciljevi, Fitbit, AI ključ, preuzimanje podataka, brisanje računa, odjava.
- `/kljuc`, `/spremnost` samo preusmjeravaju na `/profil`, odnosno `/`; `/nalog` trajno vodi na `/profil`.

Spremnost se računa lokalno iz sna, HRV-a, pulsa u miru i tereta zadnjih dana. To nije Fitbitova ocjena i tako i piše na ekranu.

---

## 9. Kako se točnost drži

- Testovi: `npm run test`, 185 testova u 19 fajlova. `npm run bdd` vrti pet scenarija nad pravim buildom, a CI pusti migracije na prazan Postgres.
- Tipovi: `npm run typecheck`, strict, bez `any` na granicama.
- Build: `npm run build` prije svakog commita, isto u CI-u.
- Dizajn: `npm run design:check` (sloplint). `FAIL` se popravlja, `REFLEX` se popravlja ili odbacuje s razlogom.
- Baza: upisi su idempotentni. `(user_id, datum)` za dnevnu aktivnost, `(user_id, vanjski_id)` za trening, pa ponovni sync prepisuje isti red umjesto da ga udvostruči.

## 10. Kako se pušta

```bash
npm ci
npm run typecheck
npm run test
npm run build
npm run dev
```

Deploy ide na push u `main` kroz Vercel Git integraciju. `npx vercel deploy --prod` treba samo kad se mijenjaju env varijable, jer tada build mora vidjeti nove vrijednosti.

Migracije: `supabase link --project-ref wlninanpqzgrjymohcsm`, `supabase db push --remote`.

## 11. Što je ostalo

- Tjedni i mjesečni izvještaj, PDF iz repoa.
- Onboarding za novi račun u tri koraka.
- `/api/v1` još ne vraća san po fazama ni zone, iako baza ih ima.
- Trajno rješenje za 7-dnevni refresh token (verifikacija ili agregator).


## Popravci nakon audita, 6.12.2026.

- Dijeljenje uklonjeno. Stara politika na `connections` dopuštala je samoodobrenje; ručno potvrđeno na lokalnom Postgresu, pa zatvoreno migracijom `0013_privatno.sql`.
- Odjava briše `forma:*` ključeve i stranice servisnog radnika, a uređaj pamti čiji je zapis, pa drugi račun ne dobije tuđi red čekanja.
- Slike check-ina: CSP sad pušta potpisane linkove iz Supabasea, kalendar ih potpisuje, a slika snimljena bez mreže ide u storage prije dana.
- Brojevi sa zarezom ("72,5") više ne zaglave dan u redu: klijent ih čisti, a `gurni_dan` ih i sam prima.
- Fitbit sync više ne javlja uspjeh kad upis u bazu padne. `/api/v1/dan` i `forma_dan` dosežu bilo koji dan, a "danas" je dan u Berlinu. `/api/v1/sazetak` bez `?dana` vraća 30 dana, ne jedan.
- Novi račun ide kroz Dobrodošli u tri koraka. Profil s računa je izvor istine, bez izmišljenih početnih brojeva.
- Navigacija: na telefonu donja traka s četiri odredišta i Više, na širem ekranu jedan red. Svi gumbi i polja imaju najmanje 44 px, oznake za čitače ekrana i vidljiv fokus.

## Popravci, 16.12.2026.

- Kvačica na praznom setu traži kilažu i ponavljanja. Prije je set izgledao gotov, a izvještaj ga je preskočio jer nije imao ponavljanja. Drugi set nudi brojke prvoga kad prošlog treninga nema.
- Obrisana namirnica može se vratiti, na isto mjesto i u isti dan.
- Dodaj je iznad Pojedenog, a brojevi svugdje imaju oznaku tisućica.
- Odjava i brisanje računa u WebKitu su ostajali na "Odjavljujem": `fetch` s `redirect: 'manual'` ne završi kad odgovor ima i preusmjerenje i `Clear-Site-Data`. Skripta sad dobije običan odgovor, uz rok od 8 sekundi.
- Servisni radnik uz stranicu spremi i njezine skripte i stilove. Prije ih nakon prvog otvaranja nije bilo u spremniku, pa je bez mreže stranica mogla ostati bez gumba koji rade.
- Scenariji idu na tri uređaja. Dva scenarija s jezikom preskaču WebKit jer je kolačić jezika `Secure`, a test radi na http adresi.
