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
import { formatTrajanje, udjeli, usporedi } from '@/src/domain/kardio';
import { ciljOpterecenja, preporukaOpterecenja } from '@/src/domain/opterecenje';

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
const datumNaslov = new Intl.DateTimeFormat('hr-HR', { weekday: 'long', day: 'numeric', month: 'long' });
const velikoSlovo = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const datumKratki = new Intl.DateTimeFormat('hr-HR', { day: 'numeric', month: 'short' });

/** Najmanja i najveca vrijednost zadnjih dana, za tekst ispod krivulje i za citac ekrana. */
function raspon(vrijednosti: (number | null)[], format: (n: number) => string): string | null {
  const ima = vrijednosti.filter((v): v is number => typeof v === 'number');
  if (ima.length < 2) return null;
  return `od ${format(Math.min(...ima))} do ${format(Math.max(...ima))}`;
}

/** Krivulja zadnjih 7 dana s kratkim rasponom ispod. */
function Tjedan({
  naziv,
  vrijednosti,
  format,
  kategorija,
}: {
  naziv: string;
  vrijednosti: (number | null)[];
  format: (n: number) => string;
  kategorija: 'trening' | 'san' | 'srce';
}) {
  const r = raspon(vrijednosti, format);
  if (!r) return null;
  return (
    <div className="mt-3">
      <Krivulja vrijednosti={vrijednosti} kategorija={kategorija} oznaka={`${naziv} zadnjih 7 dana: ${r}`} />
      <p aria-hidden="true" className="mt-1 text-[0.8125rem] text-muted">
        7 dana: {r}
      </p>
    </div>
  );
}

type ZoneSekundi = { lako: number; umereno: number; jako: number; vrh: number };

function ZonskaTraka({ zone, className }: { zone: ZoneSekundi; className?: string }) {
  return (
    <Dijelovi
      className={className}
      dijelovi={udjeli(zone).map((z) => ({
        kljuc: z.kljuc,
        udio: z.udio,
        klasa: BOJA_ZONE[z.kljuc],
        naslov: `${z.naziv} ${formatTrajanje(z.sekunde)}`,
      }))}
    />
  );
}

function Legenda({ zone, samoPopunjeno = false }: { zone: ZoneSekundi; samoPopunjeno?: boolean }) {
  return (
    <Podaci className="mt-4 sm:grid-cols-4">
      {udjeli(zone)
        .filter((z) => !samoPopunjeno || z.sekunde > 0)
        .map((z) => (
          <Podatak key={z.kljuc} naziv={z.naziv} vrijednost={formatTrajanje(z.sekunde)} tocka={BOJA_ZONE[z.kljuc]} />
        ))}
    </Podaci>
  );
}

