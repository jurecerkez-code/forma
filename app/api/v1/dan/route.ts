import { greska, sTokenom } from '@/lib/api/podaci';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DATUM = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(zahtjev: Request) {
  const datum = new URL(zahtjev.url).searchParams.get('datum') ?? new Date().toISOString().slice(0, 10);
  if (!DATUM.test(datum)) return greska('Datum mora biti YYYY-MM-DD.', 400);

  return sTokenom(zahtjev, 30, (p) => {
    const obroci = p.obroci.filter((o) => o.datum === datum);
    const treninzi = p.treninzi.filter((t) => t.datum === datum);
    const checkin = p.checkins.find((c) => c.datum === datum) ?? null;

    const zbroj = obroci.reduce(
      (s, o) => ({
        kcal: s.kcal + o.kcal,
        protein_g: s.protein_g + o.protein_g,
        ugljik_g: s.ugljik_g + o.ugljik_g,
        masti_g: s.masti_g + o.masti_g,
      }),
      { kcal: 0, protein_g: 0, ugljik_g: 0, masti_g: 0 },
    );

    return {
      datum,
      obroci,
      zbroj: {
        kcal: Math.round(zbroj.kcal),
        protein_g: Math.round(zbroj.protein_g),
        ugljik_g: Math.round(zbroj.ugljik_g),
        masti_g: Math.round(zbroj.masti_g),
      },
      treninzi,
      checkin,
    };
  });
}
