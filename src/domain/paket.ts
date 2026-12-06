// Oblik zapisa koji ide u bazu. Uredjaj cuva ono sto je korisnik utipkao ("72,5"),
// a baza prima samo tocku i cijele brojeve gdje treba. Ovdje se to sredjuje,
// prije slanja, da jedan zarez ne zaglavi cijeli dan u redu cekanja.

import { ocistiNutrijente } from './obrok';

export type Vrsta = 'checkin' | 'log' | 'hrana';

/** "72,5" -> "72.5", " 80 " -> "80", "abc" -> "". Negativno i beskonacno ne prolazi. */
export function decimalni(v: unknown): string {
  if (v == null) return '';
  const t = String(v).trim().replace(',', '.');
  if (t === '') return '';
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? String(n) : '';
}

/** Ponavljanja su cijeli broj: "8" -> "8", "8,0" -> "8", "8,5" -> "8". */
export function cijeli(v: unknown): string {
  const d = decimalni(v);
  return d === '' ? '' : String(Math.trunc(Number(d)));
}

/** Slika jos nije na racunu dok je data: URL; u bazu idu samo putanje iz storagea. */
export function jeLokalnaSlika(f: unknown): f is string {
  return typeof f === 'string' && f.startsWith('data:');
}

type SetUlaz = { kg?: unknown; reps?: unknown; gotov?: unknown };

/** Zapis za gurni_dan: brojevi s tockom, bez lokalnih slika. */
export function ocistiPaket(vrsta: Vrsta, podatak: unknown): unknown {
  if (vrsta === 'checkin') {
    const c = (podatak ?? {}) as Record<string, unknown>;
    const foto = Array.isArray(c.foto) ? c.foto.filter((f) => typeof f === 'string' && f !== '' && !jeLokalnaSlika(f)) : [];
    return {
      kg: decimalni(c.kg),
      struk: decimalni(c.struk),
      ruka: decimalni(c.ruka),
      noga: decimalni(c.noga),
      foto,
    };
  }

  if (vrsta === 'log') {
    const dani = (podatak ?? {}) as Record<string, Record<string, SetUlaz[]>>;
    const izlaz: Record<string, Record<string, { kg: string; reps: string; gotov: boolean }[]>> = {};
    for (const [dan, vjezbe] of Object.entries(dani)) {
      izlaz[dan] = {};
      for (const [vjezba, setovi] of Object.entries(vjezbe ?? {})) {
        izlaz[dan][vjezba] = (Array.isArray(setovi) ? setovi : []).map((s) => ({
          kg: decimalni(s?.kg),
          reps: cijeli(s?.reps),
          gotov: s?.gotov === true,
        }));
      }
    }
    return izlaz;
  }

  const obroci = Array.isArray(podatak) ? podatak : [];
  return obroci.map((o) => {
    const r = (o ?? {}) as Record<string, unknown>;
    const obrok: Record<string, unknown> = {
      ime: String(r.ime ?? '').slice(0, 120),
      kcal: Number(decimalni(r.kcal) || 0),
      p: Number(decimalni(r.p) || 0),
      u: Number(decimalni(r.u) || 0),
      m: Number(decimalni(r.m) || 0),
    };
    // Grami, nutrijenti porcije i izvor idu s obrokom kad ih ima; baza prima do 4 kB nutrijenata.
    const g = Number(decimalni(r.g));
    if (decimalni(r.g) !== '' && g > 0 && g <= 5000) obrok.g = g;
    const n = ocistiNutrijente(r.n);
    if (n && JSON.stringify(n).length <= 4096) obrok.n = n;
    if (typeof r.izvor === 'string' && r.izvor) obrok.izvor = r.izvor.slice(0, 60);
    return obrok;
  });
}
