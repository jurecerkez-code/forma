'use client';

import { useJezik } from '@/lib/i18n/Jezik';
import { poruke } from '@/lib/i18n/poruke';

export default function Greska({ reset }: { error: Error; reset: () => void }) {
  const t = poruke(useJezik()).greskaEkrana;
  return (
    <main className="stranica max-w-md justify-center">
      <h1 className="naslov">{t.stranicaNaslov}</h1>
      <p className="mt-3 text-[1.0625rem] text-muted">{t.stranicaOpis}</p>
      <div className="mt-6 flex items-baseline gap-4">
        <button
          onClick={reset}
          type="button"
          className="gumb-glavni"
        >
          {t.ponovno}
        </button>
        <a href="/" className="veza">
          {t.naDanas}
        </a>
      </div>
    </main>
  );
}
