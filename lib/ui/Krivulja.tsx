import { BOJA, type Kategorija } from './boje';
import { cn } from './cn';

/**
 * Mala krivulja zadnjih dana uz brojku, bez osi. Dan bez podatka je rupa u
 * crti, ne nula. Zadnja tocka je naglasena jer je to brojka iznad. Oznaka je
 * obavezna: citac ekrana dobije sazetak, ne sliku.
 */
export function Krivulja({
  vrijednosti,
  oznaka,
  kategorija = 'radnja',
  visina = 36,
  className,
}: {
  vrijednosti: (number | null)[];
  oznaka: string;
  kategorija?: Kategorija;
  visina?: number;
  className?: string;
}) {
  const ima = vrijednosti.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  if (ima.length < 2) return null;

  const max = Math.max(...ima);
  const min = Math.min(...ima);
  const raspon = max - min || 1;
  const sirina = 300;
  const rub = 5;
  const x = (i: number) => rub + (i / Math.max(1, vrijednosti.length - 1)) * (sirina - 2 * rub);
  const y = (v: number) => visina - rub - ((v - min) / raspon) * (visina - 2 * rub);

  // Dijelovi crte izmedju rupa.
  const dijelovi: string[][] = [];
  let tekuci: string[] = [];
  vrijednosti.forEach((v, i) => {
    if (typeof v === 'number' && Number.isFinite(v)) tekuci.push(`${x(i).toFixed(1)},${y(v).toFixed(1)}`);
    else if (tekuci.length) {
      dijelovi.push(tekuci);
      tekuci = [];
    }
  });
  if (tekuci.length) dijelovi.push(tekuci);

  const zadnjiIndeks = vrijednosti.length - 1 - [...vrijednosti].reverse().findIndex((v) => typeof v === 'number');
  const zadnja = vrijednosti[zadnjiIndeks] as number;
  const potez = BOJA[kategorija].potez;

  return (
    <svg
      viewBox={`0 0 ${sirina} ${visina}`}
      preserveAspectRatio="none"
      className={cn('w-full', className)}
      style={{ height: visina }}
      role="img"
      aria-label={oznaka}
    >
      {dijelovi.map((d, i) =>
        d.length > 1 ? (
          <polyline
            key={i}
            points={d.join(' ')}
            fill="none"
            className={potez}
            strokeWidth="2.25"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        ) : null,
      )}
      {/* Tocka je kratka crta nulte duljine s okruglim krajem, da ostane okrugla i kad se SVG razvuce. */}
      <line
        x1={x(zadnjiIndeks)}
        y1={y(zadnja)}
        x2={x(zadnjiIndeks)}
        y2={y(zadnja)}
        className={potez}
        strokeWidth="7"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
