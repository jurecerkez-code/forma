'use client';

import { Toaster } from 'sonner';
import { useJezik } from '@/lib/i18n/Jezik';
import { poruke } from '@/lib/i18n/poruke';

// Iznad donje trake na telefonu; na sirem ekranu trake nema.
const IZNAD_TRAKE = 'calc(4.25rem + env(safe-area-inset-bottom))';

/** Kratke obavijesti s mogucnosti ponistavanja. Izgled je u globals.css (.obavijest). */
export function Obavijesti() {
  const t = poruke(useJezik()).nav;
  return (
    <Toaster
      position="bottom-center"
      duration={8000}
      mobileOffset={{ bottom: IZNAD_TRAKE, left: '0.75rem', right: '0.75rem' }}
      containerAriaLabel={t.obavijesti}
      className="bez-ispisa"
      toastOptions={{ unstyled: true, classNames: { toast: 'obavijest', title: 'obavijest-tekst', actionButton: 'obavijest-radnja' } }}
    />
  );
}
