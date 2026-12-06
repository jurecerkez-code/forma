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
    const r = await prenesi(JSON.stringify(paket)).catch(() => ({ greska: 'Nema mreže. Pokušaj kad se spojiš.' }));
    setPoruka(('greska' in r ? r.greska : r.ok) ?? 'Gotovo.');
    setRadi(false);
  }

  return (
    <div className="mt-4">
      <button type="button" onClick={posalji} disabled={radi} className="gumb-sporedni">
        {radi ? 'Prenosim' : 'Prenesi na račun'}
      </button>
      <p role="status" className="mt-2 text-sm text-muted">
        {poruka ?? ''}
      </p>
    </div>
  );
}
