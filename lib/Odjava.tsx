'use client';

import { useState } from 'react';
import { useT } from '@/lib/i18n/Jezik';
import { isprazniRed, obrisiLokalno, obrisiSpremljeneStranice, red } from '@/lib/sync';

/**
 * Odjava koja ne ostavlja tragove na uredjaju. Prije brisanja pokusa poslati
 * sve sto ceka u redu; ako nesto ne prodje, pita jos jednom, jer odjava te
 * zapise brise s uredjaja.
 */
export function Odjava({ className = '' }: { className?: string }) {
  const t = useT().odjava;
  const [stanje, setStanje] = useState<'mirno' | 'radi' | 'upozori'>('mirno');
  const [ceka, setCeka] = useState(0);

  async function odjavi(svejedno = false) {
    setStanje('radi');
    if (!svejedno && red().length) {
      try {
        await isprazniRed();
      } catch {
        // bez mreze
      }
      const ostalo = red().length;
      if (ostalo) {
        setCeka(ostalo);
        setStanje('upozori');
        return;
      }
    }

    obrisiLokalno();
    await obrisiSpremljeneStranice().catch(() => {});
    try {
      await fetch('/auth/signout', { method: 'POST', redirect: 'manual' });
    } catch {
      // bez mreze; kolacic sesije ostaje dok se mreza ne vrati, lokalno je vec cisto
    }
    window.location.assign('/login');
  }

  if (stanje === 'upozori') {
    return (
      <div className="mt-3" role="alert">
        <p className="text-[0.9375rem]">
          {t.cekaNaRacun(ceka)} {t.briseSUredaja}
        </p>
        <div className="mt-3 flex flex-wrap gap-3">
          <button type="button" onClick={() => setStanje('mirno')} className="gumb-sporedni">
            {t.ostani}
          </button>
          <button type="button" onClick={() => odjavi(true)} className="gumb-opasni">
            {t.svejedno}
          </button>
        </div>
      </div>
    );
  }

  return (
    <button type="button" onClick={() => odjavi()} disabled={stanje === 'radi'} className={className || 'gumb-sporedni'}>
      {stanje === 'radi' ? t.odjavljujem : t.odjava}
    </button>
  );
}
