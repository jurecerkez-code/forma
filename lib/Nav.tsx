'use client';

import { usePathname } from 'next/navigation';
import { useStanjeSinkronizacije } from '@/lib/sync';

const VEZE = [
  { href: '/', label: 'Danas' },
  { href: '/treniraj', label: 'Trening' },
  { href: '/kalendar', label: 'Kalendar' },
  { href: '/checkin', label: 'Check-in' },
  { href: '/hrana', label: 'Hrana' },
  { href: '/profil', label: 'Profil' },
  { href: '/ljudi', label: 'Ljudi' },
];

export function Nav() {
  const put = usePathname();
  const { ceka, racun } = useStanjeSinkronizacije();
  const stanje = ceka > 0 ? `ceka mrezu (${ceka})` : racun ? 'na racunu' : 'samo ovaj uredaj';

  return (
    <header className="flex flex-col gap-2 border-b border-line pb-3 sm:flex-row sm:items-baseline sm:justify-between">
      <div className="flex items-baseline justify-between sm:justify-start sm:gap-3">
        <a href="/" className="text-xl font-semibold tracking-tight">
          Forma
        </a>
        <span className="flex items-center gap-1.5 text-xs text-muted" title={stanje}>
          <span className={ceka > 0 ? 'h-1.5 w-1.5 rounded-full bg-ink' : racun ? 'h-1.5 w-1.5 rounded-full bg-ink/40' : 'h-1.5 w-1.5 rounded-full bg-ink/15'} />
          {stanje}
        </span>
      </div>
      <nav className="flex gap-4 overflow-x-auto text-sm">
        {VEZE.map((v) => (
          <a
            key={v.href}
            href={v.href}
            className={put === v.href ? 'whitespace-nowrap text-ink underline' : 'whitespace-nowrap text-muted'}
          >
            {v.label}
          </a>
        ))}
      </nav>
    </header>
  );
}
