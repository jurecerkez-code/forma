import type { ReactNode } from 'react';
import { ChevronRight, type LucideIcon } from 'lucide-react';
import { BOJA, type Kategorija } from './boje';
import { cn } from './cn';

/**
 * Kartica kao u Apple Healthu: gore ikona i naziv u boji kategorije, desno kratki
 * podatak ili veza, ispod sadrzaj. Bez naslova je samo bijela grupa na sivoj pozadini.
 */
export function Kartica({
  id,
  naslov,
  kategorija = 'radnja',
  ikona: Ikona,
  desno,
  href,
  hrefOznaka,
  className,
  children,
  oznaka,
}: {
  id?: string;
  naslov?: string;
  kategorija?: Kategorija;
  ikona?: LucideIcon;
  /** Kratki podatak desno od naslova, npr. "efikasnost 95 %". */
  desno?: ReactNode;
  /** Veza iz zaglavlja kartice ("Svi treninzi"). */
  href?: string;
  hrefOznaka?: string;
  className?: string;
  children?: ReactNode;
  /** Naslov samo za citace ekrana kad kartica nema vidljiv naslov. */
  oznaka?: string;
}) {
  const boja = BOJA[kategorija];
  return (
    <section aria-labelledby={naslov || oznaka ? id : undefined} className={cn('kartica', className)}>
      {naslov ? (
        <div className="mb-3 flex min-h-6 items-center justify-between gap-3">
          <h2 id={id} className={cn('flex items-center gap-1.5 text-[0.9375rem] font-semibold', boja.tekst)}>
            {Ikona ? <Ikona aria-hidden="true" className="size-[1.125rem]" strokeWidth={2.4} /> : null}
            {naslov}
          </h2>
          {href ? (
            <a href={href} className="veza -my-3 shrink-0 text-[0.9375rem] text-muted">
              {hrefOznaka ?? desno}
              <ChevronRight aria-hidden="true" className="size-4" strokeWidth={2.4} />
            </a>
          ) : desno ? (
            <span className="shrink-0 text-[0.9375rem] text-muted">{desno}</span>
          ) : null}
        </div>
      ) : oznaka ? (
        <h2 id={id} className="sr-only">
          {oznaka}
        </h2>
      ) : null}
      {children}
    </section>
  );
}
