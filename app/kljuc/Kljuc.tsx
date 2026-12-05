'use client';

import { useState } from 'react';
import { napraviKljuč, opozoviKljuč } from '@/lib/ključ-actions';

type Red = {
  id: string;
  naziv: string;
  prefiks: string;
  created_at: string;
  zadnji_put: string | null;
  opozvan: boolean;
};

const datum = (v: string | null) => (v ? new Date(v).toLocaleDateString('hr-HR') : 'nikad');

export function Ključ({ ključevi }: { ključevi: Red[] }) {
  const [naziv, setNaziv] = useState('Claude');
  const [token, setToken] = useState<string | null>(null);
  const [poruka, setPoruka] = useState<string | null>(null);
  const [radi, setRadi] = useState(false);

  async function novi() {
    setRadi(true);
    setPoruka(null);
    const r = await napraviKljuč(naziv);
    setRadi(false);
    if ('greska' in r && r.greska) setPoruka(r.greska);
    if ('token' in r && r.token) setToken(r.token);
  }

  async function opozovi(id: string) {
    setRadi(true);
    const r = await opozoviKljuč(id);
    setRadi(false);
    setPoruka(r.greska ?? r.ok ?? null);
  }

  const aktivni = ključevi.filter((k) => !k.opozvan);
  const ugaseni = ključevi.filter((k) => k.opozvan);

  return (
    <div className="mt-8">
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          value={naziv}
          onChange={(e) => setNaziv(e.target.value)}
          maxLength={40}
          className="flex-1 rounded-sm border border-line px-3 py-2 text-sm"
          placeholder="Ime ključa, npr. Claude"
        />
        <button
          onClick={novi}
          disabled={radi || aktivni.length >= 10}
          className="rounded-sm bg-ink px-4 py-2 text-sm text-paper disabled:opacity-60"
        >
          {radi ? 'Stvaram...' : 'Novi ključ'}
        </button>
      </div>

      {token ? (
        <div className="mt-4 rounded-sm border border-line p-4">
          <p className="text-sm font-medium">Kopiraj sada, ključ se više ne prikazuje.</p>
          <code className="mt-2 block break-all rounded-sm bg-card px-3 py-2 text-xs">{token}</code>
          <button
            onClick={() => navigator.clipboard.writeText(token)}
            className="mt-3 rounded-sm border border-line px-3 py-1.5 text-sm"
          >
            Kopiraj
          </button>
        </div>
      ) : null}

      {poruka ? <p className="mt-3 text-sm text-muted">{poruka}</p> : null}

      {aktivni.length ? (
        <ul className="mt-6 divide-y divide-line border-t border-line text-sm">
          {aktivni.map((k) => (
            <li key={k.id} className="flex items-center justify-between gap-3 py-3">
              <span>
                {k.naziv} <span className="text-muted">{k.prefiks}...</span>
              </span>
              <span className="text-muted">zadnji put {datum(k.zadnji_put)}</span>
              <button onClick={() => opozovi(k.id)} disabled={radi} className="text-muted underline">
                Opozovi
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-6 text-sm text-muted">Još nema aktivnih ključeva.</p>
      )}

      {ugaseni.length ? (
        <p className="mt-4 text-xs text-muted">{ugaseni.length} opozvanih ključeva, ne rade.</p>
      ) : null}
    </div>
  );
}
