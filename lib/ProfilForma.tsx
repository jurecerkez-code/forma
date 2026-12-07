'use client';

import { useEffect, useState } from 'react';
import { citajProfil, imaPodatkeZaCiljeve, pisiProfil, type Profil } from '@/lib/profil';
import { spremiProfil } from '@/lib/actions';
import { AktivnostPolje, BrojPolje, Ciljevi, RezimPolje, SpolPolje } from '@/lib/PoljaProfila';

/**
 * Profil na ekranu Profil. Racun je izvor istine: ako server ima potpun profil, on
 * pobjedjuje lokalni. Lokalni se koristi samo kad racun jos nema brojeve.
 */
export function ProfilForma({ pocetno }: { pocetno?: Profil | null }) {
  const [p, setP] = useState<Profil | null>(null);
  const [poruka, setPoruka] = useState<{ tekst: string; greska?: boolean } | null>(null);
  const [radi, setRadi] = useState(false);

  useEffect(() => {
    if (pocetno && imaPodatkeZaCiljeve(pocetno)) {
      pisiProfil(pocetno);
      setP(pocetno);
      return;
    }
    setP(citajProfil());
  }, [pocetno]);

  if (!p) return null;

  const spreman = imaPodatkeZaCiljeve(p);

  function postavi<K extends keyof Profil>(kljuc: K, vrijednost: Profil[K]) {
    setP((staro) => (staro ? ({ ...staro, [kljuc]: vrijednost } as Profil) : staro));
    setPoruka(null);
  }

  async function spremi(e: React.FormEvent) {
    e.preventDefault();
    if (!p || !spreman) return;
    setRadi(true);
    pisiProfil(p);
    const r = await spremiProfil(JSON.stringify(p)).catch(() => ({ greska: 'Bez mreže. Profil je spremljen na uređaju.' }));
    setRadi(false);
    setPoruka('greska' in r ? { tekst: r.greska, greska: true } : { tekst: 'Spremljeno. Novi ciljevi vrijede odmah.' });
  }

  return (
    <form onSubmit={spremi} className="mt-4 space-y-6">
      <div>
        <label htmlFor="profil-ime" className="oznaka">
          Ime
        </label>
        <input
          id="profil-ime"
          value={p.ime}
          autoComplete="given-name"
          onChange={(e) => postavi('ime', e.target.value)}
          className="polje mt-1"
        />
      </div>

      <SpolPolje p={p} postavi={postavi} />

      <div className="grid grid-cols-2 gap-x-4 gap-y-5">
        <BrojPolje label="Godine" vrijednost={p.godina} onChange={(n) => postavi('godina', n)} />
        <BrojPolje label="Visina" jedinica="cm" vrijednost={p.visinaCm} onChange={(n) => postavi('visinaCm', n)} />
        <BrojPolje label="Težina" jedinica="kg" decimalno vrijednost={p.tezinaKg} onChange={(n) => postavi('tezinaKg', n)} />
        <BrojPolje label="Treninga tjedno" vrijednost={p.danaTjedno} onChange={(n) => postavi('danaTjedno', n)} />
      </div>

      <AktivnostPolje p={p} postavi={postavi} />
      <RezimPolje p={p} postavi={postavi} />

      <div className="border-t border-line pt-4">
        <Ciljevi p={p} />
      </div>

      <div>
        <button type="submit" disabled={!spreman || radi} className="gumb-glavni">
          {radi ? 'Spremam' : 'Spremi profil'}
        </button>
        <p role="status" className={`mt-3 text-sm ${poruka?.greska ? 'text-ink' : 'text-muted'}`}>
          {poruka?.tekst ?? ''}
        </p>
      </div>
    </form>
  );
}
