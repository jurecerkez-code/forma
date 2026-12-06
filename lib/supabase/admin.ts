// Samo za server: nikad ga ne uvozi iz 'use client' datoteke.
import { createClient } from '@supabase/supabase-js';

/**
 * Klijent sa service rolom, samo na serveru. Zaobilazi RLS, pa se koristi
 * samo za ono sto korisnik ne smije sam: kes proizvoda i brisanje racuna.
 * Bez kljuca vraca null i pozivatelj radi bez te mogucnosti.
 */
export function supabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const kljuc = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !kljuc) return null;
  return createClient(url, kljuc, { db: { schema: 'forma' }, auth: { persistSession: false, autoRefreshToken: false } });
}
