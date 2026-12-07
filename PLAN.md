# Forma: osobni klon Kahunasa

Plan izrade. Verzija 2, 5.12.2026.

> Ovaj dokument je plan napisan prije gradnje i namjerno se ne prepisuje svaki tjedan. Što je stvarno napravljeno, kojim redom i koje su greške oblikovale kod stoji u [`docs/kako-je-napravljeno.md`](docs/kako-je-napravljeno.md). Trenutno stanje aplikacije je u [`README.md`](README.md).

Sve tvrdnje o Kahunasu dolaze iz REA analize njihovog web bundlea (dokazi niža). Sve tvrdnje o vanjskim API-jevima imaju link na dokumentaciju.

**Odluke donesene 5.12.2026:**

- Ime: Forma. Repo `jurecerkez-code/forma`, javan dok se ne završi. Ime se može promijeniti kasnije, cijena je jedno preimenovanje.
- Uređaj: Fitbit Air, screenless, kupljen za 99 EUR. Nema GPS, nema ECG, ima HRV, SpO2, temperaturu kože, disanje, faze sna.
- Jezik sučelja: hrvatski, nazivi vježbi na engleskom.
- Korisnici: svi troje od prve faze, ista aplikacija, svatko svoj login i svoje podatke.


---

## 1. Odluka u pet rečenica

Gradimo jednu Next.js PWA aplikaciju na Supabaseu (Postgres, Auth, Storage) i Vercelu, za tri osobe: tebe, Tinu i rođaka. Jezgra su tri stvari: dnevnik hrane s makro i mikro nutrijentima iz prave Postgres baze namirnica, treninzi koje sam slažeš pa pratiš seriju po seriju, i tjedni i mjesečni izvještaj koji ti kaže što se pomaklo, što stoji i na čemu radiš sljedeće. Fitbit ide preko Google Health API-ja, jer je stari Fitbit Web API ugašen 2.11.2026. i vraća 410. Gherkin fajlovi su izvršivi testovi, ne dokumentacija: jedan `.feature` po korisničkoj priči, pokreće ih Playwright.

Ovo nije Kahunas. Kahunas je SaaS za trenere s 285 tablica, coach portalom, billingom, chatom, timovima i white-label appovima. Mi uzimamo njihov model podataka i njihov kalorijski algoritam, a gradimo samo klijentsku stranu za tri osobe.

---

## 2. Što sam izmjerio u Kahunasu (REA)

Cilj: `mjfox.kahunas.app` (jedan njihov tenant). Analiza je statička, bez logina.

| Stavka | Nalaz |
|---|---|
| Frontend | SvelteKit + Vite/Rolldown, PWA, server-side forma actions |
| Domena | `kahunas.app`, tenant po subdomenu (`mjfox.`), marketing na `kahunas.io` |
| Klijentski bundle | 21 skripta, 4.4 MB teksta, 991k AST čvorova, 20 parsiranih fajlova |
| Client app | 377 KB, route chunkovi `(client)/...` |
| Coach app | 3.4 MB, sve coach rute u jednom chunku |
| Baza | Postgres preko Drizzle ORM, 285 tablica u shemi |
| Skale | 1.5M namirnica, ~3700 vježbi (tvrdnje s njihovog sajta) |
| Integracije | Fitbit, Google (biomtrx), i njihov vlastiti ingest sloj za wearables |

Zapis dokaza: `ev_f9b0cad2519fd396b319f2992e72925d6cb21cd520487224ae3efe5fbf52a0fd`, graf `jag_6b991309d16984b0`, root SHA-256 `6b2659439119240b93cc9033b0bb15d732f7cd095715f78a5b15bcb95c5abeed`, 13.962 nalaza, 1.569 čvorova, 5.346 veza. Pokrivenost je djelomična: analiza je statička, kod se nikad nije izvršavao, a jedan chunk (coach, 3.4 MB) prešao je budžet rezultata pa njegove veze nisu sve razriješene. Sve što u ovom planu tvrdim o njihovoj shemi i algoritmu dolazi iz parsiranog teksta bundlea, ne iz pretpostavki. Ono što nisam mogao vidjeti: server-side logika, stvarni podaci i sve što stoji iza logina.

### 2.1 Arhitektura klijentske aplikacije

Rute koje sam izvukao iz bundlea (ovo je njihov informacijski model, ne moj izum):

```
(client)/home                  dnevni dashboard: kalorije, makro, voda, koraci, navike
(client)/training              tjedni plan, dan po dan
(client)/training/[dayId]      sesija: blokovi, vježbe, serije
(client)/nutrition             dnevnik hrane po obroku
(client)/nutrition/plan        plan prehrane s ciljevima
(client)/progress              težina, mjere, slike, grafovi
(client)/check-in              tjedni upitnik treneru
(client)/messages              chat (nama ne treba)
(client)/settings              profil, ciljevi, integracije
```

Dodatno u bundleu: `whoop-cycle-card`, `aura-dimensions`, `ghost-trend-chart`, `nutrition-dashboard-state`. To su njihove komponente, ne moramo ih imitirati, ali pokazuju da im je dashboard sastavljen od malih kartica s trendom.

### 2.2 Model podataka (njihov, skraćen na ono što nam treba)

Njihov lanac za trening:

```
workout_programs
  workout_program_phases
    workout_days
      workout_blocks        (block_type + block_config jsonb)
        workout_block_items (exercise_name, prescription jsonb, recommended_swaps)
workout_sessions            (ono što je stvarno odrađeno)
  workout_session_exercises
    workout_session_items   (serija: težina, ponavljanja, RPE)
workout_day_tags
```

Njihov lanac za hranu:

```
nutrition_plans -> nutrition_plan_days -> nutrition_plan_meals -> nutrition_plan_items
nutrition_logs  -> nutrition_log_meals  -> nutrition_log_items
meals, meal_items, recipes, recipe_ingredients
nutrition_plan_tdee_assessments
```

Njihov lanac za napredak:

```
check_ins, check_in_review_events, form_definitions, form_submissions
daily_habit_field, user_streaks
client_cardio_logs
client_goals, client_goal_progress_logs, tracked_metrics
media_assets (slike napretka)
wearable_samples, wearable_metric_mappings
ai_daily_briefs, ai_client_narratives, coach_weekly_reports
client_snapshots
```

`client_snapshots` je zanimljiv jer je to njihov trik za brzinu: jedna denormalizirana tablica po klijentu koja nosi `profile`, `adherence`, `training`, `nutrition`, `billing`, `engagement`, `deltas`, `timeline`, `attention`, `attentionScore`. Sve agregacije se izračunaju unaprijed i UI samo čita. To kopiramo, jer inače svaki dashboard radi 20 upita.

### 2.3 Njihov kalorijski i makro algoritam (izvučen verbatim iz bundlea)

Ovo je najvrjedniji dio analize. Njihove konstante:

```
activityFactor = { sedentary: 1.2, light: 1.375, moderate: 1.55, heavy: 1.725, athlete: 1.9 }
goalAdjust     = { reduce_fat: -0.05, maintain: 0, gain: +0.05 }
carbPreset     = { low: 0.20, med: 0.40, high: 0.55 }
proteinPerKg   = 2.2 g/kg  (ako je težina u lb: 1 g/lb)
LB_TO_KG       = 0.45359237
```

Postupak:

1. BMR po Mifflin-St Jeor: `10 * kg + 6.25 * cm - 5 * age + (muski ? +5 : -161)`.
2. Ako je unesen postotak masti, BMR po Katch-McArdle: `370 + 21.6 * nemasnaMasaKg`.
3. TDEE = BMR * activityFactor.
4. Kalorije = round(TDEE * (1 + goalAdjust)), s mogućnošću custom postotka u obje strane.
5. Protein = round(2.2 * kg), zaokruženo na 5 g.
6. Ugljikohidrati = round(kalorije * carbPreset / 4).
7. Masti = ostatak kalorija / 9.
8. Ako protein + ugljikohidrati prelaze kalorije, njihov kod reže protein prije ugljikohidrata. To je njihova odluka, mi ćemo ju zadržati jer daje predvidljivo ponašanje.

Njihov razrez po obrocima je obična funkcija: kalorije i svaki makro se dijele na broj obroka (najčešće 4), a ostatak zaokruživanja ide u zadnji obrok.

