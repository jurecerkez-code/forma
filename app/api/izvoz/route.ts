import { NextResponse } from 'next/server';
import { currentUser, supabaseServer } from '@/lib/supabase/server';
import { danasU } from '@/src/domain/dates';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Tablice koje korisnik smije citati (RLS: samo svoje redove). Veza s Googleom i
// API kljucevi idu preko funkcija koje ne vracaju tokene ni hasheve.
const TABLICE = ['profiles', 'checkins', 'sessions', 'sets', 'meals', 'aktivnost', 'uredaji_treninzi', 'moji_proizvodi'] as const;
const STRANICA = 1000;

/**
 * Svi podaci korisnika u jednoj JSON datoteci: za kopiju, prelazak drugdje ili
 * uvid u to sto Forma o tebi cuva. Slike check-ina idu kao linkovi koji vrijede 7 dana.
 */
export async function GET() {
  const korisnik = await currentUser();
  if (!korisnik) return NextResponse.json({ greska: 'Prijavi se.' }, { status: 401 });
  const sb = await supabaseServer();

  const podaci: Record<string, unknown> = {};
  const greske: string[] = [];

  for (const t of TABLICE) {
    const redovi: unknown[] = [];
    for (let od = 0; ; od += STRANICA) {
      const { data, error } = await sb.from(t).select('*').range(od, od + STRANICA - 1);
      if (error) {
        // Tablica iz migracije koja jos nije pustena; ostale idu dalje.
        greske.push(t);
        break;
      }
      redovi.push(...(data ?? []));
      if (!data || data.length < STRANICA) break;
    }
    podaci[t] = redovi;
  }

  const [{ data: veza }, { data: kljucevi }] = await Promise.all([sb.rpc('veza_stanje'), sb.rpc('api_kljucevi_lista')]);
  podaci.fitbit_veza = veza ?? null;
  podaci.api_kljucevi = kljucevi ?? [];

  const slike: { putanja: string; link: string | null }[] = [];
  const { data: datoteke } = await sb.storage.from('checkini').list(korisnik.id, { limit: 1000 });
  if (datoteke?.length) {
    const putanje = datoteke.map((f) => `${korisnik.id}/${f.name}`);
    const { data: linkovi } = await sb.storage.from('checkini').createSignedUrls(putanje, 7 * 86_400);
    for (const p of putanje) slike.push({ putanja: p, link: linkovi?.find((l) => l.path === p)?.signedUrl ?? null });
  }
  podaci.slike = slike;

  const datum = danasU();
  const tijelo = JSON.stringify(
    {
      izvoz: 'Forma',
      verzija: 1,
      napravljeno: new Date().toISOString(),
      korisnik: { id: korisnik.id, email: korisnik.email },
      napomena: greske.length ? `Nisu izvezene tablice: ${greske.join(', ')}.` : undefined,
      podaci,
    },
    null,
    2,
  );

  return new NextResponse(tijelo, {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': `attachment; filename="forma-izvoz-${datum}.json"`,
      'cache-control': 'no-store',
    },
  });
}
