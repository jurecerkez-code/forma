import { danaIz, sTokenom } from '@/lib/api/podaci';
import { sastaviSazetak } from '@/lib/api/sazetak';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(zahtjev: Request) {
  return sTokenom(zahtjev, danaIz(zahtjev, 30), sastaviSazetak);
}
