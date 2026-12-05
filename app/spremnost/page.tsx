import type { Metadata } from 'next';
import { Nav } from '@/lib/Nav';
import { currentUser, supabaseServer } from '@/lib/supabase/server';
import { REGIMES, type BodyProfile } from '@/src/domain/regimes';
import { targets } from '@/src/domain/tdee';
import {
  KORACI_CILJ,
  SAN_CILJ_MIN,
  ciljAktivnihKcal,
  preporuka,
  spremnost,
  udioCilja,
  type DanOporavka,
} from '@/src/domain/spremnost';

export const metadata: Metadata = { title: 'Spremnost - Forma' };
export const dynamic = 'force-dynamic';

const broj = new Intl.NumberFormat('hr-HR');

const hhmm = (min: number) => {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
};

const datumDan = new Intl.DateTimeFormat('hr-HR', { day: 'numeric', month: 'long', year: 'numeric' });

const RAZINA: Record<string, string> = {
  spremno: 'Spremno za trening',
  umjereno: 'Umjereno spremno',
  odmori: 'Dan za odmor',
};

function Prsten({ ocjena }: { ocjena: number }) {
  const r = 74;
  const opseg = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 180 180" className="h-[180px] w-[180px] shrink-0" role="img" aria-label={`Spremnost ${ocjena} od 100`}>
      <circle cx="90" cy="90" r={r} fill="none" stroke="var(--color-line)" strokeWidth="6" />
      <circle
        cx="90"
        cy="90"
        r={r}
        fill="none"
        stroke="var(--color-acc)"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={`${(opseg * ocjena) / 100} ${opseg}`}
        transform="rotate(-90 90 90)"
      />
      <text x="90" y="86" textAnchor="middle" className="fill-ink" style={{ fontSize: 44, fontWeight: 600, letterSpacing: '-0.03em' }}>
        {ocjena}
      </text>
      <text x="90" y="110" textAnchor="middle" className="fill-muted" style={{ fontSize: 12 }}>
        od 100
      </text>
    </svg>
  );
}

