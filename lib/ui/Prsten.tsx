import type { ReactNode } from 'react';
import { BOJA, type Kategorija } from './boje';
import { cn } from './cn';

/** Prsten napretka; sadrzaj u sredini (brojka). Oznaka je obavezna jer je to slika. */
export function Prsten({
  udio,
  oznaka,
  kategorija = 'radnja',
  velicina = 120,
  debljina = 12,
  children,
  className,
}: {
  udio: number;
  oznaka: string;
  kategorija?: Kategorija;
  velicina?: number;
  debljina?: number;
  children?: ReactNode;
  className?: string;
}) {
  const r = (velicina - debljina) / 2;
  const opseg = 2 * Math.PI * r;
  const u = Math.min(1, Math.max(0, Number.isFinite(udio) ? udio : 0));
  return (
    <div className={cn('relative shrink-0', className)} style={{ width: velicina, height: velicina }}>
      <svg viewBox={`0 0 ${velicina} ${velicina}`} className="size-full -rotate-90" role="img" aria-label={oznaka}>
        <circle cx={velicina / 2} cy={velicina / 2} r={r} fill="none" className={cn(BOJA[kategorija].potez, 'opacity-20')} strokeWidth={debljina} />
        {u > 0 ? (
          <circle
            cx={velicina / 2}
            cy={velicina / 2}
            r={r}
            fill="none"
            className={BOJA[kategorija].potez}
            strokeWidth={debljina}
            strokeLinecap="round"
            strokeDasharray={`${opseg * u} ${opseg}`}
          />
        ) : null}
      </svg>
      {children ? <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div> : null}
    </div>
  );
}
