'use client';

import { useEffect, useRef, useState } from 'react';
import { imaPodatkeZaCiljeve, pisiProfil, type Profil } from '@/lib/profil';
import { spremiProfil } from '@/lib/actions';
import { AktivnostPolje, BrojPolje, Ciljevi, Izbor, RezimPolje } from '@/lib/PoljaProfila';
import { ChevronLeft, Dumbbell, Watch } from 'lucide-react';
import { Gumb, GumbVeza, cn } from '@/lib/ui';
import { useJezik } from '@/lib/i18n/Jezik';
import { poruke } from '@/lib/i18n/poruke';

/**
 * Tri koraka za novi racun. Pita samo ono bez cega motor ne moze izracunati
 * kalorije, odmah pokazuje brojeve, a Fitbit ostavlja kao izbor na kraju.
 */
export function Dobrodosli({
  pocetno,
  pocetniKorak = 0,
  spolPoznat = false,
}: {
  pocetno: Profil;
  pocetniKorak?: number;
  spolPoznat?: boolean;
}) {
  const sve = poruke(useJezik());
  const t = sve.dobrodosli;
  const tp = sve.profilForma;
  const KORACI = t.koraci;
  const [korak, setKorak] = useState(pocetniKorak);
  // Spol se ne pretpostavlja: dok ga korisnik ne odabere, nijedna opcija nije oznacena.
  const [spolOdabran, setSpolOdabran] = useState(spolPoznat);
  const [p, setP] = useState<Profil>(pocetno);
  const [greska, setGreska] = useState<string | null>(null);
  const [radi, setRadi] = useState(false);
  const naslov = useRef<HTMLHeadingElement>(null);

  const prvi = useRef(true);
  useEffect(() => {
    // Fokus na naslov tek kad se korak promijeni, ne pri prvom otvaranju stranice.
    if (prvi.current) {
      prvi.current = false;
      return;
    }
    naslov.current?.focus();
  }, [korak]);

  function postavi<K extends keyof Profil>(kljuc: K, vrijednost: Profil[K]) {
    setP((staro) => ({ ...staro, [kljuc]: vrijednost }));
    setGreska(null);
  }

  const tijeloGotovo = spolOdabran && p.godina > 0 && p.visinaCm > 0 && p.tezinaKg > 0;

  async function spremi() {
    if (!imaPodatkeZaCiljeve(p)) return;
    setRadi(true);
    pisiProfil(p);
    const r = await spremiProfil(JSON.stringify(p)).catch(() => ({ greska: t.bezMreze }));
    setRadi(false);
    if ('greska' in r) {
      setGreska(r.greska);
      return;
    }
    setKorak(2);
  }

  return (
    <main className="stranica max-w-xl">
      <div className="flex min-h-11 items-center justify-between">
        {korak === 1 ? (
          <button type="button" onClick={() => setKorak(0)} className="veza -ml-1 font-medium">
            <ChevronLeft aria-hidden="true" className="size-6" strokeWidth={2.4} />
            {t.natrag}
          </button>
        ) : (
          <span className="text-[1.0625rem] font-semibold">Forma</span>
        )}
        <p className="text-[0.9375rem] text-muted">
          {t.korak(korak + 1, KORACI.length)}
        </p>
      </div>

      <ol aria-hidden="true" className="mt-2 grid grid-cols-3 gap-1.5">
        {KORACI.map((k, i) => (
          <li key={k} className={cn('h-1 rounded-full', i <= korak ? 'bg-acc-fill' : 'bg-fill')} />
        ))}
      </ol>

      <h1 ref={naslov} tabIndex={-1} className="naslov mt-6 outline-none">
        {korak === 0 ? t.naslov0 : korak === 1 ? t.naslov1 : t.naslov2}
      </h1>

      {korak === 0 ? (
        <form
          className="mt-2 flex flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            if (tijeloGotovo) setKorak(1);
          }}
        >
          <p className="text-[1.0625rem] text-muted">{t.opis0}</p>
          <div className="kartica mt-6 space-y-5">
            <div>
              <label htmlFor="dob-ime" className="oznaka">
                {t.kakoTeZovem}
              </label>
              <input
                id="dob-ime"
                value={p.ime}
                autoComplete="given-name"
                onChange={(e) => postavi('ime', e.target.value)}
                className="polje mt-1"
              />
            </div>
            <Izbor
              legenda={tp.spol}
              opcije={[
                { id: 'female', naziv: tp.zensko },
                { id: 'male', naziv: tp.musko },
              ]}
              vrijednost={spolOdabran ? p.sex : ('' as Profil['sex'])}
              onChange={(v) => {
                setSpolOdabran(true);
                postavi('sex', v);
              }}
            />
            <div className="grid grid-cols-3 gap-3">
              <BrojPolje label={tp.godine} vrijednost={p.godina} onChange={(n) => postavi('godina', n)} />
              <BrojPolje label={tp.visina} jedinica="cm" vrijednost={p.visinaCm} onChange={(n) => postavi('visinaCm', n)} />
              <BrojPolje label={tp.tezina} jedinica="kg" decimalno vrijednost={p.tezinaKg} onChange={(n) => postavi('tezinaKg', n)} />
            </div>
          </div>
          <div className="mt-auto pt-6">
            <Gumb type="submit" disabled={!tijeloGotovo} sirina="puna">
              {t.dalje}
            </Gumb>
          </div>
        </form>
      ) : null}

      {korak === 1 ? (
        <form
          className="mt-2 flex flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            void spremi();
          }}
        >
          <p className="text-[1.0625rem] text-muted">{t.opis1}</p>
          <div className="kartica mt-6 space-y-5">
            <RezimPolje p={p} postavi={postavi} />
            <Izbor
              legenda={t.kolikoTreninga}
              opcije={(['2', '3', '4', '5', '6'] as const).map((n) => ({ id: n, naziv: n }))}
              vrijednost={String(p.danaTjedno) as '2' | '3' | '4' | '5' | '6'}
              onChange={(v) => postavi('danaTjedno', Number(v))}
            />
            <AktivnostPolje p={p} postavi={postavi} />
          </div>

          <div className="kartica">
            <Ciljevi p={p} />
          </div>

          {greska ? (
            <p role="alert" className="mt-4 text-[0.9375rem] text-opasno">
              {greska}
            </p>
          ) : null}

          <Gumb type="submit" disabled={!imaPodatkeZaCiljeve(p) || radi} sirina="puna" className="mt-6">
            {radi ? t.spremam : t.spremiNastavi}
          </Gumb>
        </form>
      ) : null}

      {korak === 2 ? (
        <div className="mt-2 flex flex-1 flex-col">
          <p className="text-[1.0625rem] text-muted">{t.opis2}</p>
          <div className="kartica mt-6">
            <Ciljevi p={p} />
          </div>

          <div className="mt-auto space-y-3 pt-8">
            <GumbVeza href="/treniraj" sirina="puna" ikona={Dumbbell}>
              {t.prviTrening}
            </GumbVeza>
            <GumbVeza href="/api/zdravlje/povezi" varijanta="sporedni" sirina="puna" ikona={Watch}>
              {t.poveziFitbit}
            </GumbVeza>
            <GumbVeza href="/" varijanta="tekst" sirina="puna" className="justify-center">
              {t.preskoci}
            </GumbVeza>
          </div>
        </div>
      ) : null}
    </main>
  );
}
