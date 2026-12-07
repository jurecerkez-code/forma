// Kategorije podataka, kao u Apple Healthu: svaka ima svoju boju za grafove i
// tamniju za tekst. Klase su napisane cijele da ih Tailwind nadje pri buildu.

export type Kategorija = 'trening' | 'hrana' | 'san' | 'srce' | 'tijelo' | 'radnja';

export const BOJA: Record<Kategorija, { tekst: string; pozadina: string; potez: string; blijedo: string }> = {
  trening: { tekst: 'text-trening-tekst', pozadina: 'bg-trening', potez: 'stroke-trening', blijedo: 'bg-trening/15' },
  hrana: { tekst: 'text-hrana-tekst', pozadina: 'bg-hrana', potez: 'stroke-hrana', blijedo: 'bg-hrana/15' },
  san: { tekst: 'text-san-tekst', pozadina: 'bg-san', potez: 'stroke-san', blijedo: 'bg-san/15' },
  srce: { tekst: 'text-srce-tekst', pozadina: 'bg-srce', potez: 'stroke-srce', blijedo: 'bg-srce/15' },
  tijelo: { tekst: 'text-tijelo-tekst', pozadina: 'bg-tijelo', potez: 'stroke-tijelo', blijedo: 'bg-tijelo/15' },
  radnja: { tekst: 'text-acc', pozadina: 'bg-acc-fill', potez: 'stroke-acc', blijedo: 'bg-acc-fill/15' },
};

/** Zone pulsa od lakse prema tezoj: siva, narancasta, crvena, tamnocrvena. Isto na Danas i Kardiju. */
export const BOJA_ZONE: Record<string, string> = {
  lako: 'bg-edge/40',
  umereno: 'bg-trening',
  jako: 'bg-srce',
  vrh: 'bg-srce-tekst',
};