function Crta({ vrijednosti, visina = 44 }: { vrijednosti: number[]; visina?: number }) {
  if (vrijednosti.length < 2) return null;
  const max = Math.max(...vrijednosti);
  const min = Math.min(...vrijednosti);
  const raspon = max - min || 1;
  const tocke = vrijednosti.map((v, i) => {
    const x = (i / (vrijednosti.length - 1)) * 300;
    const y = visina - 3 - ((v - min) / raspon) * (visina - 8);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return (
    <svg viewBox={`0 0 300 ${visina}`} preserveAspectRatio="none" className="h-11 w-full" aria-hidden="true">
      <polyline points={tocke.join(' ')} fill="none" stroke="var(--color-acc)" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

function Redak({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line/60 py-2 last:border-b-0">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-right">
        <span className="text-lg font-medium">{value}</span>
        {note ? <span className="ml-2 text-sm text-muted">{note}</span> : null}
      </dd>
    </div>
  );
}

export default async function Spremnost() {
  const user = await currentUser();
  if (!user) return null;

  const supabase = await supabaseServer();
  const { data: profil } = await supabase
    .from('profiles')
    .select('sex, birth_year, height_cm, weight_kg, activity, regime, training_days')
    .eq('id', user.id)
    .maybeSingle();

  const od = new Date(Date.now() - 34 * 86_400_000).toISOString().slice(0, 10);
  const { data: redovi } = await supabase
    .from('aktivnost')
    .select('datum, koraci, aktivne_kcal, tezina_kg, san_min, san_duboki_min, san_rem_min, san_budan_min, puls_odmor, hrv_ms')
    .gte('datum', od)
    .order('datum');

  const dani = (redovi ?? []).map((r) => ({
    datum: r.datum as string,
    koraci: r.koraci as number | null,
    aktivne_kcal: r.aktivne_kcal as number | null,
    san_min: r.san_min as number | null,
    san_duboki_min: r.san_duboki_min as number | null,
    san_rem_min: r.san_rem_min as number | null,
    san_budan_min: r.san_budan_min as number | null,
    puls_odmor: r.puls_odmor as number | null,
    hrv_ms: r.hrv_ms as number | null,
  })) as DanOporavka[];

  const danas = new Date().toISOString().slice(0, 10);
  const dan = dani.find((d) => d.datum === danas) ?? dani[dani.length - 1];
  const ocjena = spremnost(dani, dan?.datum ?? danas);

  let bmr = 0;
  let tdee = 0;
  if (profil?.sex && profil.height_cm && profil.weight_kg) {
    const body: BodyProfile = {
      sex: profil.sex as 'male' | 'female',
      age: profil.birth_year ? new Date().getUTCFullYear() - profil.birth_year : 30,
      heightCm: Number(profil.height_cm),
      weightKg: Number(profil.weight_kg),
      activity: (profil.activity ?? 'moderate') as BodyProfile['activity'],
    };
    const t = targets({ ...body, goal: profil.regime === 'gain_muscle' ? 'gain' : profil.regime === 'cut' ? 'reduce_fat' : 'maintain' });
    bmr = t.bmr;
    tdee = t.tdee;
  }

  const ciljKcal = ciljAktivnihKcal(bmr, tdee);
  const san = dan?.san_min ?? null;
  const duboki = dan?.san_duboki_min ?? 0;
  const rem = dan?.san_rem_min ?? 0;
  const budan = dan?.san_budan_min ?? 0;
  const lagani = san ? Math.max(0, san - duboki - rem) : 0;

  const udio = (dio: number) => (san && san > 0 ? (dio / san) * 100 : 0);
  const zadnjih14 = dani.slice(-14).map((d) => d.koraci ?? 0);
  const uCiljuKoraci = udioCilja(dan?.koraci, KORACI_CILJ);
  const uCiljuKcal = udioCilja(dan?.aktivne_kcal, ciljKcal);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-6 py-10 sm:px-8 sm:py-14">
      <Nav />

      <header className="mt-10 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <h1 className="text-3xl font-semibold tracking-tight">Spremnost</h1>
        <span className="text-sm text-muted">{datumDan.format(new Date(dan?.datum ?? danas))}</span>
      </header>

      {!dani.length ? (
        <section className="mt-10 border-t border-line pt-7">
          <p className="text-lg">Još nema podataka s Fitbita.</p>
          <p className="mt-2 max-w-prose text-sm text-muted">
            Spremnost se računa iz sna, HRV-a, pulsa u miru i potrošnje. Poveži Google Health na stranici naloga, pa
            povuci podatke. Prvi izračun dolazi odmah nakon povlačenja.
          </p>
          <a href="/nalog" className="mt-5 inline-block text-sm underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc">
            Otvori nalog i poveži
          </a>
        </section>
      ) : (
        <>
          <section className="mt-8 grid gap-8 border-t border-line pt-7 sm:grid-cols-[180px_1fr] sm:gap-10">
            <Prsten ocjena={ocjena.ocjena} />
            <div className="flex flex-col justify-center">
              <p className="text-sm text-muted">{RAZINA[ocjena.razina]}</p>
              <p className="mt-2 text-xl leading-snug">{preporuka(ocjena)}</p>
              <dl className="mt-5 grid grid-cols-2 gap-x-8">
                <Redak label="HRV" value={ocjena.hrv !== null ? `${Math.round(ocjena.hrv)} ms` : 'nema'} note={ocjena.hrvOsnova ? `osnova ${Math.round(ocjena.hrvOsnova)}` : undefined} />
                <Redak label="Puls u miru" value={ocjena.puls !== null ? `${ocjena.puls}` : 'nema'} note={ocjena.pulsOsnova ? `osnova ${Math.round(ocjena.pulsOsnova)}` : undefined} />
              </dl>
            </div>
          </section>

          <section className="mt-10">
            <div className="flex items-baseline justify-between border-t border-line pt-5">
              <h2 className="text-sm font-medium">San</h2>
              {ocjena.efikasnostSna !== null ? (
                <span className="text-sm text-muted">efikasnost {Math.round(ocjena.efikasnostSna * 100)}%</span>
              ) : null}
            </div>

            {san ? (
              <>
                <div className="mt-4 flex items-baseline gap-3">
                  <span className="text-4xl font-semibold tracking-tight">{hhmm(san)}</span>
                  <span className="text-sm text-muted">od cilja {SAN_CILJ_MIN / 60} h</span>
                </div>

                <div className="mt-5 flex h-3 w-full overflow-hidden rounded-sm bg-line/50">
                  <div style={{ width: `${udio(duboki)}%` }} className="bg-acc" title={`Duboki ${hhmm(duboki)}`} />
                  <div style={{ width: `${udio(rem)}%` }} className="bg-ink/55" title={`REM ${hhmm(rem)}`} />
                  <div style={{ width: `${udio(lagani)}%` }} className="bg-ink/20" title={`Lagani ${hhmm(lagani)}`} />
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-x-8 sm:grid-cols-4">
                  <Redak label="Duboki" value={hhmm(duboki)} />
                  <Redak label="REM" value={hhmm(rem)} />
                  <Redak label="Lagani" value={hhmm(lagani)} />
                  <Redak label="Budan" value={hhmm(budan)} />
                </dl>
              </>
            ) : (
              <p className="mt-3 text-sm text-muted">Fitbit nije poslao san za ovaj dan.</p>
            )}
          </section>

          <section className="mt-10">
            <h2 className="border-t border-line pt-5 text-sm font-medium">Kretanje</h2>

            <div className="mt-4 grid gap-6 sm:grid-cols-2">
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-semibold tracking-tight">{dan?.koraci ? broj.format(dan.koraci) : '0'}</span>
                  <span className="text-sm text-muted">/ {broj.format(KORACI_CILJ)} koraka</span>
                </div>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-sm bg-line/50">
                  <div style={{ width: `${uCiljuKoraci * 100}%` }} className="h-full bg-acc" />
                </div>
                <p className="mt-3 text-sm text-muted">Zadnjih 14 dana</p>
                <Crta vrijednosti={zadnjih14} />
              </div>

              <div>
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-semibold tracking-tight">{dan?.aktivne_kcal ? broj.format(dan.aktivne_kcal) : '0'}</span>
                  <span className="text-sm text-muted">/ {broj.format(ciljKcal)} aktivnih kcal</span>
                </div>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-sm bg-line/50">
                  <div style={{ width: `${uCiljuKcal * 100}%` }} className="h-full bg-acc" />
                </div>
                <p className="mt-3 text-sm text-muted">
                  Bazalni metabolizam {broj.format(bmr)} kcal, potrošnja na tvojoj aktivnosti {broj.format(tdee)} kcal.
                </p>
              </div>
            </div>
          </section>

          <footer className="mt-12 border-t border-line pt-4 text-xs text-muted">
            Sve brojke dolaze iz Fitbit Aira preko Google Healtha. Spremnost je izračun iz sna, HRV-a, pulsa u miru i
            tereta zadnjih dana, ne Fitbitova ocjena.
          </footer>
        </>
      )}
    </main>
  );
}
