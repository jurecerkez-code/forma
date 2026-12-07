'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useStanjeSinkronizacije, type StanjeSinkronizacije } from '@/lib/sync';
import { Odjava } from '@/lib/Odjava';

// Cetiri najcesca odredista idu u donju traku na telefonu, ostalo pod "Više".
// Na sirem ekranu sve stoji u jednom redu ispod naslova.
const GLAVNE = [
  { href: '/', label: 'Danas' },
  { href: '/treniraj', label: 'Trening' },
  { href: '/hrana', label: 'Hrana' },
  { href: '/checkin', label: 'Check-in' },
];

const OSTALE = [
  { href: '/kardio', label: 'Kardio' },
  { href: '/kalendar', label: 'Kalendar' },
  { href: '/izvjestaj', label: 'Izvještaj' },
  { href: '/profil', label: 'Profil' },
];

const aktivna = (put: string, href: string) => (href === '/' ? put === '/' : put === href || put.startsWith(`${href}/`));

export function opisStanja(s: StanjeSinkronizacije): string {
  if (s.odbijeno > 0) return s.odbijeno === 1 ? '1 dan nije spremljen' : `${s.odbijeno} dana nije spremljeno`;
  if (s.ceka > 0) return s.mreza ? `šaljem ${s.ceka}` : `bez mreže, čeka ${s.ceka}`;
  if (!s.mreza) return 'bez mreže';
  return s.racun ? 'spremljeno' : 'samo na uređaju';
}

export function Nav() {
  const put = usePathname() ?? '/';
  const stanje = useStanjeSinkronizacije();
  const [vise, setVise] = useState(false);
  const ploca = useRef<HTMLDivElement>(null);
  const gumbVise = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!vise) return;
    const naTipku = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setVise(false);
        gumbVise.current?.focus();
      }
    };
    const naKlik = (e: MouseEvent) => {
      const meta = e.target as Node;
      if (!ploca.current?.contains(meta) && !gumbVise.current?.contains(meta)) setVise(false);
    };
    document.addEventListener('keydown', naTipku);
    document.addEventListener('mousedown', naKlik);
    return () => {
      document.removeEventListener('keydown', naTipku);
      document.removeEventListener('mousedown', naKlik);
    };
  }, [vise]);

  const naOstaloj = OSTALE.some((v) => aktivna(put, v.href));

  return (
    <>
      <a
        href="#sadrzaj"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-paper focus:px-3 focus:py-2"
      >
        Preskoči na sadržaj
      </a>

      <header className="bez-ispisa border-b border-line pb-3">
        <div className="flex min-h-11 items-center justify-between gap-4">
          <a href="/" className="text-xl font-semibold tracking-tight">
            Forma
          </a>
          <p className="text-sm text-muted" aria-live="polite">
            {opisStanja(stanje)}
          </p>
        </div>

        <nav aria-label="Glavna" className="hidden md:block">
          <ul className="flex flex-wrap gap-x-6">
            {[...GLAVNE, ...OSTALE].map((v) => (
              <li key={v.href}>
                <a
                  href={v.href}
                  aria-current={aktivna(put, v.href) ? 'page' : undefined}
                  className={
                    aktivna(put, v.href)
                      ? 'inline-flex min-h-11 items-center text-ink underline decoration-2 underline-offset-8'
                      : 'inline-flex min-h-11 items-center text-muted hover:text-ink'
                  }
                >
                  {v.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <nav
        aria-label="Glavna"
        className="bez-ispisa fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {vise ? (
          <div ref={ploca} id="vise-ploca" className="border-b border-line bg-paper px-5 py-2">
            <ul>
              {OSTALE.map((v) => (
                <li key={v.href}>
                  <a
                    href={v.href}
                    aria-current={aktivna(put, v.href) ? 'page' : undefined}
                    className={`flex min-h-12 items-center text-base ${aktivna(put, v.href) ? 'font-semibold text-ink' : 'text-ink'}`}
                  >
                    {v.label}
                  </a>
                </li>
              ))}
              <li className="border-t border-line py-2">
                <Odjava className="flex min-h-12 w-full items-center text-left text-base text-muted" />
              </li>
            </ul>
          </div>
        ) : null}

        <ul className="grid grid-cols-5">
          {GLAVNE.map((v) => (
            <li key={v.href}>
              <a
                href={v.href}
                aria-current={aktivna(put, v.href) ? 'page' : undefined}
                className={`flex min-h-14 flex-col items-center justify-center border-t-2 text-sm ${
                  aktivna(put, v.href) ? 'border-ink font-semibold text-ink' : 'border-transparent text-muted'
                }`}
              >
                {v.label}
              </a>
            </li>
          ))}
          <li>
            <button
              ref={gumbVise}
              type="button"
              aria-expanded={vise}
              aria-controls="vise-ploca"
              onClick={() => setVise(!vise)}
              className={`flex min-h-14 w-full flex-col items-center justify-center border-t-2 text-sm ${
                naOstaloj || vise ? 'border-ink font-semibold text-ink' : 'border-transparent text-muted'
              }`}
            >
              Više
            </button>
          </li>
        </ul>
      </nav>

      <span id="sadrzaj" tabIndex={-1} className="sr-only">
        Sadržaj
      </span>
    </>
  );
}
