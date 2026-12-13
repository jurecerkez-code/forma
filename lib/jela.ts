'use client';

// Vlastita jela na uredjaju i na racunu. Cijeli popis ide odjednom i noviji
// pobjeduje, kao vlastiti program; uredjaj radi i bez mreze i bez migracije 0017.

import { spremiJela } from '@/lib/actions';
import { ocistiJela, type Jelo } from '@/src/domain/jela';

const JELA = 'forma:jela';
const JELA_TS = 'forma:jela_ts';

export function citajJela(): Jelo[] {
  try {
    return ocistiJela(JSON.parse(localStorage.getItem(JELA) ?? '[]'));
  } catch {
    return [];
  }
}

/** Spremi popis na uredjaj pa na racun. ok je false kad je ostao samo na uredjaju. */
export async function spremiPopisJela(jela: Jelo[]): Promise<{ ok: boolean; poruka?: string }> {
  const cisto = ocistiJela(jela);
  localStorage.setItem(JELA, JSON.stringify(cisto));
  localStorage.setItem(JELA_TS, new Date().toISOString());
  try {
    const r = await spremiJela(JSON.stringify({ jela: cisto }));
    if ('ts' in r) {
      localStorage.setItem(JELA_TS, r.ts);
      return { ok: true };
    }
    return { ok: false, poruka: r.greska };
  } catch {
    return { ok: false };
  }
}

/** Uskladi s racunom na prvoj stranici povlacenja. Vraca true kad su se jela na uredjaju promijenila. */
export async function uskladiJela(server: { jela: unknown; ts: string } | null | undefined): Promise<boolean> {
  const lokalniTs = localStorage.getItem(JELA_TS);
  const lokalni = localStorage.getItem(JELA);
  if (server && (!lokalniTs || Date.parse(server.ts) > Date.parse(lokalniTs))) {
    localStorage.setItem(JELA, JSON.stringify(ocistiJela(server.jela)));
    localStorage.setItem(JELA_TS, server.ts);
    return true;
  }
  if (lokalni && (!server || (lokalniTs && Date.parse(lokalniTs) > Date.parse(server.ts)))) {
    const r = await spremiJela(JSON.stringify({ jela: ocistiJela(JSON.parse(lokalni)) }));
    if ('ts' in r) localStorage.setItem(JELA_TS, r.ts);
  }
  return false;
}
