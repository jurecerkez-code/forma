import { odgovor } from '@/lib/api/podaci';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  return odgovor({
    ime: 'Forma API',
    verzija: 'v1',
    autentikacija: 'Authorization: Bearer <kljuc>. Kljuc se stvara u aplikaciji na /kljuc.',
    pocetak: {
      sazetak: '/api/v1/sazetak?dana=30',
      dan: '/api/v1/dan?datum=2026-12-05',
      povijest: '/api/v1/povijest?dana=90',
      aktivnost: '/api/v1/aktivnost?dana=30',
      profil: '/api/v1/profil',
    },
    mcp: {
      url: '/api/mcp',
      prijenos: 'Streamable HTTP, JSON-RPC 2.0',
      alati: [
        'forma_sazetak',
        'forma_dan',
        'forma_treninzi',
        'forma_prehrana',
        'forma_tezina',
        'forma_aktivnost',
        'forma_profil',
      ],
    },
    napomena: 'Sve rute su samo za citanje. dana ide od 1 do 730, datum je YYYY-MM-DD.',
  });
}
