'use client';

import { useEffect } from 'react';

// Registrira servisnog radnika koji drži app spremljen za rad bez mreže.
export function SwRegistar() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    const t = setTimeout(() => {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Bez registracije app radi kao i dosad, samo ne i offline.
      });
    }, 600);
    return () => clearTimeout(t);
  }, []);
  return null;
}
