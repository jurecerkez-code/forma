import { cookies, headers } from 'next/headers';
import { KOLACIC_JEZIKA, jeJezik, jezikIzPreglednika, type Jezik } from '@/src/domain/jezik';
import { poruke } from './poruke';

/**
 * Jezik za ovaj zahtjev: kolacic (postavlja ga prijava iz profila ili izbor),
 * inace jezik preglednika. Racun je izvor istine; kolacic je njegova kopija.
 */
export async function jezik(): Promise<Jezik> {
  const k = (await cookies()).get(KOLACIC_JEZIKA)?.value;
  if (jeJezik(k)) return k;
  return jezikIzPreglednika((await headers()).get('accept-language'));
}

export async function prijevod() {
  const j = await jezik();
  return { j, t: poruke(j) };
}
