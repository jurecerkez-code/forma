'use client';

import { usePathname } from 'next/navigation';

const VEZE = [
  { href: '/', label: 'Danas' },
  { href: '/treniraj', label: 'Trening' },
  { href: '/kalendar', label: 'Kalendar' },
  { href: '/checkin', label: 'Check-in' },
  { href: '/hrana', label: 'Hrana' },
  { href: '/ljudi', label: 'Ljudi' },
];

export function Nav() {
  const put = usePathname();

  return (
    <header className="flex flex-col gap-2 border-b border-line pb-3 sm:flex-row sm:items-baseline sm:justify-between">
      <a href="/" className="text-xl font-semibold tracking-tight">
        Forma
      </a>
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
