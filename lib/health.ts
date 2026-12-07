const API = 'https://health.googleapis.com/v4';

export const OPSEZI = [
  'https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly',
  'https://www.googleapis.com/auth/googlehealth.health_metrics_and_measurements.readonly',
  'https://www.googleapis.com/auth/googlehealth.profile.readonly',
  'https://www.googleapis.com/auth/googlehealth.sleep.readonly',
].join(' ');

export function podrazumijevaniPovratak() {
  return process.env.HEALTH_REDIRECT_URI ?? 'https://forma-five-beryl.vercel.app/api/zdravlje/povratak';
}

export function adresaPristanka(state: string, povratak: string) {
  const p = new URLSearchParams({
    client_id: process.env.GOOGLE_HEALTH_CLIENT_ID ?? '',
    redirect_uri: povratak,
    response_type: 'code',
    access_type: 'offline',
    include_granted_scopes: 'true',
    prompt: 'consent',
    scope: OPSEZI,
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p.toString()}`;
}

export type Tokeni = {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  scope?: string;
  token_type: string;
  /** Koliko sekundi vrijedi refresh token; Google ga salje u testnom nacinu, inace izostane. */
  refresh_token_expires_in?: number;
};

const TIMEOUT_MS = 20_000;
const PONOVI_MS = 700;

/** Googleov poziv s tvrdim rokom i jednim ponovnim pokusajem na 429 ili 5xx. */
async function googleFetch(url: string, init: RequestInit) {
  const posalji = () => fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  let r = await posalji();
  if (r.status === 429 || r.status >= 500) {
    await new Promise((cekaj) => setTimeout(cekaj, PONOVI_MS));
    r = await posalji();
  }
  return r;
}

export async function razmijeniKod(kod: string, povratak: string): Promise<Tokeni> {
  const r = await googleFetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: kod,
      client_id: process.env.GOOGLE_HEALTH_CLIENT_ID ?? '',
      client_secret: process.env.GOOGLE_HEALTH_CLIENT_SECRET ?? '',
      redirect_uri: povratak,
      grant_type: 'authorization_code',
    }),
    cache: 'no-store',
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error_description ?? d.error ?? 'Razmjena koda nije uspjela.');
  return d as Tokeni;
}

/**
 * Google vraca invalid_grant kad refresh token vise ne vrijedi: istekao je (u testnom
 * nacinu OAuth aplikacije nakon 7 dana) ili je korisnik opozvao pristup. Tada pomaze
 * samo novo povezivanje, pa poruka to i kaze, a Profil po njoj nudi gumb.
 */
export const VEZA_ISTEKLA = 'Veza s Googleom je istekla ili je opozvana. Poveži Fitbit ponovno.';

export async function osvjeziToken(osvjezi: string): Promise<Tokeni> {
  const r = await googleFetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      refresh_token: osvjezi,
      client_id: process.env.GOOGLE_HEALTH_CLIENT_ID ?? '',
      client_secret: process.env.GOOGLE_HEALTH_CLIENT_SECRET ?? '',
      grant_type: 'refresh_token',
    }),
    cache: 'no-store',
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    if (d.error === 'invalid_grant') throw new Error(VEZA_ISTEKLA);
    throw new Error(d.error_description ?? d.error ?? 'Osvjezavanje tokena nije uspjelo.');
  }
  return d as Tokeni;
}

async function dohvati(pristup: string, put: string, init?: RequestInit) {
  const r = await googleFetch(`${API}${put}`, {
    ...init,
    headers: {
      authorization: `Bearer ${pristup}`,
      accept: 'application/json',
      ...(init?.body ? { 'content-type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
    cache: 'no-store',
  });
  const tekst = await r.text();
  let d: any = {};
  try {
    d = tekst ? JSON.parse(tekst) : {};
  } catch {
    d = {};
  }
  if (!r.ok) {
    const poruka = d?.error?.message ?? `Google Health vratio ${r.status}.`;
    throw new Error(poruka);
  }
  return d;
}

export type Identitet = { healthUserId?: string; legacyUserId?: string };

export async function identitet(pristup: string): Promise<Identitet> {
  const d = await dohvati(pristup, '/users/me/identity');
  return { healthUserId: d.healthUserId, legacyUserId: d.legacyUserId };
}

export type Dan = {
  datum: string;
  koraci?: number;
  aktivne_kcal?: number;
  tezina_kg?: number;
  san_min?: number;
  san_duboki_min?: number;
  san_rem_min?: number;
  san_budan_min?: number;
  puls_odmor?: number;
  hrv_ms?: number;
  dist_m?: number;
  ukupno_kcal?: number;
  azm_min?: number;
  zona_sagor_min?: number;
  zona_kardio_min?: number;
  zona_vrh_min?: number;
  spo2_pct?: number;
  disanje_bpm?: number;
};

const civil = (datum: string, sati = 0) => {
  const [g, m, d] = datum.split('-').map(Number);
  return { date: { year: g, month: m, day: d }, time: { hours: sati, minutes: 0, seconds: 0, nanos: 0 } };
};

async function dnevni(pristup: string, tip: string, od: string, do_: string) {
  const d = await dohvati(pristup, `/users/me/dataTypes/${tip}/dataPoints:dailyRollUp`, {
    method: 'POST',
    body: JSON.stringify({
      range: { start: civil(od), end: civil(do_, 23) },
      windowSizeDays: 1,
    }),
  });
  return (d.rollupDataPoints ?? []) as Record<string, unknown>[];
}

/** Kalendarski dan iz civilStartTime tocke dnevnog rollupa. */
export function danIzTocke(tocka: Record<string, unknown>): string | null {
  const c = tocka.civilStartTime as { date?: { year: number; month: number; day: number } } | undefined;
  if (!c?.date) return null;
  const { year, month, day } = c.date;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Broj iz Googleovog stringa ("1515") ili broja; sve sto nije broj daje undefined. */
export function broj(v: unknown): number | undefined {
  const n = typeof v === 'string' ? (v.trim() === '' ? Number.NaN : Number(v)) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined;
}

/**
 * Redak dnevnog rollupa pretvori u Formin redak aktivnosti.
 * Vraca null kad tocka nema datum ili tip nije podrzan.
 */
export function danIzRollupa(tip: string, tocka: Record<string, unknown>): Dan | null {
  const datum = danIzTocke(tocka);
  if (!datum) return null;

  const d: Dan = { datum };
  switch (tip) {
    case 'steps': {
      const s = tocka.steps as { countSum?: unknown; count_sum?: unknown } | undefined;
      const v = broj(s?.countSum ?? s?.count_sum);
      if (v !== undefined) d.koraci = Math.round(v);
      break;
    }
    case 'active-energy-burned': {
      const e = tocka.activeEnergyBurned as Record<string, unknown> | undefined;
      const v = broj(e?.kcalSum ?? e?.kcal_sum ?? e?.caloriesSum ?? e?.calories_sum);
      if (v !== undefined) d.aktivne_kcal = Math.round(v);
      break;
    }
    case 'weight': {
      const w = tocka.weight as Record<string, unknown> | undefined;
      const v = broj(w?.weightAvg ?? w?.weight_avg ?? w?.weightLast ?? w?.weight_last ?? w?.kgAvg);
      if (v !== undefined) d.tezina_kg = Math.round(v * 10) / 10;
      break;
    }
    case 'distance': {
      const s = tocka.distance as { millimetersSum?: unknown } | undefined;
      const v = broj(s?.millimetersSum);
      if (v !== undefined) d.dist_m = Math.round(v / 1000);
      break;
    }
    case 'total-calories': {
      const s = tocka.totalCalories as { kcalSum?: unknown } | undefined;
      const v = broj(s?.kcalSum);
      if (v !== undefined) d.ukupno_kcal = Math.round(v);
      break;
    }
    default:
      return null;
  }
  return d;
}

/** Dnevni koraci, aktivne kalorije i tezina za razdoblje. */
export async function dnevniPodaci(pristup: string, od: string, do_: string): Promise<Dan[]> {
  const poDanu = new Map<string, Dan>();
  const uzmi = (datum: string) => {
    const d = poDanu.get(datum) ?? { datum };
    poDanu.set(datum, d);
    return d;
  };

  for (const tip of ['steps', 'active-energy-burned', 'weight', 'distance', 'total-calories']) {
    const tocke = await dnevni(pristup, tip, od, do_).catch(() => []);
    for (const t of tocke) {
      const red = danIzRollupa(tip, t);
      if (red) Object.assign(uzmi(red.datum), red);
    }
  }

  const sutra = new Date(Date.parse(`${do_}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

  const san = await dnevniSan(pristup, od, sutra).catch(() => []);
  for (const s of san) {
    const d = uzmi(s.datum);
    if (s.san_min !== undefined) d.san_min = s.san_min;
    if (s.san_duboki_min !== undefined) d.san_duboki_min = s.san_duboki_min;
    if (s.san_rem_min !== undefined) d.san_rem_min = s.san_rem_min;
    if (s.san_budan_min !== undefined) d.san_budan_min = s.san_budan_min;
  }

  const oporavak = await dnevniOporavak(pristup, od, sutra).catch(() => []);
  for (const o of oporavak) {
    const d = uzmi(o.datum);
    if (o.puls_odmor !== undefined) d.puls_odmor = o.puls_odmor;
    if (o.hrv_ms !== undefined) d.hrv_ms = o.hrv_ms;
  }

  const kardio = await dnevniKardio(pristup, od, sutra).catch(() => []);
  for (const k of kardio) {
    const d = uzmi(k.datum);
    if (k.azm_min !== undefined) d.azm_min = k.azm_min;
    if (k.zona_sagor_min !== undefined) d.zona_sagor_min = k.zona_sagor_min;
    if (k.zona_kardio_min !== undefined) d.zona_kardio_min = k.zona_kardio_min;
    if (k.zona_vrh_min !== undefined) d.zona_vrh_min = k.zona_vrh_min;
    if (k.spo2_pct !== undefined) d.spo2_pct = k.spo2_pct;
    if (k.disanje_bpm !== undefined) d.disanje_bpm = k.disanje_bpm;
  }

  return [...poDanu.values()].sort((a, b) => a.datum.localeCompare(b.datum));
}


type Tocka = Record<string, unknown>;

async function popis(pristup: string, tip: string, filter: string, velicina = 100): Promise<Tocka[]> {
  const sve: Tocka[] = [];
  let token: string | undefined;
  for (let krug = 0; krug < 20; krug += 1) {
    const q = new URLSearchParams({ filter, pageSize: String(velicina) });
    if (token) q.set('pageToken', token);
    const d = await dohvati(pristup, `/users/me/dataTypes/${tip}/dataPoints?${q.toString()}`);
    sve.push(...((d.dataPoints ?? []) as Tocka[]));
    token = (d.nextPageToken as string | undefined) || undefined;
    if (!token) break;
  }
  return sve;
}

const msIz = (v: unknown) => {
  if (typeof v === 'number') return v;
  if (typeof v !== 'string') return 0;
  const kaoBroj = Number(v);
  if (Number.isFinite(kaoBroj) && !v.includes('-')) return kaoBroj;
  const ms = Date.parse(v);
  return Number.isNaN(ms) ? 0 : ms;
};
const minuta = (pocetak: unknown, kraj: unknown) => Math.max(0, Math.round((msIz(kraj) - msIz(pocetak)) / 60000));

const danIzDatuma = (datum: unknown) => {
  const d = datum as
    | { year?: number; month?: number; day?: number; date?: { year?: number; month?: number; day?: number } }
    | undefined;
  const k = d?.date ?? d;
  if (!k?.year || !k?.month || !k?.day) return null;
  return `${k.year}-${String(k.month).padStart(2, '0')}-${String(k.day).padStart(2, '0')}`;
};

/** Lokalni datum iz fizickog vremena i pomaka u sekundama, npr. "-14400s". */
function lokalniDatum(fizicko: unknown, pomak: unknown) {
  if (typeof fizicko !== 'string') return null;
  const sekunde = typeof pomak === 'string' ? Number(pomak.replace('s', '')) : 0;
  if (!Number.isFinite(sekunde)) return null;
  const d = new Date(Date.parse(fizicko) + sekunde * 1000);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

export type Sesija = {
  interval?: { startTime?: string; endTime?: string; endUtcOffset?: string };
  stages?: { startTime?: string; endTime?: string; type?: string }[];
  summary?: {
    minutesAsleep?: string;
    minutesAwake?: string;
    minutesToFallAsleep?: string;
    stagesSummary?: { type?: string; minutes?: string; count?: string }[];
  };
  metadata?: { mainSleep?: boolean };
};

/** Minute jedne faze sna; faze bez pocetka i kraja ne ulaze u zbroj. */
export function minuteFaze(stages: Sesija['stages'], tip: string): number {
  return (stages ?? [])
    .filter((x) => x.type === tip)
    .reduce((z, x) => z + minuta(x.startTime, x.endTime), 0);
}

/** Sesija sna u Formin redak; san_min je sazetak, faze dolaze iz odsjeka ili sazetka. */
export function sanIzSesije(s: Sesija | undefined): Dan | null {
  if (!s?.interval) return null;
  const datum = lokalniDatum(s.interval.endTime, s.interval.endUtcOffset);
  if (!datum) return null;

  const san = Math.round(Number(s.summary?.minutesAsleep ?? 0));
  if (!san) return null;

  const izSazetka = (tip: string) =>
    Math.round(Number((s.summary?.stagesSummary ?? []).find((x) => x.type === tip)?.minutes ?? 0));

  return {
    datum,
    san_min: san,
    san_duboki_min: minuteFaze(s.stages, 'DEEP') || izSazetka('DEEP') || undefined,
    san_rem_min: minuteFaze(s.stages, 'REM') || izSazetka('REM') || undefined,
    san_budan_min: minuteFaze(s.stages, 'AWAKE') || izSazetka('AWAKE') || undefined,
  };
}

/** Nocni san po danu, iz uskladenih sesija (reconcile). */
export async function dnevniSan(pristup: string, od: string, do_: string): Promise<Dan[]> {
  const filter = `sleep.interval.civil_end_time >= "${od}" AND sleep.interval.civil_end_time < "${do_}"`;
  const tocke = await popis(pristup, 'sleep', filter, 25);
  const najbolja = new Map<string, Dan>();

  for (const t of tocke) {
    const s = t.sleep as Sesija | undefined;
    const red = sanIzSesije(s);
    if (!red) continue;

    // Glavni san nosi noc; ako ga Google ne oznaci, uzima se najdulja sesija dana.
    const glavni = s?.metadata?.mainSleep === true;
    const prije = najbolja.get(red.datum);
    if (!prije || glavni || (prije.san_min ?? 0) < (red.san_min ?? 0)) najbolja.set(red.datum, red);
  }

  return [...najbolja.values()];
}

/** Puls u miru i HRV po danu. */
export async function dnevniOporavak(pristup: string, od: string, do_: string): Promise<Dan[]> {
  const poDanu = new Map<string, Dan>();
  const uzmi = (datum: string) => {
    const d = poDanu.get(datum) ?? { datum };
    poDanu.set(datum, d);
    return d;
  };

  const puls = await popis(
    pristup,
    'daily-resting-heart-rate',
    `daily_resting_heart_rate.date >= "${od}" AND daily_resting_heart_rate.date < "${do_}"`,
    1000,
  ).catch(() => []);
  for (const t of puls) {
    const p = t.dailyRestingHeartRate as { date?: unknown; beatsPerMinute?: string } | undefined;
    const datum = danIzDatuma(p?.date);
    const v = Number(p?.beatsPerMinute ?? 0);
    if (datum && v > 0) uzmi(datum).puls_odmor = Math.round(v);
  }

  const hrv = await popis(
    pristup,
    'daily-heart-rate-variability',
    `daily_heart_rate_variability.date >= "${od}" AND daily_heart_rate_variability.date < "${do_}"`,
    1000,
  ).catch(() => []);
  for (const t of hrv) {
    const h = t.dailyHeartRateVariability as
      | { date?: unknown; averageHeartRateVariabilityMilliseconds?: number }
      | undefined;
    const datum = danIzDatuma(h?.date);
    const v = h?.averageHeartRateVariabilityMilliseconds;
    if (datum && typeof v === 'number' && v > 0) uzmi(datum).hrv_ms = Math.round(v * 10) / 10;
  }

  return [...poDanu.values()];
}


const sekunde = (v: unknown) => {
  if (typeof v === 'number') return Math.max(0, Math.round(v));
  if (typeof v !== 'string') return 0;
  const n = Number(v.replace('s', ''));
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
};

const ZONA_IZ = { FAT_BURN: 'sagor', CARDIO: 'kardio', PEAK: 'vrh' } as const;

/** Aktivne zone minute, SpO2 i disanje po danu. */
export async function dnevniKardio(pristup: string, od: string, do_: string): Promise<Dan[]> {
  const poDanu = new Map<string, Dan>();
  const uzmi = (datum: string, zona?: string) => {
    const d = poDanu.get(datum) ?? { datum };
    if (zona === 'sagor') d.zona_sagor_min = d.zona_sagor_min ?? 0;
    if (zona === 'kardio') d.zona_kardio_min = d.zona_kardio_min ?? 0;
    if (zona === 'vrh') d.zona_vrh_min = d.zona_vrh_min ?? 0;
    poDanu.set(datum, d);
    return d;
  };

  const azm = await popis(
    pristup,
    'active-zone-minutes',
    `active_zone_minutes.interval.civil_start_time >= "${od}" AND active_zone_minutes.interval.civil_start_time < "${do_}"`,
    1000,
  ).catch(() => []);

  for (const t of azm) {
    const z = t.activeZoneMinutes as
      | {
          interval?: { startTime?: string; endTime?: string; startUtcOffset?: string; civilStartTime?: unknown };
          heartRateZone?: string;
          activeZoneMinutes?: string | number;
        }
      | undefined;
    if (!z?.interval) continue;
    const datum = danIzDatuma(z.interval.civilStartTime) ?? lokalniDatum(z.interval.startTime, z.interval.startUtcOffset);
    if (!datum) continue;
    const polje = ZONA_IZ[z.heartRateZone as keyof typeof ZONA_IZ];
    if (!polje) continue;
    const min = Math.max(1, minuta(z.interval.startTime, z.interval.endTime));
    const d = uzmi(datum, polje);
    const kljuc = `zona_${polje}_min` as 'zona_sagor_min' | 'zona_kardio_min' | 'zona_vrh_min';
    d[kljuc] = (d[kljuc] ?? 0) + min;
    d.azm_min = (d.azm_min ?? 0) + Math.round(Number(z.activeZoneMinutes ?? 0));
  }

  const zasi = await popis(
    pristup,
    'daily-oxygen-saturation',
    `daily_oxygen_saturation.date >= "${od}" AND daily_oxygen_saturation.date < "${do_}"`,
    1000,
  ).catch(() => []);
  for (const t of zasi) {
    const s = t.dailyOxygenSaturation as { date?: unknown; averagePercentage?: number } | undefined;
    const datum = danIzDatuma(s?.date);
    if (datum && typeof s?.averagePercentage === 'number') {
      uzmi(datum).spo2_pct = Math.round(s.averagePercentage * 10) / 10;
    }
  }

  const disanje = await popis(
    pristup,
    'daily-respiratory-rate',
    `daily_respiratory_rate.date >= "${od}" AND daily_respiratory_rate.date < "${do_}"`,
    1000,
  ).catch(() => []);
  for (const t of disanje) {
    const r = t.dailyRespiratoryRate as { date?: unknown; breathsPerMinute?: number } | undefined;
    const datum = danIzDatuma(r?.date);
    if (datum && typeof r?.breathsPerMinute === 'number') {
      uzmi(datum).disanje_bpm = Math.round(r.breathsPerMinute * 10) / 10;
    }
  }

  return [...poDanu.values()];
}

export type Trening = {
  vanjski_id: string;
  datum: string;
  pocetak: string;
  kraj: string;
  tip?: string;
  naziv?: string;
  trajanje_s?: number;
  kcal?: number;
  dist_m?: number;
  koraci?: number;
  puls_prosj?: number;
  zona_lako_s?: number;
  zona_umereno_s?: number;
  zona_jako_s?: number;
  zona_vrh_s?: number;
  izvor?: string;
};

export type SiroviTrening = {
  exercise?: {
    interval?: { startTime?: string; endTime?: string; startUtcOffset?: string };
    exerciseType?: string;
    displayName?: string;
    activeDuration?: string;
    metricsSummary?: {
      caloriesKcal?: number;
      distanceMillimeters?: number | string;
      steps?: string | number;
      averageHeartRateBeatsPerMinute?: string | number;
      heartRateZoneDurations?: {
        lightTime?: string;
        moderateTime?: string;
        vigorousTime?: string;
        peakTime?: string;
      };
    };
  };
  dataSource?: { platform?: string };
};

/** Jedna Googleova exercise tocka u Formin redak uredaji_treninzi; null kad nema intervala. */
export function treningIzTocke(sirovi: { name?: string } & SiroviTrening): Trening | null {
  const e = sirovi.exercise;
  const interval = e?.interval;
  if (!e || !interval?.startTime || !interval?.endTime) return null;
  const datum = lokalniDatum(interval.startTime, interval.startUtcOffset);
  if (!datum) return null;

  const m = e.metricsSummary;
  const zone = m?.heartRateZoneDurations;
  const distMm = broj(m?.distanceMillimeters);
  const kcal = broj(m?.caloriesKcal);
  const koraci = broj(m?.steps);
  const puls = broj(m?.averageHeartRateBeatsPerMinute);

  return {
    vanjski_id: sirovi.name ?? `${interval.startTime}-${e.exerciseType ?? 'trening'}`,
    datum,
    pocetak: interval.startTime,
    kraj: interval.endTime,
    tip: e.exerciseType,
    naziv: e.displayName,
    trajanje_s: sekunde(e.activeDuration) || minuta(interval.startTime, interval.endTime) * 60,
    kcal: kcal !== undefined ? Math.round(kcal) : undefined,
    dist_m: distMm !== undefined ? Math.round(distMm / 1000) || undefined : undefined,
    koraci: koraci !== undefined ? Math.round(koraci) : undefined,
    puls_prosj: puls !== undefined ? Math.round(puls) : undefined,
    zona_lako_s: sekunde(zone?.lightTime),
    zona_umereno_s: sekunde(zone?.moderateTime),
    zona_jako_s: sekunde(zone?.vigorousTime),
    zona_vrh_s: sekunde(zone?.peakTime),
    izvor: sirovi.dataSource?.platform ?? 'GOOGLE',
  };
}

/** Uredajevi treninzi sa zonama, iz Google Healtha. */
export async function uredajiTreninzi(pristup: string, od: string, do_: string): Promise<Trening[]> {
  const tocke = await popis(
    pristup,
    'exercise',
    `exercise.interval.civil_start_time >= "${od}" AND exercise.interval.civil_start_time < "${do_}"`,
    100,
  );

  const rez: Trening[] = [];
  for (const sirovi of tocke as unknown as ({ name?: string } & SiroviTrening)[]) {
    const trening = treningIzTocke(sirovi);
    if (trening) rez.push(trening);
  }

  return rez.sort((a, b) => a.pocetak.localeCompare(b.pocetak));
}
