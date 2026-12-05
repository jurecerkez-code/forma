import type { Log } from '@/lib/store';

export type Serija = { kg: string; reps: string; gotov: boolean };
export type Zapis = { datum: string; setovi: Serija[] };

function broj(v: string) {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

export function e1rm(kg: number, reps: number) {
  if (kg <= 0 || reps <= 0) return 0;
  return Math.round(kg * (1 + reps / 30));
}

export function povijestVjezbe(log: Log, vjezba: string): Zapis[] {
  const trazena = String(vjezba).trim().toLowerCase();
  const zapisi: Zapis[] = [];
  for (const [datum, dani] of Object.entries(log ?? {})) {
    for (const vjezbe of Object.values(dani ?? {})) {
      for (const [ime, setovi] of Object.entries(vjezbe ?? {})) {
        if (ime.trim().toLowerCase() !== trazena) continue;
        const korisni = (setovi ?? []).filter((s) => s?.gotov && broj(s.kg) > 0);
        if (korisni.length) zapisi.push({ datum, setovi: korisni });
      }
    }
  }
  return zapisi.sort((a, b) => (a.datum < b.datum ? 1 : -1));
}

export function zadnji(log: Log, vjezba: string, osimDatuma?: string): Zapis | null {
  return povijestVjezbe(log, vjezba).find((z) => z.datum !== osimDatuma) ?? null;
}

export function rekord(log: Log, vjezba: string) {
  let najbolji = { kg: 0, reps: 0, e1rm: 0, datum: '' };
  for (const z of povijestVjezbe(log, vjezba)) {
    for (const s of z.setovi) {
      const kg = broj(s.kg);
      const reps = broj(s.reps);
      const e = e1rm(kg, reps);
      if (e > najbolji.e1rm) najbolji = { kg, reps, e1rm: e, datum: z.datum };
    }
  }
  return najbolji.e1rm ? najbolji : null;
}

export function sazetak(z: Zapis) {
  return z.setovi
    .slice(0, 3)
    .map((s) => `${s.kg}x${s.reps}`)
    .join(', ');
}
