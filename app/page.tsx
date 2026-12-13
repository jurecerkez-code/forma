import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Activity, CircleAlert, Footprints, HeartPulse, Moon, Watch } from 'lucide-react';
import { Nav } from '@/lib/Nav';
import { BOJA_ZONE, Brojka, Dijelovi, GumbVeza, Kartica, Krivulja, Podaci, Podatak, Traka, Zaglavlje } from '@/lib/ui';
import { TrakaTjedna } from './TrakaTjedna';
import { DanasPlan } from './DanasPlan';
import { Pregled } from './Pregled';
import { OsvjeziFitbit } from './OsvjeziFitbit';
import { addDays, danasU } from '@/src/domain/dates';
import { ciljeviIzReda } from '@/src/domain/ciljevi';
import { GreskaPodataka } from '@/lib/GreskaPodataka';
import { VEZA_ISTEKLA } from '@/lib/health';
import { currentUser, supabaseServer } from '@/lib/supabase/server';
import {
  KORACI_CILJ,
  SAN_CILJ_MIN,
  ciljAktivnihKcal,
  ocjenaSna,
  preporuka,
  spremnost,
  udioCilja,
  type DanOporavka,
} from '@/src/domain/spremnost';
import { formatTrajanje, nazivTreninga, udjeli, usporedi } from '@/src/domain/kardio';
import { ciljOpterecenja, preporukaOpterecenja } from '@/src/domain/opterecenje';
import { prijevod } from '@/lib/i18n/server';
import { poruke } from '@/lib/i18n/poruke';
import { lokalizacija, type Jezik } from '@/src/domain/jezik';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await prijevod()).t.danas.naslovStranice };
}
export const dynamic = 'force-dynamic';

const hhmm = (min: number) => {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
};
const velikoSlovo = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

function formati(j: Jezik) {
  const l = lokalizacija(j);
  return {
    broj: new Intl.NumberFormat(l),
    decimalno: (n: number, mjesta = 1) => new Intl.NumberFormat(l, { minimumFractionDigits: mjesta, maximumFractionDigits: mjesta }).format(n),
    vrijeme: new Intl.DateTimeFormat(l, { hour: '2-digit', minute: '2-digit' }),
    datumDan: new Intl.DateTimeFormat(l, { day: 'numeric', month: 'long', year: 'numeric' }),
    datumNaslov: new Intl.DateTimeFormat(l, { weekday: 'long', day: 'numeric', month: 'long' }),
    datumKratki: new Intl.DateTimeFormat(l, { day: 'numeric', month: 'short' }),
  };
}

/** Najmanja i najveca vrijednost zadnjih dana, za tekst ispod krivulje i za citac ekrana. */
function raspon(vrijednosti: (number | null)[], format: (n: number) => string, j: Jezik = 'hr'): string | null {
  const ima = vrijednosti.filter((v): v is number => typeof v === 'number');
  if (ima.length < 2) return null;
  return poruke(j).danas.raspon(format(Math.min(...ima)), format(Math.max(...ima)));
}

/** Krivulja zadnjih 7 dana s kratkim rasponom ispod. */
function Tjedan({
  naziv,
  vrijednosti,
  format,
  kategorija,
  j,
}: {
  naziv: string;
  vrijednosti: (number | null)[];
  format: (n: number) => string;
  kategorija: 'trening' | 'san' | 'srce';
  j: Jezik;
}) {
  const t = poruke(j).danas;
  const r = raspon(vrijednosti, format, j);
  if (!r) return null;
  return (
    <div className="mt-3">
      <Krivulja vrijednosti={vrijednosti} kategorija={kategorija} oznaka={t.zadnjih7(naziv, r)} />
      <p aria-hidden="true" className="mt-1 text-[0.8125rem] text-muted">
        {t.sedamDana} {r}
      </p>
    </div>
  );
}

type ZoneSekundi = { lako: number; umereno: number; jako: number; vrh: number };

