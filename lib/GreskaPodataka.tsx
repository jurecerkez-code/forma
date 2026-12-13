import { prijevod } from '@/lib/i18n/server';

/**
 * Kad baza vrati gresku, ekran to kaze umjesto da prikaze prazno kao da podataka nema.
 * Greska ide i u log servera, da se vidi u Vercelu.
 */
export async function GreskaPodataka({ greske }: { greske: ({ message: string } | null | undefined)[] }) {
  const prave = greske.filter((g): g is { message: string } => !!g);
  if (!prave.length) return null;
  for (const g of prave) console.error('forma: upit nije prosao', g.message);
  const { t } = await prijevod();
  return (
    <p role="alert" className="kartica text-[0.9375rem]">
      {t.greskaEkrana.podaciNepotpuni}
    </p>
  );
}
