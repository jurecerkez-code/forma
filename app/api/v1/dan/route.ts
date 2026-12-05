import { greska, sTokenom, sloziDan } from '@/lib/api/podaci';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DATUM = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(zahtjev: Request) {
  const datum = new URL(zahtjev.url).searchParams.get('datum') ?? new Date().toISOString().slice(0, 10);
  if (!DATUM.test(datum)) return greska('Datum mora biti YYYY-MM-DD.', 400);

  return sTokenom(zahtjev, 30, (p) => sloziDan(p, datum));
}
