import type { ReactNode } from 'react';
import { cn } from './cn';

/** Veliki naslov ekrana s kratkim opisom ispod i mjestom za radnju desno. */
export function Zaglavlje({
  naslov,
  opis,
  desno,
  className,
}: {
  naslov: ReactNode;
  opis?: ReactNode;
  desno?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn('mt-2 flex items-end justify-between gap-4', className)}>
      <div className="min-w-0">
        <h1 className="naslov">{naslov}</h1>
        {opis ? <p className="mt-1 text-[0.9375rem] text-muted">{opis}</p> : null}
      </div>
      {desno ? <div className="shrink-0 pb-1">{desno}</div> : null}
    </header>
  );
}
