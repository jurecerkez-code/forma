/**
 * AI placa vlasnik kljuca, pa ga AI_KORISNICI (emailovi odvojeni zarezom) moze
 * ograniciti na obitelj. Bez te varijable smije svaki prijavljeni korisnik.
 */
export function smijeAi(email: string | null | undefined): boolean {
  const popis = (process.env.AI_KORISNICI ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return !popis.length || (!!email && popis.includes(email.toLowerCase()));
}


/** Je li "Pitaj AI" ukljucen za ovog korisnika: kljuc postoji i korisnik smije. */
export function aiDostupan(email: string | null | undefined): boolean {
  return !!process.env.ANTHROPIC_API_KEY && smijeAi(email);
}