### 2.4 Njihova taksonomija wearable metrika

Ključevi koje koriste, po satu i po danu:

`steps, step_count, distance_m, active_energy_kcal, total_energy_kcal, workout_minutes, sleep_minutes, sleep_deep_minutes, sleep_light_minutes, sleep_rem_minutes, sleep_awake_minutes, heart_rate_bpm, resting_heart_rate_bpm, hrv_rmssd_ms, body_temperature_c, respiratory_rate_brpm, oxygen_saturation_pct, vo2_max, weight_kg, water_ml, floors_climbed`

Njihova tablica uzoraka (`wearable_samples`) ima: `metricKey, source, unit, sourceSampleId, receivedAt, value`. `source` je oblika `cloud:whoop`, `biomtrx:google`, `manual`. Unikatnost je po `(user, source, sourceSampleId)`.

To je točno model koji nam treba za Fitbit. Ne trebamo ništa pametnije.

---

## 3. Scope: što kopiramo, što ne

### Kopiramo

1. Kalorijski motor i razrez makroa (algoritam iz 2.3).
2. Model treninga: program, dan, blok, vježba, serija. Builder i session log.
3. Dnevnik hrane s makro i mikro, baza namirnica, jela od namirnica, barkod.
4. Tjedni check-in i mjesečni izvještaj kao tekst uz brojeve.
5. `client_snapshots` trik: jedna tablica agregata po korisniku i danu.
6. Long-format wearable tablica.

### Ne kopiramo (i zašto)

| Stvar | Zašto ne |
|---|---|
| Coach portal, timovi, permisije | Nemamo trenera, sam si trener |
| Billing, Stripe, pretplate | Nema kupca |
| Chat s trenerom | Imaš WhatsApp |
| White-label app u App Storeu | PWA je dovoljna, tri osobe |
| 285 tablica | Trebamo 20 |
| Video biblioteka vježbi | Slike iz free-exercise-db su dovoljne za v1 |
| AI foto prepoznavanje obroka | Opcionalno u fazi 7, ne u v1 |

---

## 4. Arhitektura

```
Telefon (Safari/Chrome, "Dodaj na početni ekran")
   |
   |  Next.js 15 App Router, TypeScript, Tailwind, shadcn/ui, Serwist PWA
   v
Vercel (Next.js hosting + cron 06:00 in 19:00)
   |
   +--> Supabase Auth (email + lozinka, magic link kasnije)
   +--> Supabase Postgres (sve tablice, RLS po user_id)
   +--> Supabase Storage (slike napretka, privatni bucket)
   +--> Google Health API (Fitbit podaci, OAuth 2.0)
   +--> LLM za izvještaje (Nebius DeepSeek, postojeći ključ)
```

Zašto tako:

- Supabase daje Postgres, login, storage i RLS bez da pišem ijedan auth flow. Ti si ga tražio, i dobro je.
- Vercel daje deploy iz gita i cron bez servera.
- Next.js App Router: server actions pišu u bazu, forma i logika na istom mjestu, nema posebnog REST sloja za v1.
- PWA: nema App Storea, instalacija je "Dodaj na početni ekran", offline queue za unos hrane dolazi u fazi 8.
- Bez Dockera: lokalni Supabase traži Docker, a mi radimo `supabase link` na cloud dev projekt i `supabase db push`. Migracije idu na pravi Postgres, nema virtualizacije na laptopu.

Struktura repoa:

```
forma/
  app/
    (app)/home, training, nutrition, progress, checkin, settings
    api/health/google/callback/route.ts
    api/cron/daily-sync/route.ts
    api/cron/weekly-report/route.ts
  components/
  lib/
    nutrition/tdee.ts        motor iz 2.3
    nutrition/macros.ts      razrez po obrocima
    food/usda.ts             import
    food/off.ts              barkod lookup
    health/google.ts         Google Health klijent
    reports/build.ts         agregati za izvještaj
    reports/prompt.ts        prompt za LLM
  db/schema.ts               Drizzle
  supabase/migrations/*.sql
  features/*.feature         Gherkin
  tests/gherkin/steps/*.ts
  scripts/import-usda.ts
  scripts/gherkin.ts
```

---

## 5. Baza: šema

Sve tablice imaju `user_id uuid references auth.users` i RLS policy `user_id = auth.uid()`. Jedan obrazac, primijenjen na sve:

```sql
create policy "own rows" on <table>
  for all using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
```

### 5.1 Profil i ciljevi

```sql
create table profiles (
  user_id        uuid primary key references auth.users on delete cascade,
  display_name   text not null,
  sex            text not null check (sex in ('male','female')),
  birth_date     date not null,
  height_cm      numeric(5,1) not null,
  activity_level text not null default 'light'
                 check (activity_level in ('sedentary','light','moderate','heavy','athlete')),
  goal           text not null default 'reduce_fat'
                 check (goal in ('reduce_fat','maintain','gain')),
  regime         text not null default 'maintain'
                 check (regime in ('cut','maintain','gain_muscle','custom')),
  training_days_per_week int not null default 4 check (training_days_per_week between 0 and 7),
  goal_adjust_pct numeric(5,2),          -- null = koristi broj iz režima
  protein_per_kg  numeric(4,2) default 2.2,
  carb_preset     text default 'med' check (carb_preset in ('low','med','high')),
  carb_share_training numeric(4,3),      -- null = iz režima, inače korisnikov broj
  carb_share_rest     numeric(4,3),
  training_boost_pct  numeric(4,2) default 8,
  meals_per_day   int default 4,
  units           text default 'metric' check (units in ('metric','imperial')),
  tz             text not null default 'Europe/Berlin',
  created_at     timestamptz default now()
);
```

### 5.2 Treninzi

```sql
create table exercises (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid references auth.users,        -- null = iz biblioteke
  name         text not null,
  slug         text,                              -- veza na free-exercise-db
  muscle_group text,
  equipment    text,
  image_path   text,
  video_url    text,
  is_compound  boolean default false,
  created_at   timestamptz default now()
);

create table workout_days (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users,
  name        text not null,                      -- "Push A", "Noge"
  day_of_week int,                                -- 1..7, null = templateski dan
  notes       text
);

create table workout_blocks (
  id          uuid primary key default gen_random_uuid(),
  day_id      uuid not null references workout_days on delete cascade,
  position    int not null,
  block_type  text not null check (block_type in ('straight','superset','circuit','amrap','emom')),
  rest_sec    int,
  rounds      int,
  notes       text
);

create table workout_block_items (
  id            uuid primary key default gen_random_uuid(),
  block_id      uuid not null references workout_blocks on delete cascade,
  exercise_id   uuid not null references exercises,
  position      int not null,
  sets          int not null default 3,
  reps_min      int,
  reps_max      int,
  target_weight numeric(6,2),
  target_rpe    numeric(3,1),
  target_time_sec int,
  is_per_side   boolean default false
);

create table workout_sessions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users,
  day_id       uuid references workout_days on delete set null,
  local_date   date not null,
  started_at   timestamptz,
  finished_at  timestamptz,
  perceived_rpe numeric(3,1),
  note         text,
  client_op_id text not null,                     -- idempotencija za offline
  unique (user_id, client_op_id)
);

create table workout_sets (
  id           uuid primary key default gen_random_uuid(),
  session_id   uuid not null references workout_sessions on delete cascade,
  exercise_id  uuid not null references exercises,
  set_index    int not null,
  weight_kg    numeric(6,2),
  reps         int,
  rpe          numeric(3,1),
  is_warmup    boolean default false,
  is_failure   boolean default false,
  duration_sec int
);
```

Zašto `workout_sets` ravno pod sesiju, bez `session_exercises` sloja: Kahunas ima tri razine jer dijeli podatke s trenerom i pravi analitiku po vježbi preko joinova. Nama je jedan join manje važniji od jednostavnosti upisa i čitanja. Analitika po vježbi radi isto.

### 5.3 Hrana: namirnice, nutrijenti, jela