const RAZINA_KRATKO: Record<string, string> = {
  spremno: 'spremno',
  umjereno: 'umjereno',
  odmori: 'odmor',
};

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

  if (veza.zadnja_greska === VEZA_ISTEKLA) return 'Veza s Googleom je istekla i podaci s Fitbita ne dolaze';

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
  const upozorenje = upozorenjeVeze(veza);

  return (
    <main className="stranica">
      <Nav />

      <Zaglavlje
        naslov={ime ? `Bok, ${ime}` : 'Danas'}
        opis={velikoSlovo(datumNaslov.format(new Date(`${danas}T12:00:00`)))}
      />
      {povezano ? <OsvjeziFitbit /> : null}

      <GreskaPodataka greske={[greskaProfila, greskaAktivnosti, greskaTreninga]} />

      {povezano && dani.length ? (
        <Pregled
          stavke={[
            {
              naziv: 'Spremnost',
              kategorija: 'srce',
              udio: imaSpremnost ? ocjena.ocjena / 100 : 0,
              broj: imaSpremnost ? `${ocjena.ocjena}` : null,
              ispod: imaSpremnost ? RAZINA_KRATKO[ocjena.razina] : 'nema podataka',
              oznaka: imaSpremnost ? `Spremnost ${ocjena.ocjena} od 100, ${RAZINA[ocjena.razina]}` : 'Spremnost: nema podataka',
            },
            {
              naziv: 'San',
              kategorija: 'san',
              udio: (ocjenaSnaDanas ?? 0) / 100,
              broj: ocjenaSnaDanas !== null ? `${ocjenaSnaDanas}` : null,
              ispod: san ? hhmm(san) : 'nema podataka',
              oznaka: ocjenaSnaDanas !== null ? `San ${ocjenaSnaDanas} od 100, ${hhmm(san ?? 0)}` : 'San: nema podataka',
            },
            {
              naziv: 'Opterećenje',
              kategorija: 'trening',
              udio: cilj.do > 0 ? azmDanas / cilj.do : 0,
              broj: `${azmDanas}`,
              ispod: razinaDana === 'odmori' ? `najviše ${cilj.do} min` : `cilj ${cilj.od} do ${cilj.do} min`,
              oznaka: `Opterećenje ${azmDanas} minuta u aktivnim zonama, cilj ${cilj.od} do ${cilj.do}`,
            },
          ]}
          recenica={preporukaOpterecenja(razinaDana, azmDanas, cilj)}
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
          Profil se trenutno ne može učitati, pa ciljeve ne prikazujem. Osvježi stranicu za minutu.
        </p>
      )}

      {upozorenje ? (
        <p role="status" className="kartica flex items-start gap-3 text-[0.9375rem]">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-trening-tekst" strokeWidth={2.2} />
          <span>
            {upozorenje}.{' '}
            <a href="/profil" className="font-medium text-acc">
              Otvori Profil
            </a>
          </span>
        </p>
      ) : null}

      {!povezano ? (
        <Kartica id="fitbit-naslov" naslov="Spremnost, san i koraci" kategorija="srce" ikona={Watch}>
          <p className="text-[0.9375rem] text-muted">
            Poveži Fitbit i ovdje dobivaš ocjenu spremnosti iz sna, HRV-a i pulsa, plus kardio zone. Povlači se samo,
            jednom dnevno.
          </p>
          <GumbVeza href="/api/zdravlje/povezi" varijanta="sporedni" className="mt-4">
            Poveži Fitbit
          </GumbVeza>
        </Kartica>
      ) : !dani.length ? (
        <Kartica id="fitbit-naslov" naslov="Fitbit je povezan, podaci još nisu povučeni" kategorija="srce" ikona={Watch}>
          <p className="text-[0.9375rem] text-muted">
            Otvori Profil i klikni Povuci sad. Prvi izračun dolazi odmah nakon povlačenja.
          </p>
          <GumbVeza href="/profil" varijanta="sporedni" className="mt-4">
            Otvori Profil
          </GumbVeza>
        </Kartica>
      ) : (
        <>
          {dan && dan.datum !== danas ? (
            <p className="kartica text-[0.9375rem] text-muted">
              Fitbit još nije poslao današnji dan. Prikazujem {datumDan.format(new Date(`${dan.datum}T12:00:00`))}.
            </p>
          ) : null}

          <Kartica id="spremnost-naslov" naslov="Spremnost" kategorija="srce" ikona={HeartPulse} desno={RAZINA[ocjena.razina]}>
            {imaSpremnost ? (
              <Brojka vrijednost={ocjena.ocjena} jedinica="od 100" />
            ) : (
              <Brojka vrijednost="nema" jedinica="podataka za ovaj dan" />
            )}
            <Tjedan naziv="Spremnost" vrijednosti={spremnost7} format={(n) => `${n}`} kategorija="srce" />
            <p className="mt-3 text-[0.9375rem]">{preporuka(ocjena)}</p>
            <Podaci className="mt-4 border-t border-line pt-3">
              <Podatak
                naziv="HRV"
                vrijednost={ocjena.hrv !== null ? `${Math.round(ocjena.hrv)} ms` : 'nema'}
                napomena={ocjena.hrvOsnova ? `osnova ${Math.round(ocjena.hrvOsnova)}` : undefined}
                ispod={<Krivulja vrijednosti={hrv7} kategorija="srce" visina={28} oznaka={`HRV zadnjih 7 dana: ${raspon(hrv7, (n) => `${Math.round(n)} ms`) ?? 'premalo podataka'}`} />}
              />
              <Podatak
                naziv="Puls u miru"
                vrijednost={ocjena.puls !== null ? `${ocjena.puls}` : 'nema'}
                napomena={ocjena.pulsOsnova ? `osnova ${Math.round(ocjena.pulsOsnova)}` : undefined}
                ispod={<Krivulja vrijednosti={puls7} kategorija="srce" visina={28} oznaka={`Puls u miru zadnjih 7 dana: ${raspon(puls7, (n) => `${n}`) ?? 'premalo podataka'}`} />}
              />
            </Podaci>
          </Kartica>

          <Kartica id="kardio-naslov" naslov="Kardio danas" kategorija="srce" ikona={Activity}>
            <Brojka
              vrijednost={azmDanas}
              jedinica={razinaDana === 'odmori' ? `aktivnih zona minuta, najviše ${cilj.do}` : `aktivnih zona minuta, cilj ${cilj.od} do ${cilj.do}`}
            />
            <ZonskaTraka zone={zoneDanas} className="mt-3" />
            <Legenda zone={zoneDanas} samoPopunjeno />

            {azmTjedan.length ? (
              <div className="mt-5 border-t border-line pt-4">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-[0.9375rem] font-semibold">Zadnjih sedam dana</h3>
                  <p className="text-[0.8125rem] text-muted">min u aktivnim zonama</p>
                </div>
                <TrakaTjedna dani={azmTjedan} />
              </div>
            ) : null}
          </Kartica>

          {zadnji ? (
            <Kartica
              id="zadnji-naslov"
              naslov="Zadnji trening"
              kategorija="trening"
              ikona={Activity}
              href="/kardio"
              hrefOznaka="Svi treninzi"
            >
              <p className="text-[1.3125rem] font-semibold">{zadnji.naziv ?? zadnji.tip ?? 'Trening'}</p>
              <p className="mt-0.5 text-[0.9375rem] text-muted">
                {datumKratki.format(new Date(zadnji.pocetak))} u {vrijeme.format(new Date(zadnji.pocetak))}, trajanje{' '}
                {formatTrajanje(zadnji.trajanje_s ?? 0)}
              </p>

              <div className="mt-4">
                <ZonskaTraka zone={zoneZadnjeg} />
                <Legenda zone={zoneZadnjeg} />
              </div>

              <Podaci className="mt-4 border-t border-line pt-3 sm:grid-cols-4">
                <Podatak naziv="Puls prosječno" vrijednost={zadnji.puls_prosj ? `${zadnji.puls_prosj}` : 'nema'} />
                <Podatak naziv="Kalorije" vrijednost={zadnji.kcal ? broj.format(zadnji.kcal) : 'nema'} />
                <Podatak naziv="Udaljenost" vrijednost={zadnji.dist_m ? `${decimalno(zadnji.dist_m / 1000, 2)} km` : 'nema'} />
                <Podatak naziv="Koraci" vrijednost={zadnji.koraci ? broj.format(zadnji.koraci) : 'nema'} />
              </Podaci>

              {(() => {
                const trajanje = usporedi((zadnji.trajanje_s ?? 0) / 60, prosjek((t) => (t.trajanje_s ?? null) && t.trajanje_s! / 60));
                const kcal = usporedi(zadnji.kcal ?? 0, prosjek((t) => t.kcal));
                if (!trajanje && !kcal) return null;
                const recenica = (u: ReturnType<typeof usporedi>, rijec: string) =>
                  u && u.smjer !== 'isto' ? `${rijec} ${u.smjer === 'gore' ? 'više' : 'manje'} ${Math.abs(u.deltaPct)}%` : null;
                const dijelovi = [recenica(trajanje, 'trajanje'), recenica(kcal, 'kalorija')].filter(Boolean);
                if (!dijelovi.length) return null;
                return (
                  <p className="mt-3 text-[0.9375rem] text-muted">
                    Prema tvom prosjeku za {zadnji.naziv ?? zadnji.tip}: {dijelovi.join(', ')}.
                  </p>
                );
              })()}
            </Kartica>
          ) : null}

          <Kartica
            id="san-naslov"
            naslov="San"
            kategorija="san"
            ikona={Moon}
            desno={ocjenaSnaDanas !== null ? `ocjena ${ocjenaSnaDanas}` : undefined}
          >
            {san ? (
              <>
                <Brojka vrijednost={hhmm(san)} jedinica={`od cilja ${SAN_CILJ_MIN / 60} h`} />
                <Tjedan naziv="San" vrijednosti={san7} format={hhmm} kategorija="san" />

                <Dijelovi
                  className="mt-4"
                  dijelovi={[
                    { kljuc: 'duboki', udio: udio(duboki) / 100, klasa: 'bg-san-tekst', naslov: `Duboki ${hhmm(duboki)}` },
                    { kljuc: 'rem', udio: udio(rem) / 100, klasa: 'bg-san', naslov: `REM ${hhmm(rem)}` },
                    { kljuc: 'lagani', udio: udio(lagani) / 100, klasa: 'bg-san/40', naslov: `Lagani ${hhmm(lagani)}` },
                  ]}
                />

                <Podaci className="mt-4 sm:grid-cols-4">
                  <Podatak naziv="Duboki" vrijednost={hhmm(duboki)} tocka="bg-san-tekst" />
                  <Podatak naziv="REM" vrijednost={hhmm(rem)} tocka="bg-san" />
                  <Podatak naziv="Lagani" vrijednost={hhmm(lagani)} tocka="bg-san/40" />
                  <Podatak naziv="Budan" vrijednost={hhmm(budan)} tocka="bg-fill" />
                </Podaci>

                {ocjena.efikasnostSna !== null || sirovi?.spo2_pct || sirovi?.disanje_bpm ? (
                  <p className="mt-4 border-t border-line pt-3 text-[0.9375rem] text-muted">
                    {ocjena.efikasnostSna !== null ? `Efikasnost ${Math.round(ocjena.efikasnostSna * 100)} %` : ''}
                    {ocjena.efikasnostSna !== null && (sirovi?.spo2_pct || sirovi?.disanje_bpm) ? ', ' : ''}
                    {sirovi?.spo2_pct ? `${ocjena.efikasnostSna !== null ? 'kisik' : 'Kisik'} u krvi ${decimalno(Number(sirovi.spo2_pct))} %` : ''}
                    {sirovi?.spo2_pct && sirovi?.disanje_bpm ? ', ' : ''}
                    {sirovi?.disanje_bpm ? `disanje ${decimalno(Number(sirovi.disanje_bpm))} udisaja u minuti` : ''}
                  </p>
                ) : null}
              </>
            ) : (
              <p className="text-[0.9375rem] text-muted">Fitbit nije poslao san za ovaj dan.</p>
            )}
          </Kartica>

          <Kartica id="kretanje-naslov" naslov="Kretanje" kategorija="trening" ikona={Footprints}>
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <Brojka
                  vrijednost={sirovi?.koraci ? broj.format(sirovi.koraci) : '0'}
                  jedinica={`/ ${broj.format(KORACI_CILJ)} koraka`}
                />
                <Traka className="mt-3" udio={uCiljuKoraci} oznaka="Koraci prema cilju" kategorija="trening" />
                {sirovi?.dist_m ? <p className="mt-2 text-[0.9375rem] text-muted">{decimalno(sirovi.dist_m / 1000)} km pređeno</p> : null}
                <Tjedan naziv="Koraci" vrijednosti={koraci7} format={(n) => broj.format(n)} kategorija="trening" />
              </div>

              <div className="border-t border-line pt-4 sm:border-t-0 sm:pt-0">
                <Brojka
                  vrijednost={sirovi?.aktivne_kcal ? broj.format(sirovi.aktivne_kcal) : '0'}
                  jedinica={`/ ${broj.format(ciljKcal)} aktivnih kcal`}
                />
                <Traka className="mt-3" udio={uCiljuKcal} oznaka="Aktivne kalorije prema cilju" kategorija="srce" />
                <Tjedan naziv="Aktivne kalorije" vrijednosti={kcal7} format={(n) => `${broj.format(n)} kcal`} kategorija="srce" />
                <p className="mt-3 text-[0.9375rem] text-muted">
                  Bazalni metabolizam {broj.format(bmr)} kcal, potrošnja na tvojoj aktivnosti {broj.format(tdee)} kcal.
                  {sirovi?.ukupno_kcal ? ` Ukupno danas ${broj.format(sirovi.ukupno_kcal)} kcal.` : ''}
                </p>
              </div>
            </div>
          </Kartica>

          <footer className="mt-6 px-1 text-[0.8125rem] text-muted">
            Sve brojke dolaze iz Fitbit Aira preko Google Healtha. Spremnost je izračun iz sna, HRV-a, pulsa u miru i
            tereta zadnjih dana, ne Fitbitova ocjena. Cilj opterećenja raste i pada sa spremnošću, oko tvog uobičajenog dana
            u aktivnim zonama. Zone su Fitbitove zone sagorijevanja, kardio i vrh.
          </footer>
        </>
      )}
    </main>
  );
}
