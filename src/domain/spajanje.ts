// Spajanje zapisa s racuna i zapisa na uredjaju. Cisto, bez localStoragea i mreze,
// da se pravila mogu testirati: noviji dan pobjedjuje, dan koji ceka u redu ostaje
// lokalni, a obrisan dan s racuna brise se i na uredjaju.

import type { Vrsta } from './paket';

export type SetLokalno = { kg: string; reps: string; gotov: boolean };
export type CheckinLokalno = { kg?: string; struk?: string; ruka?: string; noga?: string; foto?: string[] };
export type ObrokLokalno = {
  ime: string;
  kcal: number;
  p: number;
  u: number;
  m: number;
  g?: number;
  n?: Record<string, number>;
  izvor?: string;
};

export type DanPromjena = { vrsta: Vrsta; datum: string; ts: string; sadrzaj: unknown };

type Broj = number | string | null | undefined;
const tekst = (v: Broj) => (v === null || v === undefined || v === '' ? '' : String(v));
const broj = (v: Broj) => {
  const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

/** Sadrzaj dana iz baze u oblik koji drzi uredjaj. Null znaci da dan na racunu ne postoji. */
export function izServera(vrsta: Vrsta, sadrzaj: unknown): unknown {
  if (vrsta === 'checkin') {
    if (!sadrzaj || typeof sadrzaj !== 'object') return null;
    const c = sadrzaj as Record<string, Broj | string[]>;
    return {
      kg: tekst(c.kg as Broj),
      struk: tekst(c.struk as Broj),
      ruka: tekst(c.ruka as Broj),
      noga: tekst(c.noga as Broj),
      foto: Array.isArray(c.foto) ? c.foto.filter((f) => typeof f === 'string') : [],
    } satisfies CheckinLokalno;
  }

  if (vrsta === 'hrana') {
    const lista = Array.isArray(sadrzaj) ? sadrzaj : [];
    if (!lista.length) return null;
    return lista.map((o: Record<string, unknown>) => {
      const obrok: ObrokLokalno = {
        ime: String(o.ime ?? ''),
        kcal: broj(o.kcal as Broj),
        p: broj(o.p as Broj),
        u: broj(o.u as Broj),
        m: broj(o.m as Broj),
      };
      if (o.g !== null && o.g !== undefined) obrok.g = broj(o.g as Broj);
      if (o.n && typeof o.n === 'object') obrok.n = o.n as Record<string, number>;
      if (typeof o.izvor === 'string') obrok.izvor = o.izvor;
      return obrok;
    });
  }

  if (!sadrzaj || typeof sadrzaj !== 'object' || !Object.keys(sadrzaj).length) return null;
  const dani: Record<string, Record<string, SetLokalno[]>> = {};
  for (const [kljucDana, vjezbe] of Object.entries(sadrzaj as Record<string, Record<string, unknown[]>>)) {
    dani[kljucDana] = {};
    for (const [vjezba, setovi] of Object.entries(vjezbe ?? {})) {
      const lista: SetLokalno[] = [];
      for (const s of (Array.isArray(setovi) ? setovi : []) as { set_no?: number; kg?: Broj; reps?: Broj }[]) {
        const i = Math.max(0, Math.min(59, (s.set_no ?? 1) - 1));
        lista[i] = { kg: tekst(s.kg), reps: tekst(s.reps), gotov: true };
      }
      // Preskocen set ne smije ostaviti rupu u nizu.
      for (let i = 0; i < lista.length; i++) lista[i] ??= { kg: '', reps: '', gotov: false };
      dani[kljucDana][vjezba] = lista;
    }
  }
  return dani;
}

export type Lokalno = Record<Vrsta, Record<string, unknown>>;
export type Izmjene = Partial<Record<Vrsta, Record<string, string>>>;

/**
 * Spoji promijenjene dane s racuna u lokalni zapis. Vraca nove mape i koje su se
 * vrste promijenile. Dan koji ceka u redu ili je lokalno noviji se ne dira.
 */
export function spoji(
  lokalno: Lokalno,
  izmjene: Izmjene,
  uRedu: Set<string>,
  dani: DanPromjena[],
): { lokalno: Lokalno; izmjene: Izmjene; promijenjeno: Vrsta[] } {
  const novo: Lokalno = { checkin: { ...lokalno.checkin }, log: { ...lokalno.log }, hrana: { ...lokalno.hrana } };
  const noveIzmjene: Izmjene = {
    checkin: { ...(izmjene.checkin ?? {}) },
    log: { ...(izmjene.log ?? {}) },
    hrana: { ...(izmjene.hrana ?? {}) },
  };
  const promijenjeno = new Set<Vrsta>();

  for (const d of dani) {
    if (uRedu.has(`${d.vrsta}:${d.datum}`)) continue;
    const tsLokalno = noveIzmjene[d.vrsta]?.[d.datum];
    if (tsLokalno && Date.parse(d.ts) <= Date.parse(tsLokalno)) continue;

    const vrijednost = izServera(d.vrsta, d.sadrzaj);
    if (vrijednost === null) {
      if (d.datum in novo[d.vrsta]) {
        delete novo[d.vrsta][d.datum];
        promijenjeno.add(d.vrsta);
      }
    } else {
      novo[d.vrsta][d.datum] = vrijednost;
      promijenjeno.add(d.vrsta);
    }
    noveIzmjene[d.vrsta]![d.datum] = d.ts;
  }

  return { lokalno: novo, izmjene: noveIzmjene, promijenjeno: [...promijenjeno] };
}

/**
 * Nakon prvog punog povlacenja: dani koji postoje samo na uredjaju idu u red, da
 * zapisi iz vremena prije prijave sami stignu na racun. Prazni dani se preskacu.
 */
export function zaPrijenos(lokalno: Lokalno, naRacunu: Set<string>): { vrsta: Vrsta; datum: string }[] {
  const izlaz: { vrsta: Vrsta; datum: string }[] = [];
  for (const vrsta of ['checkin', 'log', 'hrana'] as Vrsta[]) {
    for (const [datum, v] of Object.entries(lokalno[vrsta] ?? {})) {
      if (naRacunu.has(`${vrsta}:${datum}`)) continue;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) continue;
      if (v == null || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Object.keys(v).length)) continue;
      izlaz.push({ vrsta, datum });
    }
  }
  return izlaz;
}
