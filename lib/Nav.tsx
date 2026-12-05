'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useStanjeSinkronizacije } from '@/lib/sync';
import { supabaseBrowser } from '@/lib/supabase/client';

const VEZE = [
  { href: '/', label: 'Danas' },
  { href: '/treniraj', label: 'Trening' },
  { href: '/hrana', label: 'Hrana' },
  { href: '/kardio', label: 'Kardio' },
  { href: '/kalendar', label: 'Kalendar' },
  { href: '/checkin', label: 'Check-in' },
  { href: '/izvjestaj', label: 'Izvještaj' },
  { href: '/nalog', label: 'Nalog' },
];

export function Nav() {
  const put = usePathname();
  const { ceka, racun } = useStanjeSinkronizacije();
  const stanje = ceka > 0 ? `čeka mrežu (${ceka})` : racun ? 'na računu' : 'samo ovaj uređaj';
  const [mail, setMail] = useState<string | null>(null);
  const [spreman, setSpreman] = useState(false);

  useEffect(() => {
    const sb = supabaseBrowser();
    sb.auth.getUser().then(({ data }) => {
      setMail(data.user?.email ?? null);
      setSpreman(true);
    });
    const { data: slusac } = sb.auth.onAuthStateChange((_e, sesija) => {
      setMail(sesija?.user?.email ?? null);
      setSpreman(true);
    });
    return () => slusac.subscription.unsubscribe();
  }, []);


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
      <nav className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
        {VEZE.map((v) => (
          <a
            key={v.href}
            href={v.href}
            className={put === v.href ? 'whitespace-nowrap text-ink underline' : 'whitespace-nowrap text-muted'}
          >
            {v.label}
          </a>
        ))}
        {spreman ? (
          mail ? (
            <form action="/auth/signout" method="post">
              <button type="submit" className="whitespace-nowrap text-muted" title={mail}>
                Odjava
              </button>
            </form>
          ) : (
            <a href="/login" className="whitespace-nowrap text-ink underline">
              Prijava
            </a>
          )
        ) : null}
      </nav>
    </header>
  );
}