```sql
-- Čista lista nutrijenata, ~60 redova, puni se jednom
create table nutrients (
  id        int primary key,                      -- USDA nutrient number, npr. 1008
  code      text unique not null,                 -- 'kcal', 'protein_g', 'vitamin_c_mg'
  name      text not null,
  unit      text not null,                        -- 'g','mg','ug','kcal'
  category  text not null,                        -- 'macro','vitamin','mineral','fatty_acid'
  nrv       numeric(10,3),                        -- EU referentna dnevna vrijednost
  nrv_note  text
);

create table foods (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references auth.users,       -- null = javna baza, inače moja namirnica
  source        text not null check (source in ('usda_sr','usda_foundation','off','custom','recipe')),
  source_id     text,
  name          text not null,
  name_norm     text not null,                    -- lowercase bez dijakritike, za search
  brand         text,
  barcode       text,
  default_grams numeric(7,2) not null default 100,
  kcal_100g     numeric(7,2) not null,
  protein_100g  numeric(6,2) not null default 0,
  carbs_100g    numeric(6,2) not null default 0,
  fat_100g      numeric(6,2) not null default 0,
  fiber_100g    numeric(6,2) default 0,
  sugar_100g    numeric(6,2) default 0,
  satfat_100g   numeric(6,2) default 0,
  sodium_100g   numeric(8,2) default 0,
  is_verified   boolean default false,
  created_at    timestamptz default now()
);

create index on foods using gin (to_tsvector('simple', name_norm));
create unique index foods_barcode_uniq on foods (barcode) where barcode is not null;
create index foods_source_idx on foods (source, source_id);

-- Mikro nutrijenti, long format, samo ono što postoji za tu namirnicu
create table food_nutrients (
  food_id     uuid not null references foods on delete cascade,
  nutrient_id int  not null references nutrients,
  amount_100g numeric(12,4) not null,
  primary key (food_id, nutrient_id)
);

-- Porcije: "1 banana = 118 g", "1 šnita = 30 g"
create table food_portions (
  id        uuid primary key default gen_random_uuid(),
  food_id   uuid not null references foods on delete cascade,
  label     text not null,
  grams     numeric(7,2) not null
);

-- Jela: moj burek, moja salata, moj proteinski shake
create table recipes (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users,
  name         text not null,
  servings     int not null default 1,
  total_grams  numeric(8,2),
  instructions text,
  created_at   timestamptz default now()
);

create table recipe_items (
  id         uuid primary key default gen_random_uuid(),
  recipe_id  uuid not null references recipes on delete cascade,
  food_id    uuid not null references foods,
  grams      numeric(8,2) not null,
  position   int not null
);
```

### 5.4 Dnevnik hrane i ciljevi

```sql
create table food_entries (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users,
  local_date  date not null,
  meal_slot   text not null check (meal_slot in ('breakfast','lunch','dinner','snack','pre_workout','post_workout')),
  food_id     uuid references foods,
  recipe_id   uuid references recipes,
  grams       numeric(8,2) not null,
  servings    numeric(6,2),                       -- kad logiraš jelo po porciji
  snapshot    jsonb not null,                     -- kcal, makro i mikro izračunati u trenutku unosa
  note        text,
  client_op_id text not null,
  created_at  timestamptz default now(),
  check (num_nonnulls(food_id, recipe_id) = 1),
  unique (user_id, client_op_id)
);

create table nutrition_targets (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users,
  effective_from date not null,
  kcal           int not null,
  protein_g      int not null,
  carbs_g        int not null,
  fat_g          int not null,
  fiber_g        int,
  water_ml       int,
  computed_from  jsonb not null,                  -- kopija inputa: kg, cm, godine, faktor, cilj
  unique (user_id, effective_from)
);
```

`snapshot` je namjerno jsonb: namirnica se može ispraviti ili obrisati, a tvoj dnevnik od prošlog utorka mora ostati isti. To Kahunas radi isto (`nutrition_log_items` nosi izračunate vrijednosti).

### 5.5 Tijelo, navike, check-in

```sql
create table body_measurements (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users,
  local_date  date not null,
  weight_kg   numeric(5,2),
  body_fat_pct numeric(4,1),
  waist_cm    numeric(5,1),
  chest_cm    numeric(5,1),
  hips_cm     numeric(5,1),
  arm_cm      numeric(5,1),
  thigh_cm    numeric(5,1),
  neck_cm     numeric(5,1),
  note        text,
  unique (user_id, local_date)
);

create table progress_photos (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users,
  local_date   date not null,
  pose         text not null check (pose in ('front','side','back')),
  storage_path text not null,
  weight_kg    numeric(5,2),
  note         text,
  unique (user_id, local_date, pose)
);

create table habits (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references auth.users,
  name      text not null,
  kind      text not null check (kind in ('yesno','number','scale')),
  target    numeric(8,2),
  unit      text,
  position  int not null default 0,
  active    boolean default true
);

create table habit_logs (
  id         uuid primary key default gen_random_uuid(),
  habit_id   uuid not null references habits on delete cascade,
  user_id    uuid not null references auth.users,
  local_date date not null,
  value      numeric(8,2) not null,
  unique (habit_id, local_date)
);

create table checkins (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users,
  week_start  date not null,                      -- ponedjeljak
  answers     jsonb not null,                     -- pitanja i odgovori, oblik u 9. poglavlju
  weight_kg   numeric(5,2),
  sleep_avg_h numeric(3,1),
  submitted_at timestamptz default now(),
  unique (user_id, week_start)
);

create table cardio_sessions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users,
  local_date   date not null,
  kind         text not null,                     -- run, bike, swim, walk, row, other
  duration_min int,
  distance_km  numeric(6,2),
  avg_hr       int,
  kcal         int,
  source       text not null default 'manual' check (source in ('manual','fitbit')),
  external_id  text,
  note         text,
  unique (user_id, source, external_id)
);
```

### 5.6 Wearables i agregati

```sql
create table wearable_accounts (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users,
  provider       text not null check (provider in ('google_health')),
  access_token   text,
  refresh_token  text,
  expires_at     timestamptz,
  scope          text,
  external_user_id text,
  connected_at   timestamptz default now(),
  last_sync_at   timestamptz,
  last_error     text,
  unique (user_id, provider)
);

-- long format, isto kao Kahunas
create table body_metrics_daily (
  user_id    uuid not null references auth.users,
  local_date date not null,
  metric     text not null,       -- steps, sleep_minutes, resting_hr, hrv, weight_kg, ...
  value      numeric(10,2) not null,
  unit       text not null,
  source     text not null,       -- 'fitbit','manual'
  updated_at timestamptz default now(),
  primary key (user_id, local_date, metric, source)
);

-- njihov client_snapshots, jedna tablica agregata
create table daily_snapshots (
  user_id      uuid not null references auth.users,
  local_date   date not null,
  kcal_target  int,
  kcal_eaten   int,
  protein_g    numeric(6,1),
  carbs_g      numeric(6,1),
  fat_g        numeric(6,1),
  fiber_g      numeric(6,1),
  water_ml     int,
  steps        int,
  sleep_minutes int,
  resting_hr   int,
  hrv_ms       int,
  trained      boolean default false,
  habits_done  int,
  habits_total int,
  adherence    numeric(4,3),
  primary key (user_id, local_date)
);

create table reports (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users,
  kind         text not null check (kind in ('weekly','monthly')),
  period_start date not null,
  period_end   date not null,
  metrics      jsonb not null,
  narrative_md text not null,
  model        text,
  created_at   timestamptz default now(),
  unique (user_id, kind, period_start)
);
```

`daily_snapshots` se puni triggerom ili cronom nakon svakog upisa. Dashboard i izvještaji čitaju samo nju, nikad sirove tablice. To je razlika između dashboarda koji se otvori u 300 ms i onog koji se otvori u 3 s.

---

## 6. Kalorijski motor

`lib/nutrition/tdee.ts`, prijevod njihovog algoritma:

```ts
const ACTIVITY = { sedentary: 1.2, light: 1.375, moderate: 1.55, heavy: 1.725, athlete: 1.9 };
const GOAL = { reduce_fat: -0.05, maintain: 0, gain: 0.05 };
const CARB = { low: 0.2, med: 0.4, high: 0.55 };

export type Input = {
  sex: 'male' | 'female'; age: number; heightCm: number; weightKg: number;
  bodyFatPct?: number | null;
  activity: keyof typeof ACTIVITY; goal: keyof typeof GOAL;
  goalAdjustPct?: number | null; proteinPerKg?: number; carbPreset?: keyof typeof CARB;
};

export function bmr({ sex, age, heightCm, weightKg, bodyFatPct }: Input) {
  if (bodyFatPct) {
    const leanKg = weightKg * (1 - bodyFatPct / 100);
    return 370 + 21.6 * leanKg;            // Katch-McArdle
  }
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);
}

export function targets(i: Input) {
  const tdee = bmr(i) * ACTIVITY[i.activity];
  const adj = i.goalAdjustPct ?? GOAL[i.goal] * 100;
  let kcal = Math.round(tdee * (1 + adj / 100));

  let protein = Math.round((i.proteinPerKg ?? 2.2) * i.weightKg);
  let carbs = Math.round((kcal * CARB[i.carbPreset ?? 'med']) / 4);

  // njihov redoslijed: ako makro prelazi kalorije, prvo se reže protein
  const proteinKcal = protein * 4, carbKcal = carbs * 4;
  if (proteinKcal + carbKcal > kcal) protein = Math.max(0, Math.round((kcal - carbKcal) / 4));
  const fat = Math.max(0, Math.round((kcal - protein * 4 - carbs * 4) / 9));

  return { kcal, protein, carbs, fat, tdee: Math.round(tdee) };
}

export function splitByMeals(t: ReturnType<typeof targets>, meals: number) {
  const each = (v: number) => Math.floor(v / meals);
  const last = (v: number) => v - each(v) * (meals - 1);
  return Array.from({ length: meals }, (_, idx) => ({
    kcal: idx === meals - 1 ? last(t.kcal) : each(t.kcal),
    protein: idx === meals - 1 ? last(t.protein) : each(t.protein),
    carbs: idx === meals - 1 ? last(t.carbs) : each(t.carbs),
    fat: idx === meals - 1 ? last(t.fat) : each(t.fat),
  }));
}
```

Testovi za motor su obavezni prije ijednog ekrana, jer ako ovo laže, sve laže:

| Ulaz | Očekivano |
|---|---|
| muški, 28 g, 180 cm, 80 kg, moderate, reduce_fat | BMR 1790, TDEE 2775, kcal 2636, P 176, C 264, F 97 |
| ženski, 27 g, 168 cm, 62 kg, light, maintain | BMR 1374, TDEE 1889, kcal 1889, P 136, C 189, F 65 |
| isti muški s 15% masti | BMR po Katchu 1839, TDEE 2850, kcal 2708, P 176, C 271, F 102 |

Brojevi u tablici su izračunati iz gornjih formula, ne prepisani. Gherkin scenario `features/nutrition/targets.feature` ih provjerava.

### 6.1 Tri režima i dva tipa dana

Tri šablona. Svaki je samo skup brojeva, korisnik ih smije promijeniti i tada je to njegov plan, ne šablon.

| Režim | Kalorije | Proteini | Ugljikohidrati, % kalorija trening / odmor | Tjedna promjena |
|---|---|---|---|---|
| Mršavljenje i mast (`cut`) | 20% pod TDEE | 2.2 g/kg | 30 / 15 | -0.5 do -1% težine |
| Održavanje (`maintain`) | na TDEE | 1.8 g/kg | 45 / 35 | -0.2 do +0.2% |
| Dobivanje mišića (`gain_muscle`) | 10% nad TDEE | 2.0 g/kg | 55 / 45 | +0.2 do +0.5% |

Dan treninga nosi 8% više kalorija od prosjeka režima, dan odmora vraća tu razliku, tako da tjedan ostane na kalorijama režima. Protein je isti u oba dana, mast je ostatak. Ako korisnik trenira 0 ili 7 dana tjedno, nema kompenzacije i oba dana su na prosjeku.

Stvarni brojevi, muški 28 g, 180 cm, 80 kg, moderate, 4 treninga tjedno:

| Režim | Dan | kcal | P | C | F |
|---|---|---|---|---|---|
| cut | trening | 2398 | 176 | 180 | 108 |
| cut | odmor | 1983 | 176 | 74 | 109 |
| maintain | trening | 2997 | 144 | 337 | 119 |
| maintain | odmor | 2479 | 144 | 217 | 115 |
| gain_muscle | trening | 3296 | 160 | 453 | 94 |
| gain_muscle | odmor | 2727 | 160 | 307 | 95 |

Prosjeci bez podjele dana su 2220, 2775 i 3052 kcal. Tjedan se poklapa: 4 x trening + 3 x odmor podijeljeno sa 7 daje isti prosjek do decimale.

Režim također nosi provjeru obećanja: iz kalorija se računa očekivana tjedna promjena težine (`(kcal - tdee) * 7 / 7700`) i uspoređuje s pojasom iz tablice. Ako šablon na tvojem tijelu ne drži obećanje, UI to kaže prije nego što ga odabereš.

Kod: `src/domain/regimes.ts`. Testovi: `test/regimes.test.ts`, uključujući provjeru da tjedan treninga i odmora ostane na kalorijama režima za 2 do 6 treninga u sva tri režima.

---

## 7. Hrana: Postgres baza namirnica, makro i mikro

### 7.1 Odakle namirnice

| Izvor | Što daje | Licenca | Kako ulazi |
|---|---|---|---|
| USDA FoodData Central, SR Legacy (4/2018) | 7.793 namirnica, pun panel od ~30 nutrijenata | javno dobro (CC0) | jednokratni import, CSV 6.7 MB zip |
| USDA Foundation Foods (10/2026) | ~2.000 osnovnih namirnica, najnoviji podaci | CC0 | jednokratni import, CSV 4.1 MB zip |
| Open Food Facts | 3M+ pakiranih proizvoda s barkodom, slikom i deklaracijom | ODbL | on demand po barkodu, kešira se u `foods` |
| Moje namirnice | "Mamin kolač", "burek iz pekare" | moje | ručni unos |
| Moja jela | recept od namirnica | moje | `recipes` + `recipe_items` |

USDA je baza jer ima mikronutrijente po 100 g za sve, besplatno i bez API ključa za bulk download. Open Food Facts je za barkode jer je jedini koji ima hrvatske i njemačke proizvode iz trgovine.

Licence: USDA je public domain, navodimo izvor u settingsima. OFF je ODbL, u UI-u ide "Contains data from Open Food Facts" s linkom, i kad mi dodamo proizvod, šaljemo ga natrag u OFF preko njihovog API-ja. To je uvjet licence, ne dobra volja.

### 7.2 Import

```bash
curl -O https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip
unzip FoodData_Central_sr_legacy_food_csv_2018-04.zip
psql $DATABASE_URL -c "\copy usda_food FROM 'food.csv' CSV HEADER"
psql $DATABASE_URL -c "\copy usda_nutrient FROM 'food_nutrient.csv' CSV HEADER"
npx tsx scripts/import-usda.ts     # normalizira u foods + food_nutrients + food_portions
```

Import čita `food.csv`, `food_nutrient.csv`, `food_portion.csv` i `nutrient.csv`. Uzima 30 nutrijenata koji te zanimaju:

makro: kalorije, protein, ugljikohidrati, mast, zasićene masti, mononezasićene, polinezasićene, trans masti, kolesterol, vlakna, šećeri, dodani šećeri
minerali: natrij, kalij, kalcij, željezo, magnezij, cink, fosfor, bakar, mangan, selen, jod
vitamini: A, C, D, E, K, B1, B2, B3, B6, B12, folat

To je 34 reda u `nutrients` i dovoljno za "mikro" ekran. Ostatak USDA panela (aminokiseline, pojedine masne kiseline) ne uvozimo.

Vrijeme importa: jednokratno, 5 do 10 minuta na laptopu, ~9.800 redova u `foods`, ~250.000 redova u `food_nutrients`. Veličina u bazi oko 40 MB. Supabase free tier je 500 MB, dakle stane.

### 7.3 Mikro nutrijenti u UI-u

Na ekranu `nutrition/micros` dnevni zbroj po nutrijentu i postotak EU referentne vrijednosti:

```
Vitamin C     82 mg    103%   [zelena traka]
Kalcij       640 mg     80%   [žuta]
Željezo      9.1 mg     65%   [crvena]
Kalij       2900 mg     83%   [žuta]
```

Boje: ispod 60% crveno, 60 do 90% žuto, 90 do 200% zeleno, iznad 200% neutralno s napomenom da suplementi i fortificirana hrana lako pregaze referentnu vrijednost. To nije medicinski savjet i tako piše na ekranu.

### 7.4 Barkod

