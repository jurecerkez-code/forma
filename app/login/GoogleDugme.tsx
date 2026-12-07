'use client';

import { useState } from 'react';
import { supabaseBrowser } from '../../lib/supabase/client';

export function GoogleDugme({ dalje }: { dalje: string }) {
  const [radi, setRadi] = useState(false);
  const [greska, setGreska] = useState<string | null>(null);

  async function prijavi() {
    setRadi(true);
    setGreska(null);
    const { error } = await supabaseBrowser().auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?dalje=${encodeURIComponent(dalje)}`,
      },
    });
    if (error) {
      setGreska(error.message);
      setRadi(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={prijavi}
        disabled={radi}
        className="gumb-glavni w-full"
      >
        {radi ? 'Otvaram Google' : 'Nastavi s Google računom'}
      </button>
      {greska ? (
        <p role="alert" className="mt-3 text-[0.9375rem] text-opasno">
          Prijava nije krenula: {greska}. Pokušaj ponovno.
        </p>
      ) : null}
    </div>
  );
}