function ZonskaTraka({ zone, className, j }: { zone: ZoneSekundi; className?: string; j: Jezik }) {
  return (
    <Dijelovi
      className={className}
      dijelovi={udjeli(zone).map((z) => ({
        kljuc: z.kljuc,
        udio: z.udio,
        klasa: BOJA_ZONE[z.kljuc],
        naslov: `${j === 'en' ? z.en : z.naziv} ${formatTrajanje(z.sekunde)}`,
      }))}
    />
  );
}

function Legenda({ zone, samoPopunjeno = false, j }: { zone: ZoneSekundi; samoPopunjeno?: boolean; j: Jezik }) {
  return (
    <Podaci className="mt-4 sm:grid-cols-4">
      {udjeli(zone)
        .filter((z) => !samoPopunjeno || z.sekunde > 0)
        .map((z) => (
          <Podatak key={z.kljuc} naziv={j === 'en' ? z.en : z.naziv} vrijednost={formatTrajanje(z.sekunde)} tocka={BOJA_ZONE[z.kljuc]} />
        ))}
    </Podaci>
  );
}

type StanjeVeze = {
  povezano?: boolean;
  zadnji_sync: string | null;
  zadnja_greska: string | null;
  osvjezi_istjece: string | null;
};

const SAT = 3_600_000;
const TRI_DANA = 3 * 86_400_000;

