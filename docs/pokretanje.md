# Pokretanje

Za probu ne treba ništa od ovoga: `npm ci && npm run demo` digne Formu s izmišljenim podacima.

## 1. Vlastita baza

Napravi projekt na [supabase.com](https://supabase.com), pa pusti migracije. Umjesto `<ref>` ide oznaka projekta iz njegove adrese.

```bash
npx supabase login
npx supabase link --project-ref <ref>
npx supabase db push --remote
```

Postavke projekta, jednom po projektu (dashboard ili Management API):

| Gdje | Što |
|---|---|
| Settings > API | Exposed schemas: `public, forma` |
| Auth > URL Configuration | Site URL `https://<domena>`, redirect `https://<domena>/**` |
| Auth > Providers > Google | Client ID i secret iz Google Cloudu, provider uključen |
| Google Cloud > OAuth client | Authorized redirect `https://<ref>.supabase.co/auth/v1/callback` |

## 2. Varijable

```bash
cp .env.example .env.local
```

Za prvi start dovoljne su tri, iz Supabasea pod Project Settings > API:

```
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SCHEMA=forma
```

`.env.local` ne ide u repo. Anon ključ je javan po dizajnu, sigurnost nosi RLS u bazi. Na Vercelu iste varijable idu u Project Settings > Environment Variables.

## 3. Start

```bash
npm ci
npm run dev
```

Forma je na `http://localhost:3000`. Za Google prijavu lokalno dodaj `http://localhost:3000/**` među redirect adrese u Supabaseu.

## Testovi u pregledniku

```bash
npx playwright install chromium
npm run bdd
```

Scenariji iz `features/` vrte se nad produkcijskim buildom protiv lažnog Supabasea (`tools/lazni-supabase.mjs`), bez prave baze. Ako već imaš Chrome, umjesto prve naredbe postavi `CHROME_PATH`.

Slike za README radi `npm run slike`, iz demoa.

## Migracije lokalno

Na praznom Postgresu, isto što radi CI:

```bash
psql -f supabase/test/0000_supabase_okvir.sql
for f in supabase/migrations/*.sql; do psql -v ON_ERROR_STOP=1 -f "$f"; done
psql -v ON_ERROR_STOP=1 -f supabase/test/provjera.sql
```

Broj `0009` je preskočen. Postojeće migracije se ne preimenuju, jer Supabase pamti njihove brojeve.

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
