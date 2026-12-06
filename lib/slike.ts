'use client';

import { useEffect, useState } from 'react';
import { potpisiSlike } from '@/lib/actions';

/**
 * Slika check-ina je ili data: URL (snimljena na uredjaju, jos nije na racunu)
 * ili putanja u privatnom storageu. Putanja se pretvara u potpisani link koji
 * vrijedi sat vremena. Bez mreze putanja ostaje bez linka i prikazuje se naziv.
 */
export function useSlike(foto: (string | undefined)[]) {
  const [linkovi, setLinkovi] = useState<Record<string, string>>({});
  const kljuc = foto.filter(Boolean).join('|');

  useEffect(() => {
    const putanje = foto.filter((f): f is string => !!f && !f.startsWith('data:') && !(f in linkovi));
    if (!putanje.length) return;
    let ziv = true;
    potpisiSlike(putanje)
      .then((m) => {
        if (ziv) setLinkovi((staro) => ({ ...staro, ...m }));
      })
      .catch(() => {});
    return () => {
      ziv = false;
    };
  }, [kljuc]);

  return (f?: string) => (!f ? undefined : f.startsWith('data:') ? f : linkovi[f]);
}
