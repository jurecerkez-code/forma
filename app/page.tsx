import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Nav } from '@/lib/Nav';
import { TrakaTjedna } from './TrakaTjedna';
import { DanasPlan } from './DanasPlan';
import { addDays, danasU } from '@/src/domain/dates';
import { imaPodatkeZaCiljeve, profilIzReda } from '@/src/domain/profile';
import { targetsForDay } from '@/src/domain/regimes';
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
import { formatTrajanje, udjeli, ukupnoSekundi, usporedi } from '@/src/domain/kardio';

export const metadata: Metadata = { title: 'Danas · Forma' };
export const dynamic = 'force-dynamic';

const broj = new Intl.NumberFormat('hr-HR');
const decimalno = (n: number, mjesta = 1) =>
  new Intl.NumberFormat('hr-HR', { minimumFractionDigits: mjesta, maximumFractionDigits: mjesta }).format(n);

const hhmm = (min: number) => {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
};

const vrijeme = new Intl.DateTimeFormat('hr-HR', { hour: '2-digit', minute: '2-digit' });
const datumDan = new Intl.DateTimeFormat('hr-HR', { day: 'numeric', month: 'long', year: 'numeric' });
const datumKratki = new Intl.DateTimeFormat('hr-HR', { day: 'numeric', month: 'short' });

const BOJA_ZONE: Record<string, string> = {
  lako: 'bg-line',
  umereno: 'bg-ink/20',
  jako: 'bg-ink/50',
  vrh: 'bg-acc',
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
      <dd className="whitespace-nowrap text-right">
        <span className="text-lg font-medium">{value}</span>
        {note ? <span className="ml-2 text-sm text-muted">{note}</span> : null}
      </dd>
    </div>
  );
}

type ZoneSekundi = { lako: number; umereno: number; jako: number; vrh: number };

function ZonskaTraka({ zone, visina = 'h-3' }: { zone: ZoneSekundi; visina?: string }) {
  const ukupno = ukupnoSekundi(zone);
  if (ukupno <= 0) return <div className={`${visina} w-full rounded-sm bg-line/50`} />;
  return (
    <div className={`flex ${visina} w-full overflow-hidden rounded-sm bg-line/50`}>
      {udjeli(zone)
        .filter((z) => z.udio > 0)
        .map((z) => (
          <div
            key={z.kljuc}
            className={BOJA_ZONE[z.kljuc]}
            style={{ width: `${z.udio * 100}%` }}
            title={`${z.naziv} ${formatTrajanje(z.sekunde)}`}
          />
        ))}
    </div>
  );
}

function Legenda({ zone, samoPopunjeno = false }: { zone: ZoneSekundi; samoPopunjeno?: boolean }) {
  return (
    <dl className="mt-4 grid grid-cols-2 gap-x-8 sm:grid-cols-4">
      {udjeli(zone)
        .filter((z) => !samoPopunjeno || z.sekunde > 0)
        .map((z) => (
        <div key={z.kljuc} className="flex items-baseline justify-between gap-2 border-b border-line/60 py-2">
          <dt className="flex items-center gap-2 text-sm text-muted">
            <span className={`inline-block h-2 w-2 rounded-sm ${BOJA_ZONE[z.kljuc]}`} aria-hidden="true" />
            {z.naziv}
          </dt>
          <dd className="whitespace-nowrap text-sm font-medium">{formatTrajanje(z.sekunde)}</dd>
        </div>
      ))}
    </dl>
  );
}

const RAZINA: Record<string, string> = {
  spremno: 'Spremno za trening',
  umjereno: 'Umjereno spremno',
  odmori: 'Dan za odmor',
};

type StanjeVeze = {
  povezano?: boolean;
  zadnji_sync: string | null;
  zadnja_greska: string | null;
  osvjezi_istjece: string | null;
};

const SAT = 3_600_000;
const TRI_DANA = 3 * 86_400_000;

/** Kratko upozorenje kad podaci mogu biti zastarjeli ili veza istjece. */
function upozorenjeVeze(veza: StanjeVeze | null): string | null {
  if (!veza?.povezano) return null;
  const sada = Date.now();

  if (veza.zadnja_greska) {
    const greska = veza.zadnja_greska.replace(/[.\s]+$/, '');
    return `Zadnje povlačenje nije uspjelo: ${greska}`;
  }

  if (veza.zadnji_sync && sada - Date.parse(veza.zadnji_sync) > 36 * SAT) {
    return 'Podaci nisu povučeni više od 36 sati, prikaz može biti zastario';
  }

  if (veza.osvjezi_istjece) {
    const doIsteka = Date.parse(veza.osvjezi_istjece) - sada;
    if (doIsteka < TRI_DANA) {
      const dana = Math.max(0, Math.ceil(doIsteka / 86_400_000));
      return dana > 0 ? `Veza s Googleom istječe za ${dana} dana` : 'Veza s Googleom je istekla';
    }
  }

  return null;
}

