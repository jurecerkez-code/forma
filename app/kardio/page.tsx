import type { Metadata } from 'next';
import { Nav } from '@/lib/Nav';
import { GreskaPodataka } from '@/lib/GreskaPodataka';
import { currentUser, supabaseServer } from '@/lib/supabase/server';
import { addDays, danasU } from '@/src/domain/dates';
import { aktivneZoneMinute, formatTrajanje, udjeli, ukupnoSekundi } from '@/src/domain/kardio';

export const metadata: Metadata = { title: 'Kardio · Forma' };
export const dynamic = 'force-dynamic';

const broj = new Intl.NumberFormat('hr-HR');
const vrijeme = new Intl.DateTimeFormat('hr-HR', { hour: '2-digit', minute: '2-digit' });
const danFormat = new Intl.DateTimeFormat('hr-HR', { weekday: 'long', day: 'numeric', month: 'long' });

const BOJA_ZONE: Record<string, string> = {
  lako: 'bg-line',
  umereno: 'bg-ink/20',
  jako: 'bg-ink/50',
  vrh: 'bg-acc',
};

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
    <section key={datum}>
      <h2 className="border-t border-line pt-4 text-sm font-medium">{danFormat.format(new Date(`${datum}T12:00:00`))}</h2>
      <ul className="mt-3 flex flex-col divide-y divide-line/70">
        {lista.map((t) => {
          const z = zona(t);
          const ukupno = ukupnoSekundi(z);
          return (
            <li key={t.id} className="py-4">
              <div className="flex items-baseline justify-between gap-4">
                <p className="text-base font-medium">{t.naziv ?? t.tip ?? 'Trening'}</p>
                <span className="text-sm text-muted">
                  {vrijeme.format(new Date(t.pocetak))}, {formatTrajanje(t.trajanje_s ?? 0)}
                </span>
              </div>

              {t.izvor === 'forma' ? null : (
                <div className="mt-2 flex h-2 w-full overflow-hidden rounded-sm bg-line/50">
                  {udjeli(z)
                    .filter((zona2) => zona2.udio > 0)
                    .map((zona2) => (
                      <div key={zona2.kljuc} className={BOJA_ZONE[zona2.kljuc]} style={{ width: `${zona2.udio * 100}%` }} />
                    ))}
                </div>
              )}

              <p className="mt-2 text-sm text-muted">
                {t.izvor === 'forma'
                  ? 'iz Forme, stroj je zapisao minute po vježbi'
                  : t.puls_prosj
                    ? `${t.puls_prosj} otkucaja u minuti`
                    : 'bez pulsa'}
                {t.kcal ? `, ${broj.format(t.kcal)} kcal` : ''}
                {t.dist_m ? `, ${new Intl.NumberFormat('hr-HR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(t.dist_m / 1000)} km` : ''}
                {ukupno > 0 ? `, ${aktivneZoneMinute(z)} aktivnih zona minuta` : ''}
              </p>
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

      <header className="mt-10">
        <h1 className="naslov">Kardio</h1>
        <p className="mt-2 text-sm text-muted">
          Treninzi i zone koje je Fitbit Air zabilježio. Ništa se ne upisuje ručno.
        </p>
      </header>

      {!treninzi.length ? (
        <section className="mt-10 border-t border-line pt-7">
          <p className="text-lg">Još nema zabilježenih treninga.</p>
          <p className="mt-2 max-w-prose text-sm text-muted">
            Kad Fitbit zabilježi trening, pojavi se ovdje sam, sa zonama i trajanjem. Povuci podatke na Profilu ako je
            trening stariji od zadnjeg povlačenja.
          </p>
          <a href="/profil" className="mt-5 inline-block text-sm underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc">
            Povuci podatke
          </a>
        </section>
      ) : (
        <>
          <dl className="mt-8 grid grid-cols-3 gap-px border-t border-line pt-5">
            <div className="py-2">
              <dt className="text-sm text-muted">Zadnjih sedam dana</dt>
              <dd className="mt-0.5 text-2xl font-medium">{minuteTjedan} min</dd>
            </div>
            <div className="py-2">
              <dt className="text-sm text-muted">Aktivne zone minute</dt>
              <dd className="mt-0.5 text-2xl font-medium">{azmTjedan}</dd>
            </div>
            <div className="py-2">
              <dt className="text-sm text-muted">Kalorije iz treninga</dt>
              <dd className="mt-0.5 text-2xl font-medium">{broj.format(kcalTjedan)}</dd>
            </div>
          </dl>

          <div className="mt-10 flex flex-col gap-8">{novi.map(danBlok)}</div>

          {stariji.length ? (
            <details className="mt-8 border-t border-line pt-2">
              <summary className="cursor-pointer py-2 text-sm text-muted">
                Prikaži starije treninge ({stariji.length})
              </summary>
              <div className="mt-4 flex flex-col gap-8">{stariji.map(danBlok)}</div>
            </details>
          ) : null}

          <footer className="mt-12 border-t border-line pt-4 text-xs text-muted">
            Zone su Fitbitove: ispod zone, sagorijevanje, kardio i vrh. Aktivna zona minuta nosi dvostruko u kardiju i
            vrhu.
          </footer>
        </>
      )}
    </main>
  );
}
