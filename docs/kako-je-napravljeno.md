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

`test/docs.test.ts` čita ovu tablicu iz README-a i PLAN-a i pada ako se broj u dokumentaciji razdvoji od broja u kodu.

---

## 2. Baza i prijava

Supabase projekt `wlninanpqzgrjymohcsm`, regija Frankfurt, shema `forma`, odvojen od ostalih projekata. Google prijava kroz Supabase Auth, middleware čuva privatne rute.

Prva greška koja je pojela sat: PostgREST nije vidio shemu `forma` (`PGRST205`, `404 na forma.profiles`). Rješenje nije kod, nego postavka projekta: Settings > API > Exposed schemas `public, forma`. Isto vrijedi za Google provider, koji se uključuje ručno po projektu.

Pravilo za bazu: svaka tablica nosi `user_id` i RLS policy `user_id = auth.uid()`. Piše se samo svoj red, a tuđi se vidi tek kroz `connections` s odobrenjem.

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

Cijena Testing statusa: refresh token istječe nakon 7 dana. Zato u nalogu postoji `Povuci sad`, a kad token istekne aplikacija traži ponovno povezivanje. Trajno rješenje je Google verifikacija s CASA auditom, što za tri osobe nema smisla.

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

- `/` Danas: spremnost, san, kardio zone, zadnji trening, koraci i kalorije. Ako Fitbit nije povezan, nema dashboarda nego jedna rečenica i gumb na nalog. Nema praznih prstena.
- `/kardio` Kardio: treninzi po danu, zone po treningu, tjedni zbroj.
- `/nalog` Nalog: tijelo i ciljevi, Fitbit, AI ključ, dijeljenje.
- `/profil`, `/kljuc`, `/spremnost` samo preusmjeravaju na `/nalog`, odnosno `/`.

Spremnost se računa lokalno iz sna, HRV-a, pulsa u miru i tereta zadnjih dana. To nije Fitbitova ocjena i tako i piše na ekranu.

---

## 9. Kako se točnost drži

- Testovi: `npm run test`, 108 testova u 12 fajlova.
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
