'use client';

import type { Ref } from 'react';
import type { Mjera } from '@/src/domain/mjere';
import { useJezik } from '@/lib/i18n/Jezik';
import { poruke } from '@/lib/i18n/poruke';

const decEn = (n: number) => String(Math.round(n * 10) / 10);

/**
 * Kolicina i mjera u jednom polju: broj lijevo, mjera desno (g, ml, komad).
 * Ispod pise koliko je to grama, jer su vrijednosti u bazi na 100 g.
 */
export function KolicinaPolje({
  id,
  oznaka,
  kolicina,
  mjera,
  mjere,
  grama,
  onKolicina,
  onMjera,
  ulaz,
  autoFocus,
}: {
  id: string;
  oznaka: string;
  kolicina: string;
  mjera: Mjera;
  mjere: Mjera[];
  grama: number;
  onKolicina: (v: string) => void;
  onMjera: (m: Mjera) => void;
  ulaz?: Ref<HTMLInputElement>;
  autoFocus?: boolean;
}) {
  const j = useJezik();
  const t = poruke(j).hrana;
  const dec = (n: number) => (j === 'en' ? decEn(n) : decEn(n).replace('.', ','));
  return (
    <div className="min-w-0">
      <div className="flex items-stretch gap-2">
        <label htmlFor={id} className="sr-only">
          {oznaka}
        </label>
        <input
          ref={ulaz}
          id={id}
          inputMode="decimal"
          value={kolicina}
          onChange={(e) => onKolicina(e.target.value)}
          className="polje broj w-20 shrink-0 bg-card text-[1.1875rem]"
          autoFocus={autoFocus}
        />
        {mjere.length > 1 ? (
          <>
            <label htmlFor={`${id}-mjera`} className="sr-only">
              {t.mjera}
            </label>
            <select
              id={`${id}-mjera`}
              value={mjera.id}
              onChange={(e) => onMjera(mjere.find((m) => m.id === e.target.value) ?? mjere[0])}
              className="polje min-w-0 flex-1 bg-card"
            >
              {mjere.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id === 'g' || m.id === 'ml' || m.id === 'kom:pak' ? m.naziv : `${m.naziv} (${dec(m.g)} g)`}
                </option>
              ))}
            </select>
          </>
        ) : (
          <span className="self-center text-muted">g</span>
        )}
      </div>
      {mjera.id !== 'g' ? (
        <p className="mt-1 text-[0.8125rem] text-muted" aria-live="polite">
          {grama > 0 ? `${dec(grama)} g` : t.upisiKolicinu}
        </p>
      ) : null}
    </div>
  );
}
