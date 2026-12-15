import type { Metadata } from 'next';
import { currentUser, supabaseServer } from '@/lib/supabase/server';
import { TIP_FORMA_VJEZBA } from '@/lib/api/podaci';
import { ciljeviIzReda } from '@/src/domain/ciljevi';
import { addDays, danasU, weekStart } from '@/src/domain/dates';
import { prijevod } from '@/lib/i18n/server';
import { IzvjestajEkran, type AktivnostRed, type DnevnikRed, type UredajTrening } from './IzvjestajEkran';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await prijevod()).t.izvjestaj.naslovStranice };
}
export const dynamic = 'force-dynamic';

const broj = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

export default async function Izvjestaj({ searchParams }: { searchParams: Promise<{ mjesec?: string }> }) {
  const user = await currentUser();
  if (!user) return null;

  const supabase = await supabaseServer();
  const { data: profil, error: greskaProfila } = await supabase
    .from('profiles')
    .select('name, sex, birth_year, height_cm, weight_kg, activity, regime, training_days')
    .eq('id', user.id)
    .maybeSingle();

  const danas = danasU();
  // Veza s Danas na kraju mjeseca: ?mjesec=ovaj ili ?mjesec=prosli.
  const { mjesec: trazeni } = await searchParams;
  const od = addDays(danas, -400);

  const [
    { data: aktivnost, error: g1 },
    { data: treninzi, error: g2 },
    { data: obroci, error: g3 },
    { data: sesije, error: g4 },
    { data: checkini, error: g5 },
  ] =
    await Promise.all([
      supabase
        .from('aktivnost')
        .select('datum, koraci, san_min, san_budan_min, azm_min, tezina_kg')
        .eq('user_id', user.id)
        .gte('datum', od)
        .order('datum'),
      supabase
        .from('uredaji_treninzi')
        .select('datum, tip, trajanje_s, dist_m, kcal, zona_lako_s, zona_umereno_s, zona_jako_s, zona_vrh_s')
        .eq('user_id', user.id)
        .gte('datum', od)
        .order('datum'),
      supabase.from('meals').select('datum:date, kcal, protein_g, carbs_g, fat_g').eq('user_id', user.id).gte('date', od),
      supabase.from('sessions').select('datum:date, volumen_kg:volume_kg, serija:sets').eq('user_id', user.id).gte('date', od),
      supabase.from('checkins').select('datum:date, tezina:weight_kg').eq('user_id', user.id).gte('date', od),
    ]);

  // Dnevni zbroj iz baze. Lokalni zapis u pregledniku je svježiji i pregazi
  // ove brojeve kad postoji, pa izvještaj radi i na novom uređaju.
  const dnevnik = new Map<string, DnevnikRed>();
  const uzmi = (datum: string): DnevnikRed => {
    let red = dnevnik.get(datum);
    if (!red) {
      red = {
        datum,
        kcal: null,
        protein_g: null,
        ugljik_g: null,
        masti_g: null,
        volumen_kg: null,
        serija: null,
        tezina_kg: null,
      };
      dnevnik.set(datum, red);
    }
    return red;
  };

  const hranaDan = new Map<string, { kcal: number; p: number; u: number; m: number }>();
  for (const o of obroci ?? []) {
    const datum = o.datum as string;
    const z = hranaDan.get(datum) ?? { kcal: 0, p: 0, u: 0, m: 0 };
    z.kcal += broj(o.kcal) ?? 0;
    z.p += broj(o.protein_g) ?? 0;
    z.u += broj(o.carbs_g) ?? 0;
    z.m += broj(o.fat_g) ?? 0;
    hranaDan.set(datum, z);
  }
  for (const [datum, z] of hranaDan) {
    const red = uzmi(datum);
    red.kcal = Math.round(z.kcal);
    red.protein_g = Math.round(z.p);
    red.ugljik_g = Math.round(z.u);
    red.masti_g = Math.round(z.m);
  }

  for (const s of sesije ?? []) {
    const red = uzmi(s.datum as string);
    red.volumen_kg = (red.volumen_kg ?? 0) + (broj(s.volumen_kg) ?? 0);
    red.serija = (red.serija ?? 0) + (broj(s.serija) ?? 0);
  }

  for (const c of checkini ?? []) {
    const kg = broj(c.tezina);
    if (kg === null) continue;
    uzmi(c.datum as string).tezina_kg = kg;
  }

  // Isti put kao na Danas: ciljevi iz motora, nikad upisani brojevi.
  const c = ciljeviIzReda(profil, new Date().getFullYear());
  const ciljevi = c
    ? {
        kcalTrening: c.trening.kcal,
        kcalOdmor: c.odmor.kcal,
        proteinTrening: c.trening.proteinG,
        proteinOdmor: c.odmor.proteinG,
        danaTreninga: c.profil.danaTjedno,
      }
    : null;
  const greske = [greskaProfila, g1, g2, g3, g4, g5].filter(Boolean).map((g) => g!.message);
  for (const g of greske) console.error('forma: izvjestaj upit nije prosao', g);

  return (
    <IzvjestajEkran
      ime={(profil?.name as string | null) ?? null}
      nepotpuno={greske.length > 0}
      ciljevi={ciljevi}
      dnevnik={[...dnevnik.values()].sort((a, b) => a.datum.localeCompare(b.datum))}
      aktivnost={(aktivnost ?? []) as AktivnostRed[]}
      // Forma svoje vježbe upisuje na istu vremensku crtu kao Fitbit; one su trening, ne kardio.
      treninzi={((treninzi ?? []) as UredajTrening[]).filter((t) => t.tip !== TIP_FORMA_VJEZBA)}
      rezim={c?.profil.rezim ?? 'maintain'}
      pocetno={trazeni === 'prosli' || trazeni === 'ovaj' ? trazeni : null}
      tjedan={weekStart(danas)}
      mjesec={danas.slice(0, 7)}
    />
  );
}