Tok: skeniraš barkod kamerom (`BarcodeDetector` API u Chromeu na Androidu, na iPhoneu ručni unos 13 znamenki jer Safari ne podržava BarcodeDetector) → `GET /api/food/barcode?code=...`:

1. Traži u `foods.barcode`. Ako postoji, vrati.
2. Ako ne, `GET https://world.openfoodfacts.org/api/v2/product/{code}.json` s `User-Agent: Forma/1.0 (jure@...)`, uzmi `product_name`, `brands`, `nutriments`, `serving_size`.
3. Normaliziraj u `foods` + `food_nutrients`, upiši, vrati.
4. Ako OFF nema proizvod, otvori formu za ručni unos s barkodom već popunjenim.

Rate limit OFF: oko 15 čitanja proizvoda u minuti i 10 pretraga u minuti, uz obavezan kontakt u User-Agentu. Keširamo sve, tako da u praksi radiš jedan poziv po novom proizvodu.

---

## 8. Treninzi

### 8.1 Builder

Ekran `training/plan`. Tjedan kao 7 kartica. Kartica dana otvara blokove. Blok ima tip (straight, superset, circuit, amrap, emom), odmor, broj rundi i listu vježbi sa serijama, rasponom ponavljanja, ciljnom težinom i RPE-om.

Suština je brzina unosa: jedno polje "3x8-12 @ 60 kg", parser to razbije u `sets=3, reps_min=8, reps_max=12, target_weight=60`. To je jedina "pametna" stvar u builderu i vrijedi je napraviti odmah, jer inače svaki dan praviš 5 formi.

Vježbe: `scripts/import-exercises.ts` uzima yuhonas/free-exercise-db (873 vježbe, Unlicense, slike u repou) i puni `exercises` s `slug`, `muscle_group`, `equipment`, `image_path`. Slike idu u Supabase Storage pod `exercises/` kao javni bucket.

### 8.2 Sesija

Ekran `training/session/[id]`, veliki brojevi, radi jednom rukom u teretani:

- Gore: ime dana, vrijeme, "Završi trening".
- Po vježbi: zadnja 3 rezultata iz povijesti ("prošli put 60x8, 60x8, 57.5x9").
- Po seriji: težina i ponavljanja kao tapkam polja plus minus, ili tipkovnica.
- Automatski upis zadnjih vrijednosti, promjena samo kad je drugačije.
- Odmor: timer koji se sam pokreće nakon serije, vibracija kad istekne.
- Na kraju: RPE cijelog treninga i bilješka.

Sesija se piše na "Završi", ne po seriji, i nosi `client_op_id`. Ako mreža padne, pokušava ponovno bez duplikata.

### 8.3 Šabloni treninga

Šest gotovih programa plus vlastiti. Svi se pišu u isti model i prate se na isti način, razlika je samo u broju dana, izboru vježbi i ciljnom RIR-u.

| Šablon | Dana/tj | Rotacija | Ciljni RIR |
|---|---|---|---|
| Push / Pull / Legs | 6 | push, pull, legs, push B, pull B, legs B | 2 |
| Upper / Lower | 4 | upper A, lower A, upper B, lower B | 2 |
| Full Body | 3 | A, B, C | 2 |
| Bro Split | 5 | prsa, leđa, ramena, ruke, noge | 1 do 2 |
| Arnold Split | 6 | prsa+leđa, ramena+ruke, noge, pa opet B varijante | 2 |
| Mentzer Heavy Duty | 3 | prsa+leđa, noge, ramena+ruke | 0, sve do otkaza, 1 serija po vježbi |
| Vlastiti | koliko hoćeš | korisnik slaže | korisnik bira |

Svaka vježba u šablonu nosi raspon ponavljanja, ciljni RIR i korak težine (2.5 kg velika šipka, 5 kg mašina, 2 kg bučice). Praćenje je zajedničko za sve šablone:

- po seriji: težina, ponavljanja, RIR (0 do 5, 0 je otkaz)
- po vježbi: e1RM i najbolja serija
- po mišićnoj skupini po tjednu: broj tvrdih serija (RIR 3 ili manje) i je li unutar raspona 8 do 22 serije za velike skupine
- po mjesecu: je li e1RM narastao 2% ili više, stoji, ili pada

Progresija je dvostruka: puni raspon ponavljanja na istoj težini, pa dodaj korak i vrati se na dno raspona. Ako sve serije padnu ispod raspona do otkaza, skini 5% i vrati se na dno. Ako je ostalo 3 ili više ponavljanja u rezervi, težina je premala i ide gore prije nego što se raspon popuni. Tijelo bez težine napreduje po ponavljanjima.

Deload se predlaže kad su zadnja tri treninga blizu otkaza i e1RM stoji. To je jedina automatika; sve ostalo korisnik potvrđuje.

Kod: `src/domain/programs.ts` i `src/domain/progression.ts`.

### 8.4 Napredak po vježbi

Graf po vježbi: e1RM (Epley: `weight * (1 + reps/30)`), volumen po tjednu, najbolja serija. Ovo je najkorisniji graf u cijeloj aplikaciji i dolazi u fazi 5.

---

## 9. Kardio i Fitbit

### 9.1 Istina o Fitbitu (provjereno 5.12.2026)

Fitbit Web API je ugašen. 30.9.2026 prestala je podrška, 2.11.2026 su endpointi i Fitbit OAuth ugašeni i vraćaju `410 Gone`. Nasljednik je Google Health API (`health.googleapis.com/v4`), s Google OAuth 2.0. Stari Fitbit tokeni se ne mogu prenijeti, svaki korisnik mora jednom proći Google login.

Svi Google Health API scopes su kategorizirani kao Restricted, što znači da za produkcijsku upotrebu treba privacy i security review. To zvuči kao zid, ali za tri osobe postoji legalna rupa: aplikacija u Google Cloudu ostaje u statusu Testing, s najviše 100 test korisnika, i vi troje se dodajete na listu. Nema reviewa, nema troška.

Cijena te rupe: refresh token u Testing statusu istječe nakon 7 dana. Znači jednom tjedno aplikacija traži "Poveži Fitbit" i ti klikneš kroz Google consent. To je jedan tap tjedno, ne svaki dan, jer access token traje sat vremena i cron sinkronizira dok traje.

Ako to jednog dana postane nepodnošljivo, izlazi su: (a) Google verifikacija s CASA sigurnosnim auditom, što je za firmu s pravim korisnicima, (b) agregator poput Terra ili Sahha koji već ima verified pristup, plaća se, (c) ručni import iz Google Takeout, datoteke `Fitbit/` s JSON-om aktivnosti i sna.

### 9.1a Što Fitbit Air stvarno daje

Fitbit Air je screenless pebble od 5.2 g, izašao u svibnju 2026., 99 EUR, sinkronizira preko Google Health aplikacije. Ono što mjeri, a nama je korisno:

| Metrika | Ima | Kako ulazi |
|---|---|---|
| Puls 24/7, resting HR | da | `heart-rate`, `daily-resting-heart-rate` |
| HRV (RMSSD) | da, noću | `daily-heart-rate-variability` |
| SpO2 | da, noću, procjena | `daily-oxygen-saturation` |
| Disanje u snu | da | `respiratory-rate-sleep-summary` |
| Temperatura kože | da, varijacija noću | `daily-sleep-temperature-derivations` |
| Faze sna i sleep score | da | `sleep` |
| Koraci, distance, kalorije | da | `steps`, `distance`, `active-energy-burned`, `total-calories` |
| Active zone minutes, cardio load | da, u aplikaciji | `active-zone-minutes`, cardio load |
| Readiness | da, u aplikaciji | vlastiti izračun, vidi niže |
| GPS | ne, koristi telefon | distance iz telefona ili ručno |
| ECG, EDA, tlak | ne | ne prikazujemo |

Dvije stvari koje treba znati prije nego se razočaraš:

1. Readiness i cardio load su Fitbitove izvedene metrike. Ne računamo da su u API-ju dostupne kao takve, pa readiness računamo sami iz HRV-a, resting HR-a i sna (z-score svake metrike prema tvom 30-dnevnom prosjeku, prosjek ta tri, 0 do 100). Ako API ipak vrati gotovu vrijednost, koristimo njihovu i bilježimo izvor.
2. Screenless znači da tijekom treninga ne možeš na satu vidjeti puls. Puls za vrijeme treninga dođe u `heart-rate` uzorke i u `exercise` sesiju, ali s odgodom. Zato u sesiji treninga puls nije obavezan, a kardio unos ručno ostaje puni put.


