import { createHmac, timingSafeEqual } from 'node:crypto';

// Bez vlastite tajne state se ne potpisuje. Javni anon kljuc nije tajna, pa nije ni zamjena.
export const imaTajnu = () => (process.env.HEALTH_STATE_SECRET ?? '').length >= 16;
const tajna = () => {
  if (!imaTajnu()) throw new Error('HEALTH_STATE_SECRET nije postavljen.');
  return process.env.HEALTH_STATE_SECRET as string;
};

export function potpisiState(userId: string) {
  const t = Date.now().toString(36);
  const tijelo = `${userId}.${t}`;
  const potpis = createHmac('sha256', tajna()).update(tijelo).digest('hex').slice(0, 32);
  return `${tijelo}.${potpis}`;
}

export function provjeriState(state: string | null): string | null {
  if (!state || !imaTajnu()) return null;
  const dijelovi = state.split('.');
  if (dijelovi.length !== 3) return null;
  const [userId, t, potpis] = dijelovi;
  const ocekivano = createHmac('sha256', tajna()).update(`${userId}.${t}`).digest('hex').slice(0, 32);
  const a = Buffer.from(potpis);
  const b = Buffer.from(ocekivano);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const starost = Date.now() - Number.parseInt(t, 36);
  if (!Number.isFinite(starost) || starost > 15 * 60 * 1000) return null;
  return userId;
}
