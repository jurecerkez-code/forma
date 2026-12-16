/** Jezici sucelja. Hrvatski je pocetni jer je Forma nastala za njega. */
export const JEZICI = ['hr', 'en'] as const;
export type Jezik = (typeof JEZICI)[number];
export const POCETNI_JEZIK: Jezik = 'hr';
export const KOLACIC_JEZIKA = 'forma-jezik';

export function jeJezik(v: unknown): v is Jezik {
  return typeof v === 'string' && (JEZICI as readonly string[]).includes(v);
}

/**
 * Jezik iz zaglavlja preglednika, za prvo otvaranje prije izbora:
 * hrvatski (i srodni bs, sr) za hr, sve ostalo za en.
 */
export function jezikIzPreglednika(accept: string | null | undefined): Jezik {
  if (!accept) return POCETNI_JEZIK;
  const prvi = accept
    .split(',')
    .map((d) => d.trim().split(';')[0].toLowerCase())
    .find(Boolean);
  if (!prvi) return POCETNI_JEZIK;
  return /^(hr|bs|sr|sh)\b/.test(prvi) ? 'hr' : 'en';
}

/** Cijeli broj s oznakom tisućica na jeziku aplikacije: 1.585 ili 1,585. */
export function cijeliBroj(n: number, j: Jezik): string {
  return Math.round(n).toLocaleString(lokalizacija(j));
}

/** Oznaka za Intl formatiranje brojeva i datuma. */
export function lokalizacija(j: Jezik): string {
  return j === 'en' ? 'en-GB' : 'hr-HR';
}
