'use client';

import { useState } from 'react';
import { obrisiRacun } from '@/lib/actions';
import { obrisiLokalno, obrisiSpremljeneStranice } from '@/lib/sync';

/** Trajno brisanje racuna, s upisanom potvrdom. Nakon brisanja cisti i uredjaj. */
export function ObrisiRacun() {
  const [potvrda, setPotvrda] = useState('');
  const [radi, setRadi] = useState(false);
  const [greska, setGreska] = useState<string | null>(null);
  const spremno = potvrda.trim().toUpperCase().replace('Š', 'S') === 'OBRISI';

  async function obrisi() {
    setRadi(true);
    setGreska(null);
    const r = await obrisiRacun(potvrda).catch(() => ({ greska: 'Za brisanje računa treba mreža.' }));
    if ('greska' in r) {
      setGreska(r.greska);
      setRadi(false);
      return;
    }
    obrisiLokalno();
    await obrisiSpremljeneStranice().catch(() => {});
    await fetch('/auth/signout', { method: 'POST', redirect: 'manual' }).catch(() => {});
    window.location.assign('/login?obrisano=1');
  }

  return (
    <details className="mt-4">
      <summary className="flex min-h-11 cursor-pointer items-center text-opasno">Obriši račun</summary>
      <form
        className="panel mt-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (spremno && !radi) void obrisi();
        }}
      >
        <p className="text-[0.9375rem]">
          Briše profil, treninge, obroke, check-ine sa slikama, vezu s Fitbitom i AI ključeve, na računu i na ovom
          uređaju. Ne može se vratiti. Ako želiš kopiju, prvo preuzmi podatke.
        </p>
        <label htmlFor="obrisi-potvrda" className="oznaka mt-4 block">
          Za potvrdu upiši OBRIŠI
        </label>
        <input
          id="obrisi-potvrda"
          value={potvrda}
          onChange={(e) => setPotvrda(e.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          className="polje mt-1 bg-card"
        />
        {greska ? (
          <p role="alert" className="mt-2 text-[0.9375rem] text-opasno">
            {greska}
          </p>
        ) : null}
        <button type="submit" disabled={!spremno || radi} className="gumb-opasni mt-4 w-full">
          {radi ? 'Brišem' : 'Trajno obriši račun'}
        </button>
      </form>
    </details>
  );
}