/** Kratko upozorenje kad podaci mogu biti zastarjeli ili veza istjece. */
function upozorenjeVeze(veza: StanjeVeze | null, j: Jezik): string | null {
  if (!veza?.povezano) return null;
  const t = poruke(j).danas;
  const sada = Date.now();

  if (veza.zadnja_greska === VEZA_ISTEKLA) return t.vezaIstekla;

  if (veza.zadnja_greska) {
    const greska = veza.zadnja_greska.replace(/[.\s]+$/, '');
    return t.povlacenjePalo(greska);
  }

  if (veza.zadnji_sync && sada - Date.parse(veza.zadnji_sync) > 36 * SAT) {
    return t.zastarjelo;
  }

  if (veza.osvjezi_istjece) {
    const doIsteka = Date.parse(veza.osvjezi_istjece) - sada;
    if (doIsteka < TRI_DANA) {
      const dana = Math.max(0, Math.ceil(doIsteka / 86_400_000));
      return dana > 0 ? t.istjeceZa(dana) : t.isteklaKratko;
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
  izvor?: string | null;
};

export default async function Danas() {
  const user = await currentUser();
  if (!user) return null;
  const { j, t: sve } = await prijevod();
  const t = sve.danas;
  const { broj, decimalno, vrijeme, datumDan, datumNaslov, datumKratki } = formati(j);
  const RAZINA = t.razina;
  const RAZINA_KRATKO = t.razinaKratko;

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
  const ciljevi = ciljeviIzReda(profil, new Date().getFullYear());
  if (!greskaProfila && !ciljevi) redirect('/dobrodosli');
  const ime = ciljevi?.profil.ime.trim().split(/\s+/)[0] ?? '';

  const danas = danasU();
  const od = addDays(danas, -34);
  const [{ data: redovi, error: greskaAktivnosti }, { data: treninzi, error: greskaTreninga }] = await Promise.all([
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

  const bmr = ciljevi?.bmr ?? 0;
  const tdee = ciljevi?.tdee ?? 0;
  const ciljKcal = ciljAktivnihKcal(bmr, tdee);
  const san = dan?.san_min ?? null;
  const duboki = dan?.san_duboki_min ?? 0;
  const rem = dan?.san_rem_min ?? 0;
  const budan = dan?.san_budan_min ?? 0;
  const lagani = san ? Math.max(0, san - duboki - rem) : 0;
  const udio = (dio: number) => (san && san > 0 ? (dio / san) * 100 : 0);

  // Zadnjih 7 dana do prikazanog dana; dan bez reda je rupa u krivulji.
  const krajTjedna = dan?.datum ?? danas;
  const datumi7 = Array.from({ length: 7 }, (_, i) => addDays(krajTjedna, i - 6));
  const red = (datum: string) => (redovi ?? []).find((r) => r.datum === datum);
  const niz = (polje: string) =>
    datumi7.map((d) => {
      const v = red(d)?.[polje as keyof NonNullable<ReturnType<typeof red>>] as number | null | undefined;
      return typeof v === 'number' && v > 0 ? v : null;
    });
  const spremnost7 = datumi7.map((d) => {
    const s = spremnost(dani, d);
    return red(d) && s.dijelovi.length ? s.ocjena : null;
  });
  const koraci7 = niz('koraci');
  const kcal7 = niz('aktivne_kcal');
  const san7 = niz('san_min');
  const hrv7 = niz('hrv_ms');
  const puls7 = niz('puls_odmor');

  const imaSpremnost = ocjena.dijelovi.length > 0;
  const ocjenaSnaDanas = dan ? ocjenaSna(dan) : null;
  const azmPrije = (redovi ?? [])
    .filter((r) => (r.datum as string) < krajTjedna && typeof r.azm_min === 'number')
    .map((r) => r.azm_min as number);
  const cilj = ciljOpterecenja(imaSpremnost ? ocjena.razina : 'umjereno', azmPrije);
  const uCiljuKoraci = udioCilja(dan?.koraci, KORACI_CILJ);
  const uCiljuKcal = udioCilja(dan?.aktivne_kcal, ciljKcal);

  const zoneDanas: ZoneSekundi = {
    lako: 0,
    umereno: (sirovi?.zona_sagor_min ?? 0) * 60,
    jako: (sirovi?.zona_kardio_min ?? 0) * 60,
    vrh: (sirovi?.zona_vrh_min ?? 0) * 60,
  };
  const azmDanas = sirovi?.azm_min ?? 0;
  const razinaDana = imaSpremnost ? ocjena.razina : 'umjereno';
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
  const upozorenje = upozorenjeVeze(veza, j);

  return (
    <main className="stranica">
      <Nav />

      <Zaglavlje
        naslov={ime ? t.bok(ime) : t.naslov}
        opis={velikoSlovo(datumNaslov.format(new Date(`${danas}T12:00:00`)))}
      />
      {povezano ? <OsvjeziFitbit /> : null}

      <GreskaPodataka greske={[greskaProfila, greskaAktivnosti, greskaTreninga]} />

      {povezano && dani.length ? (
        <Pregled
          stavke={[
            {
              naziv: t.spremnost,
              kategorija: 'srce',
              udio: imaSpremnost ? ocjena.ocjena / 100 : 0,
              broj: imaSpremnost ? `${ocjena.ocjena}` : null,
              ispod: imaSpremnost ? RAZINA_KRATKO[ocjena.razina] : t.nemaPodataka,
              oznaka: imaSpremnost ? t.oznakaSpremnost(ocjena.ocjena, RAZINA[ocjena.razina]) : t.oznakaSpremnostNema,
            },
            {
              naziv: t.san,
              kategorija: 'san',
              udio: (ocjenaSnaDanas ?? 0) / 100,
              broj: ocjenaSnaDanas !== null ? `${ocjenaSnaDanas}` : null,
              ispod: san ? hhmm(san) : t.nemaPodataka,
              oznaka: ocjenaSnaDanas !== null ? t.oznakaSan(ocjenaSnaDanas, hhmm(san ?? 0)) : t.oznakaSanNema,
            },
            {
              naziv: t.opterecenje,
              kategorija: 'trening',
              udio: cilj.do > 0 ? azmDanas / cilj.do : 0,
              broj: `${azmDanas}`,
              ispod: razinaDana === 'odmori' ? t.najvise(cilj.do) : t.ciljRaspon(cilj.od, cilj.do),
              oznaka: t.oznakaOpterecenje(azmDanas, cilj.od, cilj.do),
            },
          ]}
          recenica={preporukaOpterecenja(razinaDana, azmDanas, cilj, j)}
        />
      ) : null}

      {ciljevi ? (
        <DanasPlan
          ciljevi={{ trening: ciljevi.trening, odmor: ciljevi.odmor }}
          danas={danas}
          spol={profil?.sex === 'female' ? 'female' : profil?.sex === 'male' ? 'male' : null}
          koraci={povezano && dan?.datum === danas ? (dan.koraci ?? null) : null}
          sanMin={povezano && dan?.datum === danas ? (dan.san_min ?? null) : null}
          ciljKoraka={KORACI_CILJ}
        />
      ) : (
        <p role="alert" className="kartica text-[0.9375rem]">
          {t.profilGreska}
        </p>
      )}

      {upozorenje ? (
        <p role="status" className="kartica flex items-start gap-3 text-[0.9375rem]">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-trening-tekst" strokeWidth={2.2} />
          <span>
            {upozorenje}.{' '}
            <a href="/profil" className="font-medium text-acc">
              {t.otvoriProfil}
            </a>
          </span>
        </p>
      ) : null}

      {!povezano ? (
        <Kartica id="fitbit-naslov" naslov={t.fitbitNaslov} kategorija="srce" ikona={Watch}>
          <p className="text-[0.9375rem] text-muted">
            {t.fitbitPozivnica}
          </p>
          <GumbVeza href="/api/zdravlje/povezi" varijanta="sporedni" className="mt-4">
            {t.poveziFitbit}
          </GumbVeza>
        </Kartica>
      ) : !dani.length ? (
        <Kartica id="fitbit-naslov" naslov={t.fitbitPrazanNaslov} kategorija="srce" ikona={Watch}>
          <p className="text-[0.9375rem] text-muted">
            {t.fitbitPrazan}
          </p>
          <GumbVeza href="/profil" varijanta="sporedni" className="mt-4">
            {t.otvoriProfil}
          </GumbVeza>
        </Kartica>
      ) : (
        <>
          {dan && dan.datum !== danas ? (
            <p className="kartica text-[0.9375rem] text-muted">
              {t.nijeDanasnji(datumDan.format(new Date(`${dan.datum}T12:00:00`)))}
            </p>
          ) : null}

          <Kartica id="spremnost-naslov" naslov={t.spremnost} kategorija="srce" ikona={HeartPulse} desno={RAZINA[ocjena.razina]}>
            {imaSpremnost ? (
              <Brojka vrijednost={ocjena.ocjena} jedinica={t.od100} />
            ) : (
              <Brojka vrijednost={t.nema} jedinica={t.podatakaZaDan} />
            )}
            <Tjedan j={j} naziv={t.spremnost} vrijednosti={spremnost7} format={(n) => `${n}`} kategorija="srce" />
            <p className="mt-3 text-[0.9375rem]">{preporuka(ocjena, j)}</p>
            <Podaci className="mt-4 border-t border-line pt-3">
              <Podatak
                naziv="HRV"
                vrijednost={ocjena.hrv !== null ? `${Math.round(ocjena.hrv)} ms` : t.nema}
                napomena={ocjena.hrvOsnova ? t.osnova(Math.round(ocjena.hrvOsnova)) : undefined}
                ispod={<Krivulja vrijednosti={hrv7} kategorija="srce" visina={28} oznaka={t.zadnjih7('HRV', raspon(hrv7, (n) => `${Math.round(n)} ms`, j) ?? t.premaloPodataka)} />}
              />
              <Podatak
                naziv={t.pulsUMiru}
                vrijednost={ocjena.puls !== null ? `${ocjena.puls}` : t.nema}
                napomena={ocjena.pulsOsnova ? t.osnova(Math.round(ocjena.pulsOsnova)) : undefined}
                ispod={<Krivulja vrijednosti={puls7} kategorija="srce" visina={28} oznaka={t.zadnjih7(t.pulsUMiru, raspon(puls7, (n) => `${n}`, j) ?? t.premaloPodataka)} />}
              />
            </Podaci>
          </Kartica>

          <Kartica id="kardio-naslov" naslov={t.kardioDanas} kategorija="srce" ikona={Activity}>
            <Brojka
              vrijednost={azmDanas}
              jedinica={razinaDana === 'odmori' ? t.azmNajvise(cilj.do) : t.azmCilj(cilj.od, cilj.do)}
            />
            <ZonskaTraka j={j} zone={zoneDanas} className="mt-3" />
            <Legenda j={j} zone={zoneDanas} samoPopunjeno />

            {azmTjedan.length ? (
              <div className="mt-5 border-t border-line pt-4">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-[0.9375rem] font-semibold">{t.zadnjihSedam}</h3>
                  <p className="text-[0.8125rem] text-muted">{t.minUZonama}</p>
                </div>
                <TrakaTjedna dani={azmTjedan} />
              </div>
            ) : null}
          </Kartica>

          {zadnji ? (
            <Kartica
              id="zadnji-naslov"
              naslov={t.zadnjiTrening}
              kategorija="trening"
              ikona={Activity}
              href="/kardio"
              hrefOznaka={t.sviTreninzi}
            >
              <p className="text-[1.3125rem] font-semibold">{nazivTreninga(zadnji, j, t.trening)}</p>
              <p className="mt-0.5 text-[0.9375rem] text-muted">
                {t.kadaITrajanje(datumKratki.format(new Date(zadnji.pocetak)), vrijeme.format(new Date(zadnji.pocetak)), formatTrajanje(zadnji.trajanje_s ?? 0))}
              </p>

              <div className="mt-4">
                <ZonskaTraka j={j} zone={zoneZadnjeg} />
                <Legenda j={j} zone={zoneZadnjeg} />
              </div>

              <Podaci className="mt-4 border-t border-line pt-3 sm:grid-cols-4">
                <Podatak naziv={t.pulsProsjecno} vrijednost={zadnji.puls_prosj ? `${zadnji.puls_prosj}` : t.nema} />
                <Podatak naziv={t.kalorije} vrijednost={zadnji.kcal ? broj.format(zadnji.kcal) : t.nema} />
                <Podatak naziv={t.udaljenost} vrijednost={zadnji.dist_m ? `${decimalno(zadnji.dist_m / 1000, 2)} km` : t.nema} />
                <Podatak naziv={t.koraci} vrijednost={zadnji.koraci ? broj.format(zadnji.koraci) : t.nema} />
              </Podaci>

              {(() => {
                const trajanje = usporedi((zadnji.trajanje_s ?? 0) / 60, prosjek((t) => (t.trajanje_s ?? null) && t.trajanje_s! / 60));
                const kcal = usporedi(zadnji.kcal ?? 0, prosjek((t) => t.kcal));
                if (!trajanje && !kcal) return null;
                const recenica = (u: ReturnType<typeof usporedi>, rijec: string) =>
                  u && u.smjer !== 'isto' ? `${rijec} ${u.smjer === 'gore' ? t.vise : t.manje} ${Math.abs(u.deltaPct)}%` : null;
                const dijelovi = [recenica(trajanje, t.trajanje), recenica(kcal, t.kalorija)].filter(Boolean);
                if (!dijelovi.length) return null;
                return (
                  <p className="mt-3 text-[0.9375rem] text-muted">
                    {t.premaProsjeku(nazivTreninga(zadnji, j, t.trening), dijelovi.join(', '))}
                  </p>
                );
              })()}
            </Kartica>
          ) : null}

          <Kartica
            id="san-naslov"
            naslov={t.san}
            kategorija="san"
            ikona={Moon}
            desno={ocjenaSnaDanas !== null ? t.ocjena(ocjenaSnaDanas) : undefined}
          >
            {san ? (
              <>
                <Brojka vrijednost={hhmm(san)} jedinica={t.odCiljaSna(SAN_CILJ_MIN / 60)} />
                <Tjedan j={j} naziv={t.san} vrijednosti={san7} format={hhmm} kategorija="san" />

                <Dijelovi
                  className="mt-4"
                  dijelovi={[
                    { kljuc: 'duboki', udio: udio(duboki) / 100, klasa: 'bg-san-tekst', naslov: `${t.duboki} ${hhmm(duboki)}` },
                    { kljuc: 'rem', udio: udio(rem) / 100, klasa: 'bg-san', naslov: `REM ${hhmm(rem)}` },
                    { kljuc: 'lagani', udio: udio(lagani) / 100, klasa: 'bg-san/40', naslov: `${t.lagani} ${hhmm(lagani)}` },
                  ]}
                />

                <Podaci className="mt-4 sm:grid-cols-4">
                  <Podatak naziv={t.duboki} vrijednost={hhmm(duboki)} tocka="bg-san-tekst" />
                  <Podatak naziv="REM" vrijednost={hhmm(rem)} tocka="bg-san" />
                  <Podatak naziv={t.lagani} vrijednost={hhmm(lagani)} tocka="bg-san/40" />
                  <Podatak naziv={t.budan} vrijednost={hhmm(budan)} tocka="bg-fill" />
                </Podaci>

                {ocjena.efikasnostSna !== null || sirovi?.spo2_pct || sirovi?.disanje_bpm ? (
                  <p className="mt-4 border-t border-line pt-3 text-[0.9375rem] text-muted">
                    {ocjena.efikasnostSna !== null ? t.efikasnost(Math.round(ocjena.efikasnostSna * 100)) : ''}
                    {ocjena.efikasnostSna !== null && (sirovi?.spo2_pct || sirovi?.disanje_bpm) ? ', ' : ''}
                    {sirovi?.spo2_pct ? t.kisik(ocjena.efikasnostSna === null, decimalno(Number(sirovi.spo2_pct))) : ''}
                    {sirovi?.spo2_pct && sirovi?.disanje_bpm ? ', ' : ''}
                    {sirovi?.disanje_bpm ? t.disanje(decimalno(Number(sirovi.disanje_bpm))) : ''}
                  </p>
                ) : null}
              </>
            ) : (
              <p className="text-[0.9375rem] text-muted">{t.nemaSna}</p>
            )}
          </Kartica>

          <Kartica id="kretanje-naslov" naslov={t.kretanje} kategorija="trening" ikona={Footprints}>
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <Brojka
                  vrijednost={sirovi?.koraci ? broj.format(sirovi.koraci) : '0'}
                  jedinica={t.korakaCilj(broj.format(KORACI_CILJ))}
                />
                <Traka className="mt-3" udio={uCiljuKoraci} oznaka={t.koraciPremaCilju} kategorija="trening" />
                {sirovi?.dist_m ? <p className="mt-2 text-[0.9375rem] text-muted">{t.predeno(decimalno(sirovi.dist_m / 1000))}</p> : null}
                <Tjedan j={j} naziv={t.koraci} vrijednosti={koraci7} format={(n) => broj.format(n)} kategorija="trening" />
              </div>

              <div className="border-t border-line pt-4 sm:border-t-0 sm:pt-0">
                <Brojka
                  vrijednost={sirovi?.aktivne_kcal ? broj.format(sirovi.aktivne_kcal) : '0'}
                  jedinica={t.aktivnihKcal(broj.format(ciljKcal))}
                />
                <Traka className="mt-3" udio={uCiljuKcal} oznaka={t.kcalPremaCilju} kategorija="srce" />
                <Tjedan j={j} naziv={t.aktivneKalorije} vrijednosti={kcal7} format={(n) => `${broj.format(n)} kcal`} kategorija="srce" />
                <p className="mt-3 text-[0.9375rem] text-muted">
                  {t.metabolizam(broj.format(bmr), broj.format(tdee))}
                  {sirovi?.ukupno_kcal ? t.ukupnoDanas(broj.format(sirovi.ukupno_kcal)) : ''}
                </p>
              </div>
            </div>
          </Kartica>

          <footer className="mt-6 px-1 text-[0.8125rem] text-muted">
            {t.podnozje}
          </footer>
        </>
      )}
    </main>
  );
}
