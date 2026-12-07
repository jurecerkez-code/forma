'use client';

import { cn } from './cn';

/**
 * Segmentirani izbor za 2 do 4 opcije (spol, tjedan ili mjesec). Gumbi s aria-pressed,
 * u grupi s oznakom; za vise opcija i skrolanje koristi kapsule (.cip).
 */
export function Segment<T extends string>({
  opcije,
  vrijednost,
  onChange,
  oznaka,
  className,
}: {
  opcije: { vrijednost: T; naziv: string }[];
  vrijednost: T | null | undefined;
  onChange: (v: T) => void;
  oznaka: string;
  className?: string;
}) {
  return (
    <div role="group" aria-label={oznaka} className={cn('segment', className)}>
      {opcije.map((o) => (
        <button key={o.vrijednost} type="button" aria-pressed={vrijednost === o.vrijednost} onClick={() => onChange(o.vrijednost)}>
          {o.naziv}
        </button>
      ))}
    </div>
  );
}
