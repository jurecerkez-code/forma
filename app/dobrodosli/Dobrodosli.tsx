'use client';

import { useEffect, useRef, useState } from 'react';
import { imaPodatkeZaCiljeve, pisiProfil, type Profil } from '@/lib/profil';
import { spremiProfil } from '@/lib/actions';
import { AktivnostPolje, BrojPolje, Ciljevi, Izbor, RezimPolje } from '@/lib/PoljaProfila';

const KORACI = ['O tebi', 'Cilj i tjedan', 'Spremno'];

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
    const r = await spremiProfil(JSON.stringify(p)).catch(() => ({ greska: 'Nema mreže. Spoji se i pokušaj ponovno.' }));
    setRadi(false);
    if ('greska' in r) {
      setGreska(r.greska);
      return;
    }
    setKorak(2);
  }

  return (
    <main className="stranica max-w-xl">
      <p className="text-xl font-semibold tracking-tight">Forma</p>

      <div className="mt-8">
        <p className="text-sm text-muted">
          Korak {korak + 1} od {KORACI.length}
        </p>
        <ol aria-hidden="true" className="mt-2 grid grid-cols-3 gap-1">
          {KORACI.map((k, i) => (
            <li key={k} className={`h-1 rounded-sm ${i <= korak ? 'bg-ink' : 'bg-line'}`} />
          ))}
        </ol>
      </div>

      <h1 ref={naslov} tabIndex={-1} className="naslov mt-6 outline-none">
        {korak === 0 ? 'Prvo tvoje tijelo' : korak === 1 ? 'Što želiš postići' : 'Tvoji brojevi su spremni'}
      </h1>

      {korak === 0 ? (
        <form
          className="mt-6 space-y-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (tijeloGotovo) setKorak(1);
          }}
        >
          <p className="text-base text-muted">Iz ovoga računam koliko trošiš. Vidiš samo ti.</p>
          <div>
            <label htmlFor="dob-ime" className="oznaka">
              Kako da te zovem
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
            legenda="Spol, za formulu bazalnog metabolizma"
            opcije={[
              { id: 'female', naziv: 'Žensko' },
              { id: 'male', naziv: 'Muško' },
            ]}
            vrijednost={spolOdabran ? p.sex : ('' as Profil['sex'])}
            onChange={(v) => {
              setSpolOdabran(true);
              postavi('sex', v);
            }}
          />
          <div className="grid grid-cols-3 gap-4">
            <BrojPolje label="Godine" vrijednost={p.godina} onChange={(n) => postavi('godina', n)} />
            <BrojPolje label="Visina" jedinica="cm" vrijednost={p.visinaCm} onChange={(n) => postavi('visinaCm', n)} />
            <BrojPolje label="Težina" jedinica="kg" decimalno vrijednost={p.tezinaKg} onChange={(n) => postavi('tezinaKg', n)} />
          </div>
          <button type="submit" disabled={!tijeloGotovo} className="gumb-glavni w-full">
            Dalje
          </button>
        </form>
      ) : null}

      {korak === 1 ? (
        <form
          className="mt-6 space-y-6"
          onSubmit={(e) => {
            e.preventDefault();
            void spremi();
          }}
        >
          <RezimPolje p={p} postavi={postavi} />
          <Izbor
            legenda="Koliko treninga tjedno"
            stupci={3}
            opcije={(['2', '3', '4', '5', '6'] as const).map((n) => ({ id: n, naziv: n }))}
            vrijednost={String(p.danaTjedno) as '2' | '3' | '4' | '5' | '6'}
            onChange={(v) => postavi('danaTjedno', Number(v))}
          />
          <AktivnostPolje p={p} postavi={postavi} />

          <div className="border-t border-line pt-4">
            <Ciljevi p={p} />
          </div>

          {greska ? (
            <p role="alert" className="text-sm">
              {greska}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-3 sm:flex-row">
            <button type="button" onClick={() => setKorak(0)} className="gumb-sporedni">
              Natrag
            </button>
            <button type="submit" disabled={!imaPodatkeZaCiljeve(p) || radi} className="gumb-glavni flex-1">
              {radi ? 'Spremam' : 'Spremi i nastavi'}
            </button>
          </div>
        </form>
      ) : null}

      {korak === 2 ? (
        <div className="mt-6 space-y-6">
          <p className="text-base text-muted">
            Ciljevi se mijenjaju po danu: na dan treninga jedeš više, na dan odmora manje. Sve možeš promijeniti u
            Profilu.
          </p>
          <Ciljevi p={p} />

          <div className="space-y-3">
            <a href="/treniraj" className="gumb-glavni w-full">
              Počni prvi trening
            </a>
            <a href="/api/zdravlje/povezi" className="gumb-sporedni w-full">
              Poveži Fitbit za san, puls i korake
            </a>
            <a href="/" className="veza w-full justify-center text-sm text-muted">
              Preskoči, idem na Danas
            </a>
          </div>
        </div>
      ) : null}
    </main>
  );
}
