'use client';

import { useEffect, useState } from 'react';
import { useJezik } from '@/lib/i18n/Jezik';
import { poruke } from '@/lib/i18n/poruke';

export function GreskaPrijave({ poruka }: { poruka: string }) {
  const t = poruke(useJezik()).greskaEkrana;
  return (
    <div role="alert" className="kartica mt-6">
      <p className="font-semibold text-opasno">{t.prijavaNaslov}</p>
      <p className="mt-1 text-[0.9375rem] text-muted">{t.prijavaOpis}</p>
      <p className="mt-2 break-words text-[0.8125rem]">{poruka}</p>
    </div>
  );
}

// Supabase kod pogreske vrati u #fragmentu, a fragment ne dolazi na server.
// Zato ga citamo u browseru, inace korisnik vidi samo praznu stranicu za prijavu.
export function GreskaIzHasha() {
  const [poruka, setPoruka] = useState<string | null>(null);

  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (!hash) return;
    const p = new URLSearchParams(hash);
    const g = p.get('error_description') ?? p.get('error');
    if (!g) return;
    setPoruka(decodeURIComponent(g.replace(/\+/g, ' ')));
    history.replaceState(null, '', window.location.pathname);
  }, []);

  return poruka ? <GreskaPrijave poruka={poruka} /> : null;
}
