import { danaZaDatum, greska, sTokenom, sloziDan } from '@/lib/api/podaci';
import { danasU } from '@/src/domain/dates';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DATUM = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(zahtjev: Request) {
  const datum = new URL(zahtjev.url).searchParams.get('datum') ?? danasU();
  if (!DATUM.test(datum)) return greska('Datum mora biti YYYY-MM-DD.', 400);

  const dana = danaZaDatum(datum);
  if (dana === null) return greska('Datum mora biti stvaran dan, ne u buducnosti i ne stariji od 730 dana.', 400);

  return sTokenom(zahtjev, dana, (p) => sloziDan(p, datum));
}
