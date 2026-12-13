'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { POCETNI_JEZIK, type Jezik } from '@/src/domain/jezik';
import { poruke, type Poruke } from './poruke';

const Kontekst = createContext<Jezik>(POCETNI_JEZIK);

/** Jezik dolazi sa servera (layout), pa prvi prikaz i hidracija imaju isti tekst. */
export function JezikProvider({ jezik, children }: { jezik: Jezik; children: ReactNode }) {
  return <Kontekst.Provider value={jezik}>{children}</Kontekst.Provider>;
}

export function useJezik(): Jezik {
  return useContext(Kontekst);
}

export function useT(): Poruke {
  return poruke(useContext(Kontekst));
}
