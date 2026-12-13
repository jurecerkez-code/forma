'use client';

import { useState } from 'react';
import { napraviKljuc, opozoviKljuc } from '@/lib/kljuc-actions';
import { useJezik } from '@/lib/i18n/Jezik';
import { poruke } from '@/lib/i18n/poruke';
import { lokalizacija } from '@/src/domain/jezik';

type Red = {
  id: string;
  naziv: string;
  prefiks: string;
  created_at: string;
  zadnji_put: string | null;
  opozvan: boolean;
};

export function Kljuc({ kljucevi }: { kljucevi: Red[] }) {
  const j = useJezik();
  const t = poruke(j).kljuc;
  const datum = (v: string | null) => (v ? new Date(v).toLocaleDateString(lokalizacija(j)) : t.nikad);
  const [naziv, setNaziv] = useState('Claude');
  const [token, setToken] = useState<string | null>(null);
  const [poruka, setPoruka] = useState<string | null>(null);
  const [radi, setRadi] = useState(false);
  const [kopirano, setKopirano] = useState(false);

  async function novi() {
    setRadi(true);
    setPoruka(null);
    const r = await napraviKljuc(naziv);
    setRadi(false);
    if ('greska' in r && r.greska) setPoruka(r.greska);
    if ('token' in r && r.token) setToken(r.token);
  }

  async function opozovi(id: string) {
    setRadi(true);
    const r = await opozoviKljuc(id);
    setRadi(false);
    setPoruka(r.greska ?? r.ok ?? null);
  }

  const aktivni = kljucevi.filter((k) => !k.opozvan);
  const ugaseni = kljucevi.filter((k) => k.opozvan);

  return (
    <div className="mt-4">
      <form
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          void novi();
        }}
      >
        <div className="flex-1">
          <label htmlFor="kljuc-naziv" className="oznaka">
            {t.ime}
          </label>
          <input
            id="kljuc-naziv"
            value={naziv}
            onChange={(e) => setNaziv(e.target.value)}
            maxLength={40}
            className="polje mt-1"
          />
        </div>
        <button type="submit" disabled={radi || aktivni.length >= 10} className="gumb-sporedni">
          {radi ? t.stvaram : t.novi}
        </button>
      </form>

      {token ? (
        <div className="panel mt-4" role="status">
          <p className="text-[0.9375rem] font-semibold">{t.kopirajSad}</p>
          <code className="mt-2 block break-all rounded-sm bg-card px-3 py-2 text-[0.9375rem]">{token}</code>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(token).then(() => setKopirano(true));
            }}
            className="gumb-sporedni mt-3"
          >
            {kopirano ? t.kopirano : t.kopiraj}
          </button>
        </div>
      ) : null}

      <p role="status" className="mt-2 text-[0.9375rem] text-muted">
        {poruka ?? ''}
      </p>

      {aktivni.length ? (
        <ul className="popis mt-2 border-t border-line text-[0.9375rem]">
          {aktivni.map((k) => (
            <li key={k.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
              <span>
                {k.naziv} <span className="font-mono text-muted">{k.prefiks}…</span>
              </span>
              <span className="text-muted">{t.zadnje(datum(k.zadnji_put))}</span>
              <button type="button" onClick={() => opozovi(k.id)} disabled={radi} className="veza text-opasno">
                {t.opozovi} <span className="sr-only">{t.kljucSr(k.naziv)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[0.9375rem] text-muted">{t.nema}</p>
      )}

      {ugaseni.length ? <p className="mt-3 text-[0.8125rem] text-muted">{t.opozvanih(ugaseni.length)}</p> : null}
    </div>
  );
}
