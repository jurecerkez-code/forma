// Graf razvoja za README: broj testova po verziji, svijetla i tamna slika.
//
//   npm run razvoj
//
// Podaci su u docs/verzije.json. SVG se slaze rucno, bez biblioteke za grafove.
import { readFileSync, writeFileSync } from 'node:fs';

const verzije = JSON.parse(readFileSync('docs/verzije.json', 'utf8'));
const TEMA = {
  light: { tekst: '#1f2328', tiho: '#59636e', crta: '#d1d9e0', stupac: '#005ccc' },
  dark: { tekst: '#f0f6fc', tiho: '#9198a1', crta: '#3d444d', stupac: '#3d9bff' },
};
const S = { sirina: 880, visina: 360, lijevo: 8, vrh: 76, dno: 312 };
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";

const max = Math.max(...verzije.map((v) => v.testova));
const korak = (S.sirina - 2 * S.lijevo) / verzije.length;
const sirinaStupca = 44;
const prva = verzije[0];
const zadnja = verzije.at(-1);

for (const [tema, t] of Object.entries(TEMA)) {
  const stupci = verzije
    .map((v, i) => {
      const x = S.lijevo + i * korak + (korak - sirinaStupca) / 2;
      const h = (v.testova / max) * (S.dno - S.vrh - 26);
      const y = S.dno - h;
      const sredina = x + sirinaStupca / 2;
      return `  <path d="M${x} ${S.dno}V${y + 5}q0-5 5-5h${sirinaStupca - 10}q5 0 5 5V${S.dno}z" fill="${t.stupac}"/>
  <text x="${sredina}" y="${y - 9}" text-anchor="middle" font-size="20" font-weight="600" fill="${t.tekst}">${v.testova}</text>
  <text x="${sredina}" y="${S.dno + 30}" text-anchor="middle" font-size="19" fill="${t.tiho}">${v.verzija}</text>`;
    })
    .join('\n');
  const opis = `Broj testova po verziji, od ${prva.testova} u verziji ${prva.verzija} do ${zadnja.testova} u verziji ${zadnja.verzija}`;
  writeFileSync(
    `docs/images/razvoj-${tema}.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S.sirina} ${S.visina}" role="img" aria-label="${opis}" font-family="${FONT}">
  <title>${opis}</title>
  <text x="${S.lijevo}" y="30" font-size="24" font-weight="700" fill="${t.tekst}">Automatski testovi po verziji</text>
  <path d="M${S.lijevo} ${S.dno}H${S.sirina - S.lijevo}" stroke="${t.crta}" stroke-width="1.5"/>
${stupci}
</svg>
`,
  );
}
console.log(`Graf: ${verzije.length} verzija, zadnja ${zadnja.verzija} s ${zadnja.testova} testova.`);
