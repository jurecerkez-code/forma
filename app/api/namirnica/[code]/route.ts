import { NextResponse } from 'next/server';
import { currentUser, supabaseServer } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { nazivIzOff, nutrijentiIzOff, prikazNaziva } from '@/src/domain/off';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Proizvod iz kesa stariji od ovoga se ponovno pita Open Food Facts.
const KES_DANA = 60;
// U BDD testovima ide na lazni server; inace na pravi Open Food Facts.
const OFF = process.env.OFF_URL ?? 'https://world.openfoodfacts.org';

export type ProizvodOdgovor = {
  barkod: string;
  ime: string;
  /** Nutrijenti na 100 g ili 100 ml. */
  n: Record<string, number>;
  izvor: 'off' | 'moj';
  kolicina?: string | null;
};

/**
 * Proizvod po barkodu. Redom: vlastiti proizvod korisnika, zajednicki kes,
 * Open Food Facts. Trazi prijavu, da ruta ne bude otvoreni proxy prema OFF-u.
 */
export async function GET(_: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const barkod = code.replace(/\D/g, '');
  if (!/^\d{6,14}$/.test(barkod)) {
    return NextResponse.json({ greska: 'Barkod nije valjan.' }, { status: 400 });
  }

  const korisnik = await currentUser();
  if (!korisnik) return NextResponse.json({ greska: 'Prijavi se.' }, { status: 401 });

  const sb = await supabaseServer();

  // Tablice dolaze s migracijom 0014; prije nje upit vrati gresku i ide se dalje.
  const moj = await sb.from('moji_proizvodi').select('naziv, nutrijenti').eq('barkod', barkod).maybeSingle();
  if (moj.data) {
    return NextResponse.json({ barkod, ime: moj.data.naziv, n: moj.data.nutrijenti, izvor: 'moj' } satisfies ProizvodOdgovor);
  }

  const kes = await sb.from('proizvodi').select('naziv, marka, kolicina, nutrijenti, azurirano').eq('barkod', barkod).maybeSingle();
  if (kes.data && Date.now() - new Date(kes.data.azurirano).getTime() < KES_DANA * 864e5) {
    return NextResponse.json({
      barkod,
      ime: prikazNaziva(kes.data.naziv, kes.data.marka),
      n: kes.data.nutrijenti,
      izvor: 'off',
      kolicina: kes.data.kolicina,
    } satisfies ProizvodOdgovor);
  }

  let podaci: { status?: number; product?: Record<string, unknown> };
  try {
    const odgovor = await fetch(
      `${OFF}/api/v2/product/${barkod}.json?fields=product_name,product_name_hr,generic_name,brands,quantity,nutriments`,
      {
        headers: { 'User-Agent': 'Forma/1.0 (+https://github.com/jurecerkez-code/forma)' },
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      },
    );
    if (odgovor.status === 404) {
      return NextResponse.json({ greska: 'Proizvod nije u bazi.', nepoznat: true }, { status: 404 });
    }
    if (!odgovor.ok) throw new Error(String(odgovor.status));
    podaci = await odgovor.json();
  } catch {
    // Stari kes je bolji od nicega kad Open Food Facts ne odgovara.
    if (kes.data) {
      return NextResponse.json({
        barkod,
        ime: prikazNaziva(kes.data.naziv, kes.data.marka),
        n: kes.data.nutrijenti,
        izvor: 'off',
        kolicina: kes.data.kolicina,
      } satisfies ProizvodOdgovor);
    }
    return NextResponse.json({ greska: 'Baza proizvoda trenutno ne odgovara. Pokušaj za minutu.' }, { status: 502 });
  }

  if (podaci.status !== 1 || !podaci.product) {
    return NextResponse.json({ greska: 'Proizvod nije u bazi.', nepoznat: true }, { status: 404 });
  }

  const p = podaci.product;
  const { naziv, marka, kolicina } = nazivIzOff(p, barkod);
  const n = nutrijentiIzOff(p.nutriments as Record<string, unknown>);
  if (!n) {
    return NextResponse.json(
      { greska: 'Proizvod je u bazi, ali bez hranjivih vrijednosti.', nepoznat: true, ime: prikazNaziva(naziv, marka) },
      { status: 422 },
    );
  }

  const admin = supabaseAdmin();
  if (admin) {
    const { error } = await admin
      .from('proizvodi')
      .upsert({ barkod, naziv, marka, kolicina, nutrijenti: n, izvor: 'off', azurirano: new Date().toISOString() });
    if (error) console.error('kes proizvoda', error.message);
  }

  return NextResponse.json({ barkod, ime: prikazNaziva(naziv, marka), n, izvor: 'off', kolicina } satisfies ProizvodOdgovor);
}
