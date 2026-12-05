'use client';

import { useState } from 'react';
import { prenesi } from '@/lib/actions';

const KLJUCEVI = ['forma:log', 'forma:checkin', 'forma:hrana'] as const;

export function Prenesi() {
  const [poruka, setPoruka] = useState<string | null>(null);
  const [radi, setRadi] = useState(false);

  async function posalji() {
    setRadi(true);
    const paket = {
      log: JSON.parse(localStorage.getItem(KLJUCEVI[0]) ?? '{}'),
      checkin: JSON.parse(localStorage.getItem(KLJUCEVI[1]) ?? '{}'),
      hrana: JSON.parse(localStorage.getItem(KLJUCEVI[2]) ?? '{}'),
    };
    const r = await prenesi(JSON.stringify(paket));
    setPoruka(r.greska ?? r.ok ?? 'Gotovo.');
    setRadi(false);
  }

  return (
    <div className="mt-6">
      <button
        onClick={posalji}
        disabled={radi}
        className="w-full rounded-sm border border-line px-4 py-3 text-sm disabled:opacity-60"
      >
        {radi ? 'Prenosim...' : 'Prenesi zapise s ovog uređaja na račun'}
      </button>
      {poruka ? <p className="mt-2 text-sm text-muted">{poruka}</p> : null}
    </div>
  );
}