### 9.2 Što nam treba iz Google Health API-ja

Scopes:

```
https://www.googleapis.com/auth/googlehealth.sleep.readonly
https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly
https://www.googleapis.com/auth/googlehealth.health_metrics_and_measurements.readonly
https://www.googleapis.com/auth/googlehealth.profile.readonly
```

Podaci koje čitamo i u koje metrike padaju:

| Google data type | Naša metrika |
|---|---|
| `steps` | `steps` |
| `sleep` | `sleep_minutes`, `sleep_deep_minutes`, `sleep_rem_minutes`, `sleep_light_minutes`, `sleep_awake_minutes` |
| `daily-resting-heart-rate` | `resting_hr` |
| `daily-heart-rate-variability` | `hrv_ms` |
| `sleep` (efficiency, temperature derivations) | `sleep_efficiency`, `skin_temp_c` |
| `weight` | `weight_kg` |
| `body-fat` | `body_fat_pct` |
| `exercise` | `cardio_sessions` (tip, trajanje, distance, avg HR, kcal) |
| `active-energy-burned` | `active_kcal` |
| `total-calories` | `total_kcal` |
| `distance` | `distance_m` |
| `daily-oxygen-saturation` | `spo2_pct` |
| `respiratory-rate-sleep-summary` | `respiratory_rate` |
| `run-vo2-max` | `vo2_max` |

Endpoint za čitanje:

```
GET https://health.googleapis.com/v4/users/me/dataTypes/{type}/dataPoints
  ?page_size=1000
  &filter={type}.interval.civil_start_time >= "2026-12-01"
```

Ograničenja koja mijenjaju dizajn sinkronizacije:

- Za `heart-rate`, `active-minutes`, `calories-in-heart-rate-zone` i `total-calories` maksimalni raspon upita je 14 dana. Zato cron radi u prozorima od 7 dana, nikad "od početka".
- Za dnevne metrike filter ide po `.date`, za intervale po `.interval.civil_start_time`, za uzorke po `.sample_time.civil_time`. Tri različita obrasca, u kodu jedna funkcija koja bira obrazac po tipu.
- `dataSourceFamily=users/me/dataSourceFamilies/google-wearables` daje samo ono što je sat stvarno izmjerio, bez procjena telefona. To koristimo za korake i puls, a `all-sources` za san da ne ostanemo bez podatka ako Fitbit app nešto dopiše.

### 9.3 Sinkronizacija

`GET /api/cron/daily-sync`, Vercel cron u 07:00 i 20:00 Europe/Berlin, plus ručni "Osvježi" u settingsima.

```
za svaki wearable_account:
  ako refresh_token istekao: označi "reconnect needed", prikaži gumb u UI
  osvježi access token
  prozor = zadnjih 7 dana
  za svaki data type: dohvati, mapiraj, upsert u body_metrics_daily
  exercise: upsert u cardio_sessions po external_id
  upiši last_sync_at, očisti last_error
  nakon upserta: refresh daily_snapshots za pogođene dane
```

Idempotencija: `body_metrics_daily` je primary key po `(user, date, metric, source)`, pa ponovni sync samo prepisuje istu vrijednost. `cardio_sessions` ima unique po `(user, source, external_id)`.

### 9.4 Ručni unos kao osnova

Aplikacija mora raditi bez Fitbita, potpuno. Fitbit je nadogradnja koja ti poštedi 20 sekundi dnevnog unosa koraka i sna, ništa više. Ako Google sutra opet nešto ugasi, gubiš sinkronizaciju, ne podatke.

---

## 10. Napredak, tjedni check-in, navike

### 10.1 Ekran `progress`

Četiri bloka:

1. Težina: graf 90 dana, 7-dnevni prosjek uz sirove točke, promjena od početka, ciljna težina.
2. Mjere: struk, prsa, bokovi, ruka, bedro, s trendom.
3. Slike: galerija po datumu, tri poze, usporedba dvije slike jedna uz drugu.
4. Snaga: e1RM po glavnim vježbama.

Težina se važe svaki dan ili ništa, ali graf uvijek pokazuje 7-dnevni prosjek, jer dnevni skokovi od 1.5 kg su voda i sol, ne mast. To je jedina stvar koju treba objasniti na ekranu, jednom rečenicom.

### 10.2 Tjedni check-in

Ponedjeljak ujutro, 8 pitanja, 90 sekundi:

1. Težina (kg), broj.
2. Prosječan san (sati), broj.
3. Energija kroz tjedan, 1 do 5.
4. Glad i apetit, 1 do 5.
5. Koliko si puta trenirao, broj.
6. Je li te nešto boljelo, tekst.
7. Što je išlo dobro, tekst.
8. Što mijenjamo sljedeći tjedan, tekst.

Odgovori idu u `checkins.answers` kao jsonb. Pitanja su fiksna u v1, builder upitnika je opcionalan kasnije.

### 10.3 Navike

Tri do pet navika, dnevni kvačica: voda 2.5 l, 8000 koraka, proteini na cilju, 7 sati sna, kreatin. `habits` + `habit_logs` + streak koji se računa iz logova, ne posebnom tablicom.

---

## 11. Izvještaji

### 11.1 Tjedni (automatski, ponedjeljak 06:00)

Bez LLM-a, čisti brojevi i jedna rečenica po bloku. Sadržaj:

```
Tjedan 8.12. do 14.12.
Kalorije: 2.480 prosjek (cilj 2.636), 6 od 7 dana u granicama
Protein: 171 g prosjek (cilj 176)
Trening: 4 od 4 planirana, volumen +6% na potisak
Kardio: 2 trčanja, 11.4 km
Težina: 79.1 kg, -0.3 kg u tjednu, -1.8 kg od početka
San: 7h 12m prosjek, koraci 8.900
Navike: 19 od 21
```

### 11.2 Mjesečni (1. u mjesecu, LLM)

Ovo je ono što si tražio: "analiza svaki mjesec što sam radio, na čemu trebam raditi".

Ulaz u model nije cijeli dnevnik, nego agregati koje SQL izračuna:

```json
{
  "month": "2026-12",
  "weight": {"start": 80.2, "end": 79.1, "avg_7d_delta": -0.25, "weekly": [-0.2,-0.4,-0.1,-0.3]},
  "kcal": {"target": 2636, "avg": 2480, "days_over_10pct": 5, "days_under_20pct": 3},
  "protein": {"target": 176, "avg": 168, "hit_rate": 0.71},
  "training": {"planned": 16, "done": 14, "volume_kg": 41500, "volume_delta_pct": 6,
               "prs": [{"exercise":"Bench press","e1rm":92.5}],
               "missed": ["Noge B x2"]},
  "cardio": {"sessions": 7, "km": 42, "avg_hr": 148},
  "sleep": {"avg_h": 7.1, "delta_vs_prev": 0.2},
  "steps": {"avg": 8700},
  "habits": {"rate": 0.81, "worst": "voda"},
  "adherence": {"nutrition": 0.68, "training": 0.88}
}
```

Prompt (na hrvatskom, kratko):

```
Ti si moj trener. Dobivaš mjesečne agregate. Napiši analizu u 200 do 260 riječi.

Pravila:
1. Prva rečenica je zaključak, ne uvod.
2. Tri odjeljka bez naslova: što se pomaklo, što stoji, na čemu radim sljedeći mjesec.
3. Svaka tvrdnja mora imati broj iz podataka. Ako broj ne postoji, ne tvrdi.
4. Maksimalno tri akcije, konkretne, mjerljive.
5. Bez motivacijskih fraza, bez uzvičnika, bez "bravo".
6. Ako je tjedna promjena težine preko 0.7 kg, reci to prvo i predloži korekciju kalorija.
7. Piši kao da govoriš meni, ne pacijentu.
```

Izlaz ide u `reports.narrative_md` i prikazuje se kao jedna stranica s brojevima iznad teksta. Trošak: jedan poziv mjesečno, par centi.

Pravilo za model: ako podataka nema dovoljno (manje od 10 dana unosa), izvještaj se ne generira, nego se prikaže "nedovoljno podataka, fali X dana". Bolje ništa nego izmišljena analiza.

