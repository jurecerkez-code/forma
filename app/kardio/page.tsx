import type { Metadata } from 'next';
import { Nav } from '@/lib/Nav';
import { Activity, Dumbbell, HeartPulse, RefreshCw } from 'lucide-react';
import { BOJA_ZONE, Dijelovi, GumbVeza, IkonaPolje, Kartica, Podaci, Podatak, Zaglavlje } from '@/lib/ui';
import { GreskaPodataka } from '@/lib/GreskaPodataka';
import { currentUser, supabaseServer } from '@/lib/supabase/server';
import { addDays, danasU } from '@/src/domain/dates';
import { aktivneZoneMinute, formatTrajanje, udjeli, ukupnoSekundi } from '@/src/domain/kardio';

export const metadata: Metadata = { title: 'Kardio · Forma' };
export const dynamic = 'force-dynamic';

const broj = new Intl.NumberFormat('hr-HR');
const vrijeme = new Intl.DateTimeFormat('hr-HR', { hour: '2-digit', minute: '2-digit' });
const danFormat = new Intl.DateTimeFormat('hr-HR', { weekday: 'long', day: 'numeric', month: 'long' });
const velikoSlovo = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);


type Trening = {
  id: string;
  datum: string;
  pocetak: string;
  tip: string | null;
  naziv: string | null;
  trajanje_s: number | null;
  kcal: number | null;
  dist_m: number | null;
  puls_prosj: number | null;
  zona_lako_s: number | null;
  zona_umereno_s: number | null;
  zona_jako_s: number | null;
  zona_vrh_s: number | null;
  izvor: string | null;
};

export default async function Kardio() {
  const user = await currentUser();
  if (!user) return null;

  const supabase = await supabaseServer();
  const od = addDays(danasU(), -60);
  const { data, error } = await supabase
    .from('uredaji_treninzi')
    .select('id, datum, pocetak, tip, naziv, trajanje_s, kcal, dist_m, puls_prosj, zona_lako_s, zona_umereno_s, zona_jako_s, zona_vrh_s, izvor')
    .gte('datum', od)
    .order('pocetak', { ascending: false });

  const treninzi = (data ?? []) as Trening[];
  const tjedanOd = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const tjedan = treninzi.filter((t) => t.pocetak >= tjedanOd);

  const zona = (t: Trening) => ({
    lako: t.zona_lako_s ?? 0,
    umereno: t.zona_umereno_s ?? 0,
    jako: t.zona_jako_s ?? 0,
    vrh: t.zona_vrh_s ?? 0,
  });

  const minuteTjedan = Math.round(tjedan.reduce((z, t) => z + (t.trajanje_s ?? 0), 0) / 60);
  const azmTjedan = tjedan.reduce((z, t) => z + aktivneZoneMinute(zona(t)), 0);
  const kcalTjedan = tjedan.reduce((z, t) => z + (t.kcal ?? 0), 0);

  const poDanu = new Map<string, Trening[]>();
  for (const t of treninzi) {
    const d = poDanu.get(t.datum) ?? [];
    d.push(t);
    poDanu.set(t.datum, d);
  }

  const dani = [...poDanu.entries()];
  const novi = dani.slice(0, 14);
  const stariji = dani.slice(14);

  const danBlok = ([datum, lista]: [string, Trening[]]) => (
    <section key={datum} aria-labelledby={`dan-${datum}`} className="mt-6">
      <h2 id={`dan-${datum}`} className="px-1 text-[0.8125rem] font-semibold text-muted">
        {velikoSlovo(danFormat.format(new Date(`${datum}T12:00:00`)))}
      </h2>
      <ul className="kartica popis mt-1.5 py-0">
        {lista.map((t) => {
          const z = zona(t);
          const ukupno = ukupnoSekundi(z);
          const izForme = t.izvor === 'forma';
          return (
            <li key={t.id} className="flex gap-3 py-3">
              <IkonaPolje ikona={izForme ? Dumbbell : Activity} kategorija={izForme ? 'trening' : 'srce'} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-semibold">{t.naziv ?? t.tip ?? 'Trening'}</p>
                  <span className="shrink-0 text-[0.8125rem] text-muted">
                    {vrijeme.format(new Date(t.pocetak))}, {formatTrajanje(t.trajanje_s ?? 0)}
                  </span>
                </div>

                {izForme ? null : (
                  <Dijelovi
                    className="mt-2 h-2"
                    dijelovi={udjeli(z).map((zona2) => ({ kljuc: zona2.kljuc, udio: zona2.udio, klasa: BOJA_ZONE[zona2.kljuc] }))}
                  />
                )}

                <p className="mt-1.5 text-[0.8125rem] text-muted">
                  {izForme
                    ? 'iz Forme, stroj je zapisao minute po vježbi'
                    : t.puls_prosj
                      ? `${t.puls_prosj} otkucaja u minuti`
                      : 'bez pulsa'}
                  {t.kcal ? `, ${broj.format(t.kcal)} kcal` : ''}
                  {t.dist_m ? `, ${new Intl.NumberFormat('hr-HR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(t.dist_m / 1000)} km` : ''}
                  {ukupno > 0 ? `, ${aktivneZoneMinute(z)} aktivnih zona minuta` : ''}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );

  return (
    <main className="stranica">
      <Nav />
      <GreskaPodataka greske={[error]} />

      <Zaglavlje naslov="Kardio" opis="Treninzi i zone koje je Fitbit Air zabilježio. Ništa se ne upisuje ručno." />

      {!treninzi.length ? (
        <Kartica id="kardio-prazno" naslov="Još nema zabilježenih treninga" kategorija="srce" ikona={HeartPulse}>
          <p className="text-[0.9375rem] text-muted">
            Kad Fitbit zabilježi trening, pojavi se ovdje sam, sa zonama i trajanjem. Povuci podatke na Profilu ako je
            trening stariji od zadnjeg povlačenja.
          </p>
          <GumbVeza href="/profil" varijanta="sporedni" ikona={RefreshCw} className="mt-4">
            Povuci podatke
          </GumbVeza>
        </Kartica>
      ) : (
        <>
          <Kartica id="kardio-tjedan" naslov="Zadnjih sedam dana" kategorija="srce" ikona={HeartPulse}>
            <Podaci className="grid-cols-3">
              <Podatak naziv="Trajanje" vrijednost={`${minuteTjedan} min`} />
              <Podatak naziv="Aktivne zone minute" vrijednost={azmTjedan} />
              <Podatak naziv="Kalorije iz treninga" vrijednost={broj.format(kcalTjedan)} />
            </Podaci>
          </Kartica>

          {novi.map(danBlok)}

          {stariji.length ? (
            <details className="mt-6">
              <summary className="kartica flex min-h-11 cursor-pointer list-none items-center py-2.5 text-acc [&::-webkit-details-marker]:hidden">
                Prikaži starije treninge ({stariji.length})
              </summary>
              {stariji.map(danBlok)}
            </details>
          ) : null}

          <footer className="mt-6 px-1 text-[0.8125rem] text-muted">
            Zone su Fitbitove: ispod zone, sagorijevanje, kardio i vrh. Aktivna zona minuta nosi dvostruko u kardiju i
            vrhu.
          </footer>
        </>
      )}
    </main>
  );
}
