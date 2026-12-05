const API = 'https://health.googleapis.com/v4';

export const OPSEZI = [
  'https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly',
  'https://www.googleapis.com/auth/googlehealth.health_metrics_and_measurements.readonly',
  'https://www.googleapis.com/auth/googlehealth.profile.readonly',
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

type Tokeni = {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  scope?: string;
  token_type: string;
};

export async function razmijeniKod(kod: string, povratak: string): Promise<Tokeni> {
  const r = await fetch('https://oauth2.googleapis.com/token', {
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

export async function osvjeziToken(osvjezi: string): Promise<Tokeni> {
  const r = await fetch('https://oauth2.googleapis.com/token', {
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
  const d = await r.json();
  if (!r.ok) throw new Error(d.error_description ?? d.error ?? 'Osvjezavanje tokena nije uspjelo.');
  return d as Tokeni;
}

async function dohvati(pristup: string, put: string, init?: RequestInit) {
  const r = await fetch(`${API}${put}`, {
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
  const d = tekst ? JSON.parse(tekst) : {};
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

export type Dan = { datum: string; koraci?: number; aktivne_kcal?: number; tezina_kg?: number };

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

const danIz = (tocka: Record<string, unknown>) => {
  const c = tocka.civilStartTime as { date?: { year: number; month: number; day: number } } | undefined;
  if (!c?.date) return null;
  const { year, month, day } = c.date;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

const broj = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

/** Dnevni koraci, aktivne kalorije i tezina za razdoblje. */
export async function dnevniPodaci(pristup: string, od: string, do_: string): Promise<Dan[]> {
  const poDanu = new Map<string, Dan>();
  const uzmi = (datum: string) => {
    const d = poDanu.get(datum) ?? { datum };
    poDanu.set(datum, d);
    return d;
  };

  const koraci = await dnevni(pristup, 'steps', od, do_).catch(() => []);
  for (const t of koraci) {
    const datum = danIz(t);
    const v = broj((t.steps as { countSum?: number } | undefined)?.countSum ?? (t.steps as { count_sum?: number } | undefined)?.count_sum);
    if (datum && v !== undefined) uzmi(datum).koraci = Math.round(v);
  }

  const energija = await dnevni(pristup, 'active-energy-burned', od, do_).catch(() => []);
  for (const t of energija) {
    const datum = danIz(t);
    const e = t.activeEnergyBurned as Record<string, number> | undefined;
    const v = broj(e?.kcalSum ?? e?.kcal_sum ?? e?.caloriesSum ?? e?.calories_sum);
    if (datum && v !== undefined) uzmi(datum).aktivne_kcal = Math.round(v);
  }

  const tezina = await dnevni(pristup, 'weight', od, do_).catch(() => []);
  for (const t of tezina) {
    const datum = danIz(t);
    const w = t.weight as Record<string, number> | undefined;
    const v = broj(w?.weightAvg ?? w?.weight_avg ?? w?.weightLast ?? w?.weight_last ?? w?.kgAvg);
    if (datum && v !== undefined) uzmi(datum).tezina_kg = Math.round(v * 10) / 10;
  }

  return [...poDanu.values()].sort((a, b) => a.datum.localeCompare(b.datum));
}
