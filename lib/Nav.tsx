'use client';

import { useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { usePathname } from 'next/navigation';
import {
  CalendarDays,
  ChartColumn,
  ChevronRight,
  CircleAlert,
  CircleUser,
  Cloud,
  CloudOff,
  CloudUpload,
  Dumbbell,
  Ellipsis,
  HeartPulse,
  PersonStanding,
  Sun,
  Utensils,
  type LucideIcon,
} from 'lucide-react';
import { useStanjeSinkronizacije, type StanjeSinkronizacije } from '@/lib/sync';
import { Odjava } from '@/lib/Odjava';
import { useJezik } from '@/lib/i18n/Jezik';
import { poruke, type Poruke } from '@/lib/i18n/poruke';
import type { Jezik } from '@/src/domain/jezik';
import { IkonaPolje, cn, type Kategorija } from '@/lib/ui';

type Odrediste = { href: string; label: Exclude<keyof Poruke['nav'], 'glavna' | 'vise'>; ikona: LucideIcon; kategorija: Kategorija };

// Cetiri najcesca odredista idu u donju traku na telefonu, ostalo pod "Više".
// Na sirem ekranu sve stoji u jednom redu iznad sadrzaja.
const GLAVNE: Odrediste[] = [
  { href: '/', label: 'danas', ikona: Sun, kategorija: 'radnja' },
  { href: '/treniraj', label: 'trening', ikona: Dumbbell, kategorija: 'trening' },
  { href: '/hrana', label: 'hrana', ikona: Utensils, kategorija: 'hrana' },
  { href: '/checkin', label: 'checkin', ikona: PersonStanding, kategorija: 'tijelo' },
];

const OSTALE: Odrediste[] = [
  { href: '/kardio', label: 'kardio', ikona: HeartPulse, kategorija: 'srce' },
  { href: '/kalendar', label: 'kalendar', ikona: CalendarDays, kategorija: 'radnja' },
  { href: '/izvjestaj', label: 'izvjestaj', ikona: ChartColumn, kategorija: 'san' },
  { href: '/profil', label: 'profil', ikona: CircleUser, kategorija: 'radnja' },
];

const aktivna = (put: string, href: string) => (href === '/' ? put === '/' : put === href || put.startsWith(`${href}/`));

export function opisStanja(s: StanjeSinkronizacije, j: Jezik = 'hr'): string {
  const t = poruke(j).sinkronizacija;
  if (s.odbijeno > 0) return t.nijeSpremljen(s.odbijeno);
  if (s.ceka > 0) return s.mreza ? t.saljem(s.ceka) : t.bezMrezeCeka(s.ceka);
  if (!s.mreza) return t.bezMreze;
  return s.racun ? t.spremljeno : t.samoNaUredaju;
}

function ikonaStanja(s: StanjeSinkronizacije): { ikona: LucideIcon; klasa: string } {
  if (s.odbijeno > 0) return { ikona: CircleAlert, klasa: 'text-opasno' };
  if (s.ceka > 0) return { ikona: s.mreza ? CloudUpload : CloudOff, klasa: 'text-muted' };
  if (!s.mreza) return { ikona: CloudOff, klasa: 'text-muted' };
  return { ikona: Cloud, klasa: 'text-muted' };
}

export function Nav() {
  const j = useJezik();
  const t = poruke(j).nav;
  const put = usePathname() ?? '/';
  const stanje = useStanjeSinkronizacije();
  const [vise, setVise] = useState(false);

  const naOstaloj = OSTALE.some((v) => aktivna(put, v.href));
  const { ikona: IkonaStanja, klasa: klasaStanja } = ikonaStanja(stanje);

  return (
    <>
      <a
        href="#sadrzaj"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-sm focus:bg-card focus:px-3 focus:py-2"
      >
        {t.preskoci}
      </a>

      <header className="bez-ispisa flex min-h-11 items-center justify-between gap-4">
        <a href="/" className="hidden text-lg font-semibold md:inline-flex md:min-h-11 md:items-center">
          Forma
        </a>
        <p aria-live="polite" className={cn('ml-auto inline-flex items-center gap-1.5 text-[0.8125rem]', klasaStanja)}>
          <IkonaStanja aria-hidden="true" className="size-4" strokeWidth={2.2} />
          {opisStanja(stanje, j)}
        </p>
      </header>

      <nav aria-label={t.glavna} className="bez-ispisa mt-2 hidden md:block">
        <ul className="flex flex-wrap gap-2">
          {[...GLAVNE, ...OSTALE].map((v) => (
            <li key={v.href}>
              <a href={v.href} aria-current={aktivna(put, v.href) ? 'page' : undefined} className="cip gap-1.5">
                <v.ikona aria-hidden="true" className="size-4" strokeWidth={2.2} />
                {t[v.label]}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <nav
        aria-label={t.glavna}
        className="donja-traka bez-ispisa fixed inset-x-0 bottom-0 z-40 border-t border-line bg-traka pb-[env(safe-area-inset-bottom)] backdrop-blur-xl backdrop-saturate-150 md:hidden"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {GLAVNE.map((v) => {
            const tu = aktivna(put, v.href);
            return (
              <li key={v.href}>
                <a
                  href={v.href}
                  aria-current={tu ? 'page' : undefined}
                  className={cn(
                    'flex min-h-[3.25rem] flex-col items-center justify-center gap-0.5 pt-1 text-[0.6875rem] font-medium',
                    tu ? 'text-acc' : 'text-muted',
                  )}
                >
                  <v.ikona aria-hidden="true" className="size-6" strokeWidth={tu ? 2.4 : 1.9} />
                  {t[v.label]}
                </a>
              </li>
            );
          })}
          <li>
            {/* Radix vodi fokus u izbornik, vraca ga na gumb i zatvara ga na Escape i dodir sa strane. */}
            <Popover.Root open={vise} onOpenChange={setVise}>
              <Popover.Trigger
                className={cn(
                  'flex min-h-[3.25rem] w-full flex-col items-center justify-center gap-0.5 pt-1 text-[0.6875rem] font-medium',
                  naOstaloj || vise ? 'text-acc' : 'text-muted',
                )}
              >
                <Ellipsis aria-hidden="true" className="size-6" strokeWidth={naOstaloj || vise ? 2.4 : 1.9} />
                {t.vise}
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content
                  aria-label={t.vise}
                  side="top"
                  align="end"
                  sideOffset={8}
                  collisionPadding={12}
                  onOpenAutoFocus={(e) => {
                    // Radix preskace veze i stao bi na Odjavu; fokus ide na prvo odrediste.
                    e.preventDefault();
                    (e.currentTarget as HTMLElement).querySelector('a')?.focus();
                  }}
                  className="izbornik bez-ispisa z-50 w-[calc(100vw-1.5rem)] rounded-lg bg-card p-2 shadow-[0_8px_32px_var(--color-sjena)] outline-none md:hidden"
                >
                  <ul className="popis px-2">
                    {OSTALE.map((v) => (
                      <li key={v.href}>
                        <a
                          href={v.href}
                          aria-current={aktivna(put, v.href) ? 'page' : undefined}
                          className={cn('red active:opacity-60', aktivna(put, v.href) && 'font-semibold')}
                        >
                          <span className="flex items-center gap-3">
                            <IkonaPolje ikona={v.ikona} kategorija={v.kategorija} />
                            {t[v.label]}
                          </span>
                          <ChevronRight aria-hidden="true" className="size-4 text-muted opacity-60" strokeWidth={2.6} />
                        </a>
                      </li>
                    ))}
                    <li>
                      <Odjava className="red w-full text-left text-opasno" />
                    </li>
                  </ul>
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          </li>
        </ul>
      </nav>

      <span id="sadrzaj" tabIndex={-1} className="sr-only">
        {t.sadrzaj}
      </span>
    </>
  );
}