type UredajTrening = {
  id: string;
  datum: string;
  pocetak: string;
  kraj: string;
  tip: string | null;
  naziv: string | null;
  trajanje_s: number | null;
  kcal: number | null;
  dist_m: number | null;
  koraci: number | null;
  puls_prosj: number | null;
  zona_lako_s: number | null;
  zona_umereno_s: number | null;
  zona_jako_s: number | null;
  zona_vrh_s: number | null;
};

export default async function Danas() {
  const user = await currentUser();
  if (!user) return null;

  const supabase = await supabaseServer();
  const [{ data: profil, error: greskaProfila }, { data: stanje }] = await Promise.all([
    supabase
      .from('profiles')
      .select('name, sex, birth_year, height_cm, weight_kg, activity, regime, training_days')
      .eq('id', user.id)
      .maybeSingle(),
    supabase.rpc('veza_stanje'),
  ]);

  // Novi racun prvo prolazi tri koraka; bez tijela i cilja motor nema sto izracunati.
  // Samo kad je profil stvarno procitan: greska baze ne smije poslati postojeceg korisnika na pocetak.
  const mojProfil = profilIzReda(profil, new Date().getFullYear());
  const profilGotov = imaPodatkeZaCiljeve(mojProfil);
  if (!greskaProfila && !profilGotov) redirect('/dobrodosli');

  const tijelo = {
    sex: mojProfil.sex,
    age: mojProfil.godina,
    heightCm: mojProfil.visinaCm,
    weightKg: mojProfil.tezinaKg,
    activity: mojProfil.aktivnost,
  };
  const ciljevi = profilGotov
    ? {
        trening: targetsForDay(tijelo, mojProfil.rezim, mojProfil.danaTjedno, 'training'),
        odmor: targetsForDay(tijelo, mojProfil.rezim, mojProfil.danaTjedno, 'rest'),
      }
    : null;

  const danas = danasU();
  const od = addDays(danas, -34);
  const [{ data: redovi }, { data: treninzi }] = await Promise.all([
    supabase
      .from('aktivnost')
      .select(
        'datum, koraci, aktivne_kcal, dist_m, ukupno_kcal, tezina_kg, san_min, san_duboki_min, san_rem_min, san_budan_min, puls_odmor, hrv_ms, azm_min, zona_sagor_min, zona_kardio_min, zona_vrh_min, spo2_pct, disanje_bpm',
      )
      .gte('datum', od)
      .order('datum'),
    supabase
      .from('uredaji_treninzi')
      .select('*')
      .gte('datum', od)
      .order('pocetak', { ascending: false }),
  ]);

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

  const dan = dani.find((d) => d.datum === danas) ?? dani[dani.length - 1];
  const sirovi = (redovi ?? []).find((r) => r.datum === dan?.datum) ?? (redovi ?? [])[(redovi ?? []).length - 1];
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

  const zoneDanas: ZoneSekundi = {
    lako: 0,
    umereno: (sirovi?.zona_sagor_min ?? 0) * 60,
    jako: (sirovi?.zona_kardio_min ?? 0) * 60,
    vrh: (sirovi?.zona_vrh_min ?? 0) * 60,
  };
  const azmDanas = sirovi?.azm_min ?? 0;
  const azmTjedan = (redovi ?? [])
    .filter((r) => (r.datum as string) > addDays(danas, -7))
    .map((r) => ({ datum: r.datum as string, azm: (r.azm_min as number | null) ?? 0 }));

  const lista = (treninzi ?? []) as UredajTrening[];
  const zadnji = lista[0];
  const istiTip = zadnji ? lista.filter((t) => t.tip === zadnji.tip && t.id !== zadnji.id) : [];
  const prosjek = (f: (t: UredajTrening) => number | null) => {
    const v = istiTip.map(f).filter((x): x is number => typeof x === 'number' && x > 0);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };
  const zoneZadnjeg: ZoneSekundi = {
    lako: zadnji?.zona_lako_s ?? 0,
    umereno: zadnji?.zona_umereno_s ?? 0,
    jako: zadnji?.zona_jako_s ?? 0,
    vrh: zadnji?.zona_vrh_s ?? 0,
  };

  const veza = (stanje ?? null) as StanjeVeze | null;
  const povezano = veza?.povezano === true;
  const upozorenje = upozorenjeVeze(veza);

  return (
    <main className="stranica">
      <Nav />

      <header className="mt-8 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <h1 className="naslov">{mojProfil.ime.trim() ? `Bok, ${mojProfil.ime.trim().split(/\s+/)[0]}` : 'Danas'}</h1>
        <p className="text-sm text-muted">{datumDan.format(new Date(`${danas}T12:00:00`))}</p>
      </header>

      {ciljevi ? (
        <DanasPlan ciljevi={ciljevi} danas={danas} />
      ) : (
        <p role="alert" className="sekcija text-sm">
          Profil se trenutno ne može učitati, pa ciljeve ne prikazujem. Osvježi stranicu za minutu.
        </p>
      )}

      {upozorenje ? (
        <p role="status" className="sekcija text-sm">
          {upozorenje}.{' '}
          <a href="/nalog" className="underline underline-offset-2">
            Otvori Nalog
          </a>
        </p>
      ) : null}

      {!povezano ? (
        <section aria-labelledby="fitbit-naslov" className="sekcija">
          <h2 id="fitbit-naslov" className="text-base font-semibold">
            Spremnost, san i koraci
          </h2>
          <p className="mt-2 max-w-prose text-sm text-muted">
            Poveži Fitbit i ovdje dobivaš ocjenu spremnosti iz sna, HRV-a i pulsa, plus kardio zone. Povlači se samo,
            jednom dnevno.
          </p>
          <a href="/api/zdravlje/povezi" className="gumb-sporedni mt-4">
            Poveži Fitbit
          </a>
        </section>
      ) : !dani.length ? (
        <section className="sekcija">
          <h2 className="text-base font-semibold">Fitbit je povezan, podaci još nisu povučeni</h2>
          <p className="mt-2 max-w-prose text-sm text-muted">
            Otvori nalog i klikni Povuci sad. Prvi izračun dolazi odmah nakon povlačenja.
          </p>
          <a href="/nalog" className="gumb-sporedni mt-4">
            Otvori Nalog
          </a>
        </section>
      ) : (
        <>
          {dan && dan.datum !== danas ? (
            <p className="sekcija text-sm text-muted">
              Fitbit još nije poslao današnji dan. Prikazujem {datumDan.format(new Date(`${dan.datum}T12:00:00`))}.
            </p>
          ) : null}

          <section className="mt-8 grid gap-8 border-t border-line pt-7 sm:grid-cols-[180px_1fr] sm:gap-10">
            <Prsten ocjena={ocjena.ocjena} />
            <div className="flex flex-col justify-center">
              <p className="text-sm text-muted">{RAZINA[ocjena.razina]}</p>
              <p className="mt-2 text-xl leading-snug">{preporuka(ocjena)}</p>
              <dl className="mt-5 grid grid-cols-1 gap-x-8 sm:grid-cols-2">
                <Redak
                  label="HRV"
                  value={ocjena.hrv !== null ? `${Math.round(ocjena.hrv)} ms` : 'nema'}
                  note={ocjena.hrvOsnova ? `osnova ${Math.round(ocjena.hrvOsnova)}` : undefined}
                />
                <Redak
                  label="Puls u miru"
                  value={ocjena.puls !== null ? `${ocjena.puls}` : 'nema'}
                  note={ocjena.pulsOsnova ? `osnova ${Math.round(ocjena.pulsOsnova)}` : undefined}
                />
              </dl>
            </div>
          </section>

          <section className="mt-10">
            <div className="flex items-baseline justify-between border-t border-line pt-5">
              <h2 className="text-sm font-medium">Kardio danas</h2>
              <span className="text-sm text-muted">{azmDanas} aktivnih zona minuta</span>
            </div>

            <ZonskaTraka zone={zoneDanas} />
            <Legenda zone={zoneDanas} samoPopunjeno />

            {azmTjedan.length ? (
              <div className="mt-5">
                <div className="flex items-baseline justify-between">
                  <p className="text-sm font-medium">Zadnjih sedam dana</p>
                  <p className="text-sm text-muted">min u aktivnim zonama</p>
                </div>
                <TrakaTjedna dani={azmTjedan} />
              </div>
            ) : null}
          </section>

          {zadnji ? (
            <section className="mt-10">
              <div className="flex items-baseline justify-between border-t border-line pt-5">
                <h2 className="text-sm font-medium">Zadnji trening</h2>
                <a href="/kardio" className="text-sm text-muted underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc">
                  Svi treninzi
                </a>
              </div>

              <p className="mt-4 text-xl font-medium">{zadnji.naziv ?? zadnji.tip ?? 'Trening'}</p>
              <p className="mt-1 text-sm text-muted">
                {datumKratki.format(new Date(zadnji.pocetak))} u {vrijeme.format(new Date(zadnji.pocetak))}, trajanje{' '}
                {formatTrajanje(zadnji.trajanje_s ?? 0)}
              </p>

              <div className="mt-4">
                <ZonskaTraka zone={zoneZadnjeg} />
                <Legenda zone={zoneZadnjeg} />
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-x-8 sm:grid-cols-4">
                <Redak label="Puls prosječno" value={zadnji.puls_prosj ? `${zadnji.puls_prosj}` : 'nema'} />
                <Redak label="Kalorije" value={zadnji.kcal ? broj.format(zadnji.kcal) : 'nema'} />
                <Redak label="Udaljenost" value={zadnji.dist_m ? `${decimalno(zadnji.dist_m / 1000, 2)} km` : 'nema'} />
                <Redak label="Koraci" value={zadnji.koraci ? broj.format(zadnji.koraci) : 'nema'} />
              </dl>

              {(() => {
                const trajanje = usporedi((zadnji.trajanje_s ?? 0) / 60, prosjek((t) => (t.trajanje_s ?? null) && t.trajanje_s! / 60));
                const kcal = usporedi(zadnji.kcal ?? 0, prosjek((t) => t.kcal));
                if (!trajanje && !kcal) return null;
                const recenica = (u: ReturnType<typeof usporedi>, rijec: string) =>
                  u && u.smjer !== 'isto' ? `${rijec} ${u.smjer === 'gore' ? 'više' : 'manje'} ${Math.abs(u.deltaPct)}%` : null;
                const dijelovi = [recenica(trajanje, 'trajanje'), recenica(kcal, 'kalorija')].filter(Boolean);
                if (!dijelovi.length) return null;
                return (
                  <p className="mt-3 text-sm text-muted">
                    Prema tvom prosjeku za {zadnji.naziv ?? zadnji.tip}: {dijelovi.join(', ')}.
                  </p>
                );
              })()}
            </section>
          ) : null}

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

                {sirovi?.spo2_pct || sirovi?.disanje_bpm ? (
                  <p className="mt-3 text-sm text-muted">
                    {sirovi?.spo2_pct ? `Kisik u krvi ${decimalno(Number(sirovi.spo2_pct))} %` : ''}
                    {sirovi?.spo2_pct && sirovi?.disanje_bpm ? ', ' : ''}
                    {sirovi?.disanje_bpm ? `disanje ${decimalno(Number(sirovi.disanje_bpm))} udisaja u minuti` : ''}
                  </p>
                ) : null}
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
                  <span className="text-4xl font-semibold tracking-tight">{sirovi?.koraci ? broj.format(sirovi.koraci) : '0'}</span>
                  <span className="text-sm text-muted">/ {broj.format(KORACI_CILJ)} koraka</span>
                </div>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-sm bg-line/50">
                  <div style={{ width: `${uCiljuKoraci * 100}%` }} className="h-full bg-acc" />
                </div>
                {sirovi?.dist_m ? <p className="mt-2 text-sm text-muted">{decimalno(sirovi.dist_m / 1000)} km pređeno</p> : null}
                <div className="mt-3 flex items-baseline justify-between">
                  <p className="text-sm text-muted">Zadnjih 14 dana</p>
                  <p className="text-xs text-muted">koraci</p>
                </div>
                <Crta vrijednosti={zadnjih14} />
                {zadnjih14.length > 1 ? (
                  <p className="text-xs text-muted">
                    Od {broj.format(Math.min(...zadnjih14))} do {broj.format(Math.max(...zadnjih14))}, prosjek{' '}
                    {broj.format(Math.round(zadnjih14.reduce((a, b) => a + b, 0) / zadnjih14.length))}
                  </p>
                ) : null}
              </div>

              <div>
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-semibold tracking-tight">{sirovi?.aktivne_kcal ? broj.format(sirovi.aktivne_kcal) : '0'}</span>
                  <span className="text-sm text-muted">/ {broj.format(ciljKcal)} aktivnih kcal</span>
                </div>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-sm bg-line/50">
                  <div style={{ width: `${uCiljuKcal * 100}%` }} className="h-full bg-acc" />
                </div>
                <p className="mt-3 text-sm text-muted">
                  Bazalni metabolizam {broj.format(bmr)} kcal, potrošnja na tvojoj aktivnosti {broj.format(tdee)} kcal.
                  {sirovi?.ukupno_kcal ? ` Ukupno danas ${broj.format(sirovi.ukupno_kcal)} kcal.` : ''}
                </p>
              </div>
            </div>
          </section>

          <footer className="mt-12 border-t border-line pt-4 text-xs text-muted">
            Sve brojke dolaze iz Fitbit Aira preko Google Healtha. Spremnost je izračun iz sna, HRV-a, pulsa u miru i
            tereta zadnjih dana, ne Fitbitova ocjena. Zone su Fitbitove zone sagorijevanja, kardio i vrh.
          </footer>
        </>
      )}
    </main>
  );
}
