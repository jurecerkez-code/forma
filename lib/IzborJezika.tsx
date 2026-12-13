'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Segment } from '@/lib/ui';
import { postaviJezik } from '@/lib/actions';
import { useJezik, useT } from '@/lib/i18n/Jezik';
import type { Jezik } from '@/src/domain/jezik';

/**
 * Hrvatski ili engleski. Na prijavi se bira prije Googlea, u Profilu se mijenja;
 * izbor ide u kolacic i na racun, a stranica se odmah prikaze na novom jeziku.
 */
export function IzborJezika({ className }: { className?: string }) {
  const j = useJezik();
  const t = useT().jezik;
  const router = useRouter();
  const [izabran, setIzabran] = useState<Jezik>(j);
  const [, prijelaz] = useTransition();

  function promijeni(novi: Jezik) {
    if (novi === izabran) return;
    setIzabran(novi);
    prijelaz(async () => {
      await postaviJezik(novi);
      router.refresh();
    });
  }

  return (
    <Segment<Jezik>
      className={className}
      oznaka={t.oznaka}
      vrijednost={izabran}
      onChange={promijeni}
      opcije={[
        { vrijednost: 'hr', naziv: t.hr },
        { vrijednost: 'en', naziv: t.en },
      ]}
    />
  );
}
