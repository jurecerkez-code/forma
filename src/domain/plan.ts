// Sto danas trenirati i s kojom tezinom. Bez Reacta i bez mreze.

import { nextTarget, type NextTarget } from './progression';
import type { LogSesije, VrijemeTreninga } from './sesija';

const broj = (v: string) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/**
 * Dan programa za danas. Ako je danas vec nesto upisano u ovom programu, ostaje
 * taj dan. Inace dan nakon zadnjeg odradjenog, ukrug. Bez povijesti prvi dan.
 */
export function sljedeciDan(log: LogSesije, programId: string, dani: string[], datum: string): string {
  if (!dani.length) return '';
  const prefiks = `${programId}:`;
  const odradjen = (zaDan: LogSesije[string] | undefined) =>
    Object.entries(zaDan ?? {})
      .filter(([k, vjezbe]) => k.startsWith(prefiks) && Object.values(vjezbe ?? {}).some((s) => (s ?? []).some((x) => x?.gotov)))
      .map(([k]) => k.slice(prefiks.length))
      .filter((k) => dani.includes(k));

  const danas = odradjen(log?.[datum]);
  if (danas.length) return danas[danas.length - 1];

  const datumi = Object.keys(log ?? {})
    .filter((d) => d < datum)
    .sort()
    .reverse();
  for (const d of datumi) {
    const bio = odradjen(log[d]);
    if (bio.length) {
      // Isti datum s dva dana programa: ide se od onog koji je kasnije u programu.
      const zadnji = Math.max(...bio.map((k) => dani.indexOf(k)));
      return dani[(zadnji + 1) % dani.length];
    }
  }
  return dani[0];
}

export type Prijedlog = { kg: number | null; reps: number; razlog: string; razlogEn: string; akcija: NextTarget['action'] };

/** Prijedlog za danas iz zadnjeg treninga te vjezbe: dvostruka progresija. */
export function prijedlog(
  zadnjiSetovi: { kg: string; reps: string }[] | null,
  plan: { repsMin: number; repsMax: number; incrementKg: number },
): Prijedlog | null {
  if (!zadnjiSetovi?.length) return null;
  const setovi = zadnjiSetovi
    .map((s) => ({ weightKg: broj(s.kg) || null, reps: Math.trunc(broj(s.reps)), rir: null }))
    .filter((s) => s.reps > 0);
  if (!setovi.length) return null;
  const t = nextTarget(setovi, plan);
  return { kg: t.weightKg, reps: t.repsTarget, razlog: t.reason, razlogEn: t.reasonEn, akcija: t.action };
}

/** Odmor izmedju serija: teze serije s manje ponavljanja trebaju duzi odmor. */
export function odmorSekundi(repsMax: number): number {
  if (repsMax <= 6) return 180;
  if (repsMax <= 12) return 120;
  return 90;
}

type SvaVremena = Record<string, Record<string, VrijemeTreninga>>;

/**
 * Trening koji je ostao upaljen (zaboravljen gumb, zatvoren mobitel) zatvara se
 * sam kad nema aktivnosti dulje od granice, ili kad je s nekog prethodnog dana.
 * Kraj je zadnja aktivnost, ne trenutak zatvaranja, da trajanje ne naraste na sate.
 * Vraca null kad nema sto zatvoriti.
 */
export function zatvoriZaboravljene(sva: SvaVremena, sada: Date, datum: string, granicaMin = 90): SvaVremena | null {
  let promjena = false;
  const izlaz: SvaVremena = {};
  for (const [d, treninzi] of Object.entries(sva ?? {})) {
    izlaz[d] = { ...treninzi };
    for (const [kljuc, v] of Object.entries(treninzi ?? {})) {
      if (!v || v.do) continue;
      const zadnje = [v.akt, v.od, ...Object.values(v.vjezbe ?? {}).flatMap((x) => [x.od, x.do])]
        .filter((x): x is string => typeof x === 'string')
        .sort()
        .pop()!;
      const mirovanje = (sada.getTime() - new Date(zadnje).getTime()) / 60000;
      if (d >= datum && mirovanje < granicaMin) continue;
      const vjezbe = Object.fromEntries(Object.entries(v.vjezbe ?? {}).map(([ime, x]) => [ime, x.do ? x : { ...x, do: zadnje }]));
      izlaz[d][kljuc] = { ...v, do: zadnje, vjezbe };
      promjena = true;
    }
  }
  return promjena ? izlaz : null;
}
