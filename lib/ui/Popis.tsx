import type { ReactNode } from 'react';
import { ChevronRight, type LucideIcon } from 'lucide-react';
import { BOJA, type Kategorija } from './boje';
import { cn } from './cn';

/** Popis redova s razdjelnicima, kao u Postavkama. */
export function Popis({ children, className, oznaka }: { children: ReactNode; className?: string; oznaka?: string }) {
  return (
    <ul className={cn('popis', className)} aria-label={oznaka}>
      {children}
    </ul>
  );
}

/** Ikona u obojenom kvadraticu, kao ikone u iOS Postavkama. */
export function IkonaPolje({ ikona: Ikona, kategorija = 'radnja' }: { ikona: LucideIcon; kategorija?: Kategorija }) {
  return (
    <span aria-hidden="true" className={cn('grid size-8 shrink-0 place-items-center rounded-[0.5rem] text-white', BOJA[kategorija].pozadina)}>
      <Ikona className="size-[1.125rem]" strokeWidth={2.2} />
    </span>
  );
}

/** Red: lijevo naziv (i ikona), desno vrijednost; s href je cijeli red veza sa strelicom. */
export function Red({
  naziv,
  vrijednost,
  opis,
  ikona,
  kategorija,
  href,
  className,
}: {
  naziv: ReactNode;
  vrijednost?: ReactNode;
  opis?: ReactNode;
  ikona?: LucideIcon;
  kategorija?: Kategorija;
  href?: string;
  className?: string;
}) {
  const sadrzaj = (
    <>
      <span className="flex min-w-0 items-center gap-3">
        {ikona ? <IkonaPolje ikona={ikona} kategorija={kategorija} /> : null}
        <span className="min-w-0">
          <span className="block">{naziv}</span>
          {opis ? <span className="block text-[0.9375rem] text-muted">{opis}</span> : null}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-1 text-muted">
        {vrijednost}
        {href ? <ChevronRight aria-hidden="true" className="size-4 opacity-60" strokeWidth={2.6} /> : null}
      </span>
    </>
  );
  return (
    <li>
      {href ? (
        <a href={href} className={cn('red active:opacity-60', className)}>
          {sadrzaj}
        </a>
      ) : (
        <div className={cn('red', className)}>{sadrzaj}</div>
      )}
    </li>
  );
}

/** Par naziv i vrijednost u mrezi (dl). Za brojke ispod grafa. */
export function Podaci({ children, className }: { children: ReactNode; className?: string }) {
  return <dl className={cn('grid grid-cols-2 gap-x-6 gap-y-3', className)}>{children}</dl>;
}

export function Podatak({
  naziv,
  vrijednost,
  napomena,
  tocka,
  ispod,
}: {
  naziv: ReactNode;
  vrijednost: ReactNode;
  napomena?: ReactNode;
  tocka?: string;
  /** Npr. mala krivulja zadnjih dana, ispod brojke. */
  ispod?: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-[0.8125rem] text-muted">
        {tocka ? <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', tocka)} /> : null}
        {naziv}
      </dt>
      <dd className="mt-0.5">
        <span className="broj text-[1.1875rem]">{vrijednost}</span>
        {napomena ? <span className="ml-1.5 text-[0.8125rem] text-muted">{napomena}</span> : null}
        {ispod ? <div className="mt-1.5">{ispod}</div> : null}
      </dd>
    </div>
  );
}
