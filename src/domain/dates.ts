const DAY_MS = 86_400_000;

// Dates are calendar strings (YYYY-MM-DD), never timestamps: a user at 00:30 in Berlin
// still belongs to the previous day, so everything daily keys on their local date.

export function toISO(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function fromISO(iso: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) throw new RangeError(`Not a calendar date: ${iso}`);
  const [, y, m, d] = match;
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  // Date rolls 2026-02-30 into March, so the only proof of a real day is the round trip.
  if (toISO(date) !== iso) throw new RangeError(`Not a calendar date: ${iso}`);
  return date;
}

export function addDays(iso: string, days: number): string {
  return toISO(new Date(fromISO(iso).getTime() + days * DAY_MS));
}

export function daysBetween(from: string, to: string): number {
  return Math.round((fromISO(to).getTime() - fromISO(from).getTime()) / DAY_MS);
}

export function weekStart(iso: string): string {
  const day = fromISO(iso).getUTCDay();
  const backToMonday = (day + 6) % 7;
  return addDays(iso, -backToMonday);
}

export function monthRange(iso: string): { start: string; end: string } {
  const date = fromISO(iso);
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
  const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0));
  return { start: toISO(start), end: toISO(end) };
}

/** Izvještaj koji se nudi na Danas: zadnji dan mjeseca ovaj, prvih pet dana prošli. */
export function mjesecZaIzvjestaj(iso: string): { mjesec: 'ovaj' | 'prosli'; od: string; do: string } | null {
  const ovaj = monthRange(iso);
  if (iso === ovaj.end) return { mjesec: 'ovaj', od: ovaj.start, do: ovaj.end };
  if (fromISO(iso).getUTCDate() > 5) return null;
  const prosli = monthRange(addDays(ovaj.start, -1));
  return { mjesec: 'prosli', od: prosli.start, do: prosli.end };
}

export function eachDay(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/** Kalendarski dan u zoni korisnika. Server radi u UTC-u, a dan u Berlinu pocinje sat ranije. */
export function danasU(zona = 'Europe/Berlin', sada: Date = new Date()): string {
  const dijelovi = new Intl.DateTimeFormat('en-CA', {
    timeZone: zona,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(sada);
  const dio = (tip: string) => dijelovi.find((d) => d.type === tip)?.value ?? '';
  return `${dio('year')}-${dio('month')}-${dio('day')}`;
}

/** Datum za prikaz: 05.12.2026, na engleskom 05/12/2026 */
export function prikaziDatum(iso: string, j: 'hr' | 'en' = 'hr'): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  return j === 'en' ? `${m[3]}/${m[2]}/${m[1]}` : `${m[3]}.${m[2]}.${m[1]}`;
}