---

## 12. Ekrani

| Ekran | Ruta | Faza | Sadržaj |
|---|---|---|---|
| Danas | `/home` | 2 | kalorije, makro trake, voda, koraci, san, navike, trening dana |
| Plan | `/training` | 2 | tjedan, 7 kartica, blokovi |
| Sesija | `/training/session/[id]` | 2 | serije, timer, zadnji put |
| Povijest | `/training/history` | 3 | lista, volumen, PR-ovi |
| Hrana | `/nutrition` | 3 | obroci, dodavanje, brzi unos |
| Traži | `/nutrition/search` | 3 | namirnice, skeniranje, moja jela |
| Jelo | `/nutrition/recipe/[id]` | 3 | sastojci, izračun, porcije |
| Mikro | `/nutrition/micros` | 4 | nutrijenti, % referentne vrijednosti |
| Ciljevi | `/nutrition/targets` | 3 | kalkulator, povijest ciljeva |
| Napredak | `/progress` | 4 | težina, mjere, slike, snaga |
| Check-in | `/checkin` | 4 | 8 pitanja |
| Izvještaji | `/reports` | 5 | tjedni, mjesečni |
| Postavke | `/settings` | 2 | profil, Fitbit, izvori podataka, izvoz |

Trinaest ekrana. Kahunas ima preko stotinu ruta u klijentskoj aplikaciji.

---

## 13. Faze

Svaka faza je jedan PR. Faza nije gotova dok svi njeni Gherkin scenariji ne prođu i dok ne postoji ekran koji stvarno radi na telefonu.

### Faza 0: kostur (0.5 dana)

- `create-next-app` s TypeScript i Tailwind, shadcn/ui, Prettier, ESLint.
- Supabase dev projekt, `supabase link`, prva migracija, `db push`.
- Drizzle schema i prvi tipovi.
- Vercel projekt povezan na repo, preview deploy radi.
- Playwright + playwright-bdd instalirani, `npm run bdd` prolazi na praznom scenariju.

Gotovo kad: `https://forma-<hash>.vercel.app` vraća 200, `npm run bdd` vraća 1 passed.

Stanje 5.12.2026: Next 15, Tailwind 4, Switzer i ekran danas rade lokalno. `next build`, `tsc --noEmit` i 91 test prolaze, brojevi na ekranu dolaze iz motora, a `test/docs.test.ts` čuva README, PLAN i sliku od odstupanja.

Baza: Supabase projekt halloLena (`tkvaxrtxohasdzpiqmvd`, eu-west-1) nije nov jer free plan drži najviše dva aktivna projekta, a oba su zauzeta (halloLena i Menagerio). Forma zato živi u vlastitoj semi `forma`, s vlastitim tablicama i RLS-om; `public` se ne dira. Drizzle shema je u `src/db/schema.ts`, migracija u `drizzle/`, primijenjena kroz Supabase MCP. Cijena: dijeli `auth.users` s halloLena aplikacijom.

Deploy: Vercel projekt `forma` povezan s repom, push na `main` objavljuje sam. Produkcija: https://forma-five-beryl.vercel.app. `NEXT_PUBLIC_SUPABASE_URL` i `NEXT_PUBLIC_SUPABASE_ANON_KEY` postavljeni za production, preview i development.

BDD: `npm run bdd` vrti dva scenarija nad pravim buildom, oba prolaze.

### Faza 1: login i ljuska (0.5 dana)

- Email i lozinka preko Supabase Auth, middleware za zaštitu ruta.
- Tri računa: ti, Tina, rođak. U v1 ih kreiram u Supabase dashboardu, bez pozivnica i bez email slanja.
- `profiles` s onboarding formom: spol, datum rođenja, visina, težina, aktivnost, cilj.
- Donja navigacija: Danas, Trening, Hrana, Napredak, Više.
- PWA manifest i ikone, "Dodaj na početni ekran" radi.

Gotovo kad: `features/auth/onboarding.feature` prolazi, profil se vidi u bazi.

### Faza 2: kalorijski motor, tri režima i ciljevi (1.5 dana)

- `src/domain/tdee.ts`, `src/domain/regimes.ts` i testovi (Vitest) s referentnim slučajevima.
- Tri šablona (cut, maintain, gain_muscle) i razlika dan treninga / dan odmora, s korisnikovim brojevima kao nadjačavanjem.
- `nutrition_targets` upis pri svakoj promjeni težine, režima ili broja treninga.
- Ekran Ciljevi: kalkulator, objašnjenje svakog koraka, povijest ciljeva.

Gotovo kad: `features/nutrition/targets.feature` prolazi za tri profila i sva tri režima, brojevi u UI-u jednaki brojevima iz testa.

### Faza 3: baza namirnica (1 dan)

- USDA import skripta, 9.800 namirnica u bazi.
- Ekran Traži: pretraga po imenu s trigram ili tsvector, hrvatski i engleski nazivi.
- Ručni unos namirnice.
- Barkod: OFF lookup, keširanje, ručni fallback.

Gotovo kad: pretraga "pileća prsa" vraća rezultat u manje od 300 ms, skeniranje poznatog barkoda vraća točne kalorije, `features/food/search.feature` prolazi.

### Faza 4: dnevnik hrane (1.5 dana)

- Ekran Hrana: četiri obroka, dodavanje, gramaža, porcije.
- `snapshot` izračun pri upisu, dnevni zbroj.
- Jela: recept od namirnica, izračun po porciji, logiranje jela.
- Mikro ekran s % referentne vrijednosti.
- Kopiraj jučerašnji dan, brzi unos.

Gotovo kad: `features/nutrition/log.feature` prolazi, dnevni zbroj u UI-u jednak SQL sumi, unos od 5 namirnica traje manje od 60 sekundi.

### Faza 5: treninzi (2.5 dana)

- Builder: tjedan, blokovi, parser "3x8-12 @ 60".
- Import vježbi i slika.
- Sesija: upis serija, timer, zadnji put.
- Povijest i volumen, e1RM graf.

Gotovo kad: `features/training/plan.feature` i `features/training/session.feature` prolaze, cijeli trening se može odraditi na telefonu bez tipkanja brojeva više od 4 puta po vježbi.

### Faza 6: napredak i check-in (1.5 dana)

- Težina, mjere, slike u Supabase Storage, usporedba dvije slike.
- Navike i streak.
- Tjedni check-in.
- `daily_snapshots` trigger i popuna za posljednjih 90 dana.

Gotovo kad: `features/progress/weight.feature`, `features/checkin/weekly.feature` prolaze. Dashboard čita samo `daily_snapshots`.

### Faza 7: Fitbit preko Google Health (2 dana)

- Google Cloud projekt, OAuth client, consent screen u Testing statusu, tri test korisnika.
- OAuth flow i pohrana tokena (enkriptirano, vidi 14.3).
- Sync cron u prozorima od 7 dana, mapiranje u `body_metrics_daily` i `cardio_sessions`.
- UI za reconnect kad refresh token istekne.
- Ručni unos sna i koraka kao fallback.

Gotovo kad: `features/integrations/fitbit.feature` prolazi na mock serveru, a ti vidiš svoje jučerašnje korake i san u aplikaciji.

### Faza 8: izvještaji (1.5 dana)

- Tjedni izvještaj bez LLM-a.
- Mjesečni s agregatima i LLM-om, cache u `reports`.
- Ekran Izvještaji, lista po mjesecu.

Gotovo kad: `features/reports/monthly.feature` prolazi s fiksnim agregatima i mock modelom; stvarni izvještaj za prosinac se generira jednom i ti ga pročitaš.

### Faza 9: poliranje (1.5 dana)

- Export svih podataka u CSV i JSON, jedan klik.
- Offline queue za unos hrane (IndexedDB, `client_op_id`).
- Brzina: dashboard pod 1 s na 4G.

Ukupno: oko 12.5 fokusiranih radnih dana koda, realno 6 do 8 tjedana u tvojim navikama, jer faze 4 do 6 traže tvoje testiranje u stvarnoj upotrebi prije nego idemo dalje.

---

## 14. Tehnikalije koje lako pojedu dan

### 14.1 Gherkin kao izvršivi test

