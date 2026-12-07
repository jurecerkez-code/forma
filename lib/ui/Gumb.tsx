import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import type { LucideIcon } from 'lucide-react';
import { cn } from './cn';

// Jedan gumb za cijelu aplikaciju. Izgled je u globals.css (gumb-glavni, gumb-sporedni,
// gumb-opasni, veza), ovdje su samo varijante, ikona i sirina.
export const gumb = cva('', {
  variants: {
    varijanta: {
      glavni: 'gumb-glavni',
      sporedni: 'gumb-sporedni',
      opasni: 'gumb-opasni',
      tekst: 'veza',
    },
    sirina: {
      puna: 'w-full',
      sadrzaj: '',
    },
  },
  defaultVariants: { varijanta: 'glavni', sirina: 'sadrzaj' },
});

type Zajednicko = VariantProps<typeof gumb> & { ikona?: LucideIcon; children?: ReactNode };

function Sadrzaj({ ikona: Ikona, children }: Zajednicko) {
  return (
    <>
      {Ikona ? <Ikona aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.2} /> : null}
      {children}
    </>
  );
}

export function Gumb({
  varijanta,
  sirina,
  ikona,
  className,
  children,
  type = 'button',
  ...props
}: Zajednicko & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type={type} className={cn(gumb({ varijanta, sirina }), className)} {...props}>
      <Sadrzaj ikona={ikona}>{children}</Sadrzaj>
    </button>
  );
}

/** Veza koja izgleda kao gumb: navigacija ostaje <a>, za citace ekrana i novi tab. */
export function GumbVeza({
  varijanta,
  sirina,
  ikona,
  className,
  children,
  ...props
}: Zajednicko & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a className={cn(gumb({ varijanta, sirina }), className)} {...props}>
      <Sadrzaj ikona={ikona}>{children}</Sadrzaj>
    </a>
  );
}
