import { danaIz, sTokenom } from '@/lib/api/podaci';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(zahtjev: Request) {
  return sTokenom(zahtjev, danaIz(zahtjev, 7), (p) => ({ profil: p.profil }));
}