```
features/nutrition/targets.feature

Feature: Kalorijski ciljevi
  Scenario: Muškarac koji želi smanjiti mast
    Given sam prijavljen kao "jure"
    And moj profil je muški, 28 godina, 180 cm, 80 kg, aktivnost "moderate", cilj "reduce_fat"
    When otvorim ekran Ciljevi
    Then vidim 2.636 kcal
    And vidim 176 g proteina
    And vidim 264 g ugljikohidrata
    And vidim 97 g masti
```

Mapiranje: `playwright-bdd` (`bddgen` + Playwright test runner). Steps u `tests/gherkin/steps/*.ts`, fixture koji pravi korisnika direktno preko Supabase service role, ne kroz UI, da testovi budu brzi.

Podjela: Gherkin pokriva ponašanje (što korisnik vidi i dobije), Vitest pokriva čistu logiku (motor, parser, agregati). Ne pišemo Gherkin za funkciju koja sabira dva broja.

### 14.2 Podaci o datumu i vremenskoj zoni

Sve dnevno se veže na `local_date`, nikad na UTC timestamp. Korisnik u Berlinu u 00:30 još je jučer za aplikaciju. Polje `profiles.tz`. Cronovi rade u Europe/Berlin, ali sync piše po `civil_start_time` iz Googlea.

### 14.3 Tokeni

Google refresh token je osjetljiv. Opcije: (a) `pgsodium` vault u Supabaseu, (b) enkripcija u aplikaciji AES-256-GCM s ključem u Vercel env varijabli, (c) čuvanje u Supabase Vault preko `vault.create_secret`. Idemo na (b): jedan ključ, funkcija `encrypt`/`decrypt` u `lib/crypto.ts`, token nikad ne izlazi prema klijentu, sve čitanje ide kroz server actions.

### 14.4 Supabase free tier

500 MB baze, 1 GB storagea, 50.000 mjesečnih aktivnih korisnika. Naš import USDA je ~40 MB, tri godine dnevnika i slika su oko 300 MB. Stane. Projekt se pauzira nakon tjedan dana bez aktivnosti, što se neće dogoditi jer cronovi pišu svaki dan.

### 14.5 Troškovi

| Stavka | Mjesečno |
|---|---|
| Vercel Hobby | 0 |
| Supabase Free | 0 |
| Google Health API | 0 |
| LLM za mjesečni izvještaj | 0.02 do 0.05 |
| Domena (opcionalno) | ~1.5 |

Ukupno praktički nula. Ako naraste, prvi plaćeni korak je Supabase Pro 25 USD.

---

## 15. Rizici

| Rizik | Vjerojatnost | Kako ga držimo pod kontrolom |
|---|---|---|
| Google promijeni pravila za restricted scopes | srednja | Ručni unos je uvijek puni put, Fitbit je dodatak |
| Fitbit sat ne daje sve metrike (HRV, SpO2, temperatura) | visoka | Model i UI prikazuju što postoji, ništa ne izmišljamo |
| 7-dnevni refresh token | sigurna | Gumb "Poveži ponovno" i jasna poruka, ne tiho kvarenje |
| USDA import mapping pukne na rubnim namirnicama | srednja | Import je idempotentan, `is_verified` flag, ručne ispravke |
| Scope creep (chat, AI coach, planovi generirani od AI-ja) | visoka | Faze 0 do 8 su zaključane; sve dodatno ide u backlog |
| Prestaneš koristiti u trećem tjednu | srednja | Zato Faza 2 do 4 idu prve: kalorije su jedina stvar koja se koristi svaki dan |

---

## 16. Što ostaje otvoreno

Sve četiri odluke su donesene, vidi vrh dokumenta. Ostaje jedno pitanje i ono ne blokira početak:

Google Cloud projekt za Google Health API. Preporuka: tvoj privatni Gmail, projekt `forma-health`, consent screen u Testing statusu, ti, Tina i rođak kao test korisnici. Treba potvrditi da oboje imaju Google račun, jer bez Google računa Fitbit sinkronizacija za njih ne postoji, a njihov Fitbit podatak ostaje samo ručni unos.

Jezik: svi natpisi, poruke i izvještaji na hrvatskom. Nazivi vježbi, tablice, kolone i kod na engleskom. Datumi `dd.mm.yyyy`, decimalni zarez u prikazu, točka u bazi.

---

## 17. Kako radimo

- Jedan repo, `main` zaštićen, sve ide kroz PR. Ja pišem kod, ti pregledaš diff i klikneš merge kad si zadovoljan. Iznimka je tvoja ranija odluka za tvoje repoe: tamo PR mogu spojiti sam nakon što prođu checkovi. Za ovaj repo pitam prije mergea dok ne kažeš drugačije.
- Svaki PR: opis što mijenja, screenshot ili snimka ekrana, i lista Gherkin scenarija koje prolaze.
- Ti testiraš na telefonu. Ako nešto ne radi u stvarnoj upotrebi u teretani, to je bug veći od bilo kojeg testa.
- Kad je faza gotova, dobiješ tri rečenice: što je napravljeno, što je provjereno, što ostaje.

Prvi potez kad kažeš "kreni": prazan repo, specifikacija kao `docs/plan.md`, Faza 0, i link na Vercel preview koji vraća 200.

---

## 18. Stanje 6.12.2026

Ovo je provjereno na kodu i na živoj bazi, ne po sjećanju.

| Faza | Stanje | Što fali |
|---|---|---|
| 0 kostur | gotovo | ništa |
| 1 login i ljuska | gotovo | prijava je Google, ne e-pošta i lozinka. PWA manifest, ikone i servisni radnik rade |
| 2 motor i ciljevi | gotovo | ništa |
| 3 baza namirnica | djelomično | 104 sastojka su u kodu (`lib/sastojci.ts`). Postgres tablica s USDA bazom ne postoji. Barkod ide preko Open Food Facts |
| 4 dnevnik hrane | djelomično | unos, jela i kopiranje jučerašnjeg rade. Mikro nutrijenti se računaju u motoru (`src/domain/nutrients.ts`) ali se ne prikazuju na ekranu Hrana |
| 5 treninzi | gotovo | šest šablona, vlastiti raspored, setovi, sat, rekordi |
| 6 napredak i check-in | gotovo | check-in s težinama, mjerama i slikama, kalendar, spremnost |
| 7 Fitbit preko Google Health | gotovo | cron `/api/zdravlje/cron` u 04:30 |
| 8 izvještaji | djelomično | tjedni i mjesečni izvještaj rade u aplikaciji. Nema PDF-a, nema LLM sažetka, nema ponedjeljka u 06:00 |
| 9 poliranje | djelomično | offline radi, vidi dolje. Nema izvoza CSV ili JSON. Nema onboardinga u tri koraka |
| Gherkin | djelomično | jedan feature (`features/danas.feature`). Plan traži scenarij po fazi |

### Offline, provjereno 6.12.2026

- `/treniraj` se otvori bez mreže iz cachea, sat kuca, set se zapiše u `localStorage`.
- Kad mreže nema, zapis ide u red čekanja `forma:red`. Kad se mreža vrati, red se isprazni sam i zapis dođe na server.
- Provjereno Playwrightom: offline reload, upis seta, povratak mreže, pa provjera u tablicama `sessions` i `sets`. Testni zapis je poslije obrisan.
- Popravak istog dana: red se sada prazni nakon što se prijava osvježi. Prije je prvi push znao pasti na isteklu sesiju i zapis je čekao sljedeći prelazak na aplikaciju.

### Vremenska crta (6.12.2026)

- Kad završiš trening, svaka vježba ide na istu vremensku crtu na kojoj su Fitbit treninzi (`forma.uredaji_treninzi`, `izvor = 'forma'`). Jedan red po vježbi, s početkom, krajem i trajanjem.
- Red se piše preko `uredaji_upisi` i ponavlja po `vanjski_id`, pa završavanje istog treninga ne pravi duplikate.
- Kardio ekran ih prikazuje s oznakom "iz Forme". Puls i zone još ne stoje uz njih jer Fitbit uzorci nisu spojeni po vremenu. To je sljedeći korak.

### Dizajn gate

`npm run design:check` sada gleda `app` (prije je pokazivao na `src/app` koji ne postoji). Nalazi 7 FAIL, 1 REFLEX i 4 WARN, sve u `app/globals.css`, strelicama "›" na dva ekrana, srednjoj točki u meti vježbe i `:active` stanju. Gate još nije čist.
