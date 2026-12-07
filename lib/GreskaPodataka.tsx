/**
 * Kad baza vrati gresku, ekran to kaze umjesto da prikaze prazno kao da podataka nema.
 * Greska ide i u log servera, da se vidi u Vercelu.
 */
export function GreskaPodataka({ greske }: { greske: ({ message: string } | null | undefined)[] }) {
  const prave = greske.filter((g): g is { message: string } => !!g);
  if (!prave.length) return null;
  for (const g of prave) console.error('forma: upit nije prosao', g.message);
  return (
    <p role="alert" className="kartica text-[0.9375rem]">
      Dio podataka se trenutno ne može učitati, pa ovaj prikaz nije potpun. Osvježi stranicu za minutu. Ako se ponavlja,
      provjeri je li pokrenuta zadnja migracija baze.
    </p>
  );
}
