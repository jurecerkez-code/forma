'use client';

import { useEffect, useState } from 'react';

export function GreskaPrijave({ poruka }: { poruka: string }) {
  return (
    <div role="alert" className="mt-6 rounded-sm border border-ink px-4 py-3">
      <p className="text-base font-semibold">Prijava nije prošla.</p>
      <p className="mt-1 text-sm text-muted">Pokušaj ponovno. Ako se ponovi, ovo je poruka greške:</p>
      <p className="mt-2 break-words font-mono text-xs">{poruka}</p>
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
