/**
 * Kamo nakon prijave. Samo putanja na istoj adresi; sve ostalo ide na Danas.
 * Provjera ide kroz URL parser jer preglednik "/\evil.com" ili "/\t/evil.com"
 * cita kao tudju adresu, a obicna provjera prefiksa to ne vidi.
 */
export function sigurnoDalje(
  trazeno: string | null | undefined,
  ishodiste: string,
): string {
  if (!trazeno || !trazeno.startsWith("/")) return "/";
  try {
    const cilj = new URL(trazeno, ishodiste);
    if (cilj.origin !== new URL(ishodiste).origin) return "/";
    return `${cilj.pathname}${cilj.search}${cilj.hash}`;
  } catch {
    return "/";
  }
}
