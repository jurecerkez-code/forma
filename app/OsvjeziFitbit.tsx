'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { osvjeziAkoTreba } from '@/lib/zdravlje-akcije';
import { useT } from '@/lib/i18n/Jezik';

/**
 * Povuce svjeze podatke s Fitbita kad se Danas otvori i kad se aplikacija
 * vrati u prvi plan. Server sam odluci treba li (najvise svakih 10 minuta).
 */
export function OsvjeziFitbit() {
  const router = useRouter();
  const t = useT().danas;
  const [vuce, setVuce] = useState(false);
  const radi = useRef(false);

  useEffect(() => {
    async function povuci() {
      if (radi.current || document.visibilityState !== 'visible' || !navigator.onLine) return;
      radi.current = true;
      setVuce(true);
      try {
        const { povuceno } = await osvjeziAkoTreba();
        if (povuceno) router.refresh();
      } catch {
        // Bez mreze ili Google ne odgovara: ostaju zadnji podaci.
      } finally {
        radi.current = false;
        setVuce(false);
      }
    }
    void povuci();
    document.addEventListener('visibilitychange', povuci);
    return () => document.removeEventListener('visibilitychange', povuci);
  }, [router]);

  return (
    <p role="status" className="min-h-5 text-[0.8125rem] text-muted">
      {vuce ? t.povlacim : ''}
    </p>
  );
}
