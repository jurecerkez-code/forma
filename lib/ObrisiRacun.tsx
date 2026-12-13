'use client';

import { useState } from 'react';
import { obrisiRacun } from '@/lib/actions';
import { obrisiLokalno, obrisiSpremljeneStranice } from '@/lib/sync';
import { useJezik } from '@/lib/i18n/Jezik';
import { poruke } from '@/lib/i18n/poruke';

/** Trajno brisanje racuna, s upisanom potvrdom. Nakon brisanja cisti i uredjaj. */
export function ObrisiRacun() {
  const t = poruke(useJezik()).profilForma;
  const [potvrda, setPotvrda] = useState('');
  const [radi, setRadi] = useState(false);
  const [greska, setGreska] = useState<string | null>(null);
  const spremno = potvrda.trim().toUpperCase().replace('Š', 'S') === t.rijec;

  async function obrisi() {
    setRadi(true);
    setGreska(null);
    const r = await obrisiRacun(potvrda).catch(() => ({ greska: t.brisanjeMreza }));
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
      <summary className="flex min-h-11 cursor-pointer items-center text-opasno">{t.obrisiRacun}</summary>
      <form
        className="panel mt-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (spremno && !radi) void obrisi();
        }}
      >
        <p className="text-[0.9375rem]">{t.brisanjeOpis}</p>
        <label htmlFor="obrisi-potvrda" className="oznaka mt-4 block">
          {t.potvrda}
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
          {radi ? t.brisem : t.trajno}
        </button>
      </form>
    </details>
  );
}
