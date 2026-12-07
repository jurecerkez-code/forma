import { BOJA, type Kategorija } from './boje';
import { cn } from './cn';

/** Traka napretka prema cilju. Uvijek ima oznaku, da citac ekrana zna sto mjeri. */
export function Traka({
  udio,
  oznaka,
  kategorija = 'radnja',
  className,
}: {
  /** 0 do 1; vise od 1 se prikazuje puno. */
  udio: number;
  oznaka: string;
  kategorija?: Kategorija;
  className?: string;
}) {
  const posto = Math.round(Math.min(1, Math.max(0, Number.isFinite(udio) ? udio : 0)) * 100);
  return (
    <div
      role="progressbar"
      aria-label={oznaka}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={posto}
      className={cn('traka', className)}
    >
      <div className={cn('h-full rounded-full', BOJA[kategorija].pozadina)} style={{ width: `${posto}%` }} />
    </div>
  );
}

/** Traka od vise dijelova (faze sna, zone pulsa). Dijelovi su udjeli od 0 do 1. */
export function Dijelovi({
  dijelovi,
  className,
}: {
  dijelovi: { kljuc: string; udio: number; klasa: string; naslov?: string }[];
  className?: string;
}) {
  return (
    <div className={cn('flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-fill', className)}>
      {dijelovi
        .filter((d) => d.udio > 0)
        .map((d) => (
          <div key={d.kljuc} className={cn('h-full first:rounded-l-full last:rounded-r-full', d.klasa)} style={{ width: `${d.udio * 100}%` }} title={d.naslov} />
        ))}
    </div>
  );
}
