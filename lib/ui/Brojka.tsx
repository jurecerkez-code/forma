import type { ReactNode } from 'react';
import { cn } from './cn';

const VELICINA = {
  xl: 'text-[2.5rem] leading-none',
  lg: 'text-[2rem] leading-none',
  md: 'text-[1.5rem] leading-tight',
  sm: 'text-[1.1875rem] leading-tight',
};

/** Velika brojka s malom jedinicom, kao "8 h 38 min" ili "665 od 1.744 kcal". */
export function Brojka({
  vrijednost,
  jedinica,
  velicina = 'lg',
  className,
}: {
  vrijednost: ReactNode;
  jedinica?: ReactNode;
  velicina?: keyof typeof VELICINA;
  className?: string;
}) {
  return (
    <p className={cn('flex flex-wrap items-baseline gap-x-1.5', className)}>
      <span className={cn('broj', VELICINA[velicina])}>{vrijednost}</span>
      {/* Razmak je tekst, ne samo gap: citac ekrana i tekst stranice dobiju "665 od 1.744 kcal". */}
      {jedinica ? (
        <>
          {' '}
          <span className="text-[0.9375rem] font-medium text-muted">{jedinica}</span>
        </>
      ) : null}
    </p>
  );
}
