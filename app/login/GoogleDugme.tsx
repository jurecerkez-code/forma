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
        className="w-full rounded-sm bg-ink px-5 py-3 text-base font-medium text-paper disabled:opacity-60"
      >
        {radi ? 'Prijava...' : 'Nastavi s Google računom'}
      </button>
      {greska ? <p className="mt-3 text-sm text-ink underline">{greska}</p> : null}
    </div>
  );
}
