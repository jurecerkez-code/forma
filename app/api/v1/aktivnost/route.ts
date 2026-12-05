import { danaIz, sTokenom } from '@/lib/api/podaci';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(zahtjev: Request) {
  return sTokenom(zahtjev, danaIz(zahtjev, 30), (p) => ({ od: p.od, do: p.do, aktivnost: p.aktivnost }));
}
