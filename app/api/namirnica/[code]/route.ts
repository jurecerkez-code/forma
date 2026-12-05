import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

export async function GET(_: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const cist = code.replace(/\D/g, '');
  if (cist.length < 6) {
    return NextResponse.json({ greska: 'Barkod nije valjan.' }, { status: 400 });
  }

  const odgovor = await fetch(
    `https://world.openfoodfacts.org/api/v2/product/${cist}.json?fields=product_name,brands,nutriments,serving_size`,
    { headers: { 'User-Agent': 'Forma/1.0 (+https://github.com/jurecerkez-code/forma)' }, cache: 'no-store' },
  );

  if (!odgovor.ok) {
    return NextResponse.json({ greska: 'Baza ne odgovara.' }, { status: 502 });
  }

  const podaci = await odgovor.json();
  if (podaci.status !== 1 || !podaci.product) {
    return NextResponse.json({ greska: 'Proizvod nije u bazi.' }, { status: 404 });
  }

  const p = podaci.product;
  const n = p.nutriments ?? {};
  const broj = (v: unknown) => {
    const x = Number(v);
    return Number.isFinite(x) ? x : 0;
  };

  const kcal = broj(n['energy-kcal_100g']) || Math.round(broj(n.energy_100g) / 4.184);
  if (!kcal) {
    return NextResponse.json({ greska: 'Proizvod nema hranjive vrijednosti.' }, { status: 422 });
  }

  const ime = [p.brands, p.product_name].filter(Boolean).join(' ').trim() || `Proizvod ${cist}`;

  return NextResponse.json({
    ime: ime.slice(0, 90),
    kcal: Math.round(kcal),
    p: Math.round(broj(n.proteins_100g) * 10) / 10,
    u: Math.round(broj(n.carbohydrates_100g) * 10) / 10,
    m: Math.round(broj(n.fat_100g) * 10) / 10,
  });
}
