// Racun za jedan trening: obujam, rekordi i trajanje. Bez Reacta i bez mreze.

export type Serija = { kg: string; reps: string; gotov: boolean };
export type LogSesije = Record<string, Record<string, Record<string, Serija[]>>>;

export type VrijemeVjezbe = { od: string; do: string | null };
/** akt je zadnja aktivnost (kvacica, unos, otvorena vjezba); po njoj se zatvara zaboravljen trening. */
export type VrijemeTreninga = VrijemeVjezbe & { vjezbe?: Record<string, VrijemeVjezbe>; akt?: string };

export type Rekord = { kg: number; reps: number; e1rm: number; datum: string };

export function broj(v: string) {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function e1rm(kg: number, reps: number) {
  if (kg <= 0 || reps <= 0) return 0;
  return Math.round(kg * (1 + reps / 30));
}

/**
 * Što nedostaje da bi set vrijedio kao odrađen. Set bez ponavljanja izvještaj ne
 * može pročitati, pa kvačica prvo traži brojke. Kilaža se traži samo za vježbe s
 * utegom; upisana nula je odgovor (samo tijelo), prazno polje nije.
 */
export function stoNedostaje(set: { kg: string; reps: string }, sUtegom: boolean): ('kg' | 'reps')[] {
  const n: ('kg' | 'reps')[] = [];
  const kg = String(set.kg ?? '').trim().replace(',', '.');
  if (sUtegom && (kg === '' || !Number.isFinite(Number(kg)) || Number(kg) < 0)) n.push('kg');
  if (Math.trunc(broj(set.reps)) <= 0) n.push('reps');
  return n;
}

export function obujamSetova(setovi: Serija[]) {
  return setovi.filter((s) => s?.gotov).reduce(
    (z, s) => {
      const kg = broj(s.kg);
      const reps = broj(s.reps);
      z.kg += kg * reps;
      z.serija += 1;
      z.ponavljanja += reps;
      return z;
    },
    { kg: 0, serija: 0, ponavljanja: 0 },
  );
}

export function obujamKljuca(log: LogSesije, datum: string, kljuc: string) {
  const vjezbe = log?.[datum]?.[kljuc] ?? {};
  return Object.values(vjezbe).reduce((z, setovi) => {
    const o = obujamSetova(setovi ?? []);
    z.kg += o.kg;
    z.serija += o.serija;
    z.ponavljanja += o.ponavljanja;
    return z;
  }, { kg: 0, serija: 0, ponavljanja: 0 });
}

export function najboljiSet(setovi: Serija[]): Rekord | null {
  let najbolji: Rekord | null = null;
  for (const s of setovi ?? []) {
    if (!s?.gotov) continue;
    const kg = broj(s.kg);
    const reps = broj(s.reps);
    const e = e1rm(kg, reps);
    if (e > (najbolji?.e1rm ?? 0)) najbolji = { kg, reps, e1rm: e, datum: '' };
  }
  return najbolji;
}

const normal = (s: string) => String(s ?? '').trim().toLowerCase();

// Najbolji set prije ovog datuma. Novi rekord se mjeri prema njemu.
export function rekordPrije(log: LogSesije, vjezba: string, datum: string): Rekord | null {
  let najbolji: Rekord | null = null;
  for (const [d, dani] of Object.entries(log ?? {})) {
    if (d >= datum) continue;
    for (const vjezbe of Object.values(dani ?? {})) {
      for (const [ime, setovi] of Object.entries(vjezbe ?? {})) {
        if (normal(ime) !== normal(vjezba)) continue;
        const n = najboljiSet(setovi ?? []);
        if (n && n.e1rm > (najbolji?.e1rm ?? 0)) najbolji = { ...n, datum: d };
      }
    }
  }
  return najbolji;
}

// Vjezbe u kojima je danas oboren rekord. Prije je null kad je prvi zabiljezeni put.
export function noviRekordi(log: LogSesije, datum: string, kljuc: string) {
  const vjezbe = log?.[datum]?.[kljuc] ?? {};
  const rezultat: { vjezba: string; danas: Rekord; prije: Rekord | null }[] = [];
  for (const [ime, setovi] of Object.entries(vjezbe)) {
    const danas = najboljiSet(setovi ?? []);
    if (!danas) continue;
    const stari = rekordPrije(log, ime, datum);
    if (danas.e1rm > (stari?.e1rm ?? 0)) {
      rezultat.push({ vjezba: ime, danas, prije: stari ?? null });
    }
  }
  return rezultat;
}

export function minuteIzmedju(od: string, do_: string | null, sada = Date.now()) {
  const kraj = do_ ? new Date(do_).getTime() : sada;
  const sek = (kraj - new Date(od).getTime()) / 1000;
  return Math.max(0, Math.round(sek / 60));
}

// Vremena po vjezbi, redom kako su radene. Vjezbe bez vremena se preskacu.
export function minuteVjezbi(v: VrijemeTreninga | null) {
  const vjezbe = v?.vjezbe ?? {};
  return Object.entries(vjezbe)
    .filter(([, t]) => t?.od)
    .map(([ime, t]) => ({ ime, minuta: minuteIzmedju(t.od, t.do) }))
    .sort((a, b) => {
      const aod = vjezbe[a.ime].od;
      const bod = vjezbe[b.ime].od;
      return aod < bod ? -1 : 1;
    });
}
