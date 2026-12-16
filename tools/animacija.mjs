// Kratka animacija za README: Danas, trening, obrok recenicom i izvjestaj, iz demoa.
//
//   npx playwright install chromium   (jednom)
//   npm run animacija                 (treba ffmpeg)
//
// Podaci su izmisljeni (tools/demo-podaci.mjs), pa u repo ne ulazi nista osobno.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { pokreniDemo } from './demo.mjs';

const SIRINA = 390;
const VISINA = 780;
// Pozadina GitHuba, da se rubovi telefona ne vide kao pravokutnik.
const POZADINA = { light: '#ffffff', dark: '#0d1117' };
const OBROK = '50 g zobenih, banana i 300 ml mlijeka';

/** Paleta GIF-a zaokruzi boje; pozadina mora biti tocno GitHubova, inace se vidi okvir. */
function popraviPozadinu(putanja, boja) {
  const gif = readFileSync(putanja);
  const cilj = [1, 3, 5].map((i) => parseInt(boja.slice(i, i + 2), 16));
  const bojaPalete = (i) => [0, 1, 2].map((k) => gif[13 + i * 3 + k]);
  const udaljenost = (i) => bojaPalete(i).reduce((z, v, k) => z + (v - cilj[k]) ** 2, 0);
  const broj = 2 ** ((gif[10] & 7) + 1);
  let najblize = 0;
  for (let i = 1; i < broj; i++) if (udaljenost(i) < udaljenost(najblize)) najblize = i;
  cilj.forEach((v, k) => (gif[13 + najblize * 3 + k] = v));
  writeFileSync(putanja, gif);
}

async function snimi(preglednik, demo, tema) {
  const ctx = await preglednik.newContext({
    viewport: { width: SIRINA, height: VISINA }, locale: 'hr-HR', timezoneId: 'Europe/Berlin', colorScheme: tema, hasTouch: true, isMobile: true,
  });
  const str = await ctx.newPage();
  const kadrovi = [];
  // Svaki kadar traje koliko treba: mirni ekran je jedna slika, a ne sto istih.
  const kadar = async (ms) => kadrovi.push({ slika: await str.screenshot(), ms });
  const pokret = async (n, ms = 70) => {
    for (let i = 0; i < n; i++) await kadar(ms);
  };
  const klizi = async (px, n = 8) => {
    const od = await str.evaluate(() => window.scrollY);
    for (let i = 1; i <= n; i++) {
      const u = 1 - (1 - i / n) ** 3;
      await str.evaluate((y) => window.scrollTo(0, y), od + px * u);
      await kadar(60);
    }
  };
  const otvori = async (ruta) => {
    await str.goto(`http://localhost:${demo.port}${ruta}`, { waitUntil: 'networkidle' });
    await str.waitForTimeout(300);
  };
  const doVrha = (lokator, odmak = 90) => lokator.evaluate((e, o) => e.getBoundingClientRect().top - o, odmak);

  await str.goto(demo.url, { waitUntil: 'networkidle' });
  await str.evaluate(() => localStorage.setItem('forma:program', 'jurin'));

  await otvori('/');
  await kadar(1500);
  await klizi(420);
  await kadar(1100);

  await otvori('/treniraj');
  await kadar(1100);
  const vjezba = str.getByRole('list', { name: 'Vježbe' }).locator(':scope > li').first().getByRole('button').first();
  await klizi(await doVrha(vjezba, 40), 6);
  await vjezba.click();
  await pokret(4);
  await kadar(500);
  await klizi(await doVrha(str.getByLabel('Set 1, kilogrami'), 260), 9);
  await kadar(800);
  await str.getByLabel('Set 1 gotov').click();
  await pokret(5);
  await kadar(1300);

  await otvori('/hrana');
  const opis = str.getByLabel('Opiši što si jeo');
  await klizi(await doVrha(opis, 120), 7);
  await kadar(400);
  await opis.focus();
  for (let i = 4; i <= OBROK.length + 3; i += 4) {
    await opis.fill(OBROK.slice(0, i));
    await kadar(70);
  }
  await kadar(500);
  await str.getByRole('button', { name: 'Prepoznaj' }).click();
  await pokret(2);
  await kadar(900);
  await klizi(240, 6);
  await kadar(1500);

  await otvori('/izvjestaj?mjesec=prosli');
  await klizi(await doVrha(str.locator('#izvjestaj-napredak'), 60), 9);
  await kadar(2400);
  await ctx.close();
  return kadrovi;
}

const demo = await pokreniDemo();
const preglednik = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
try {
  for (const tema of ['light', 'dark']) {
    const mapa = mkdtempSync(join(tmpdir(), 'forma-'));
    const kadrovi = await snimi(preglednik, demo, tema);
    const platno = await preglednik.newPage({ viewport: { width: 372, height: 730 } });
    const popis = [];
    for (const [i, { slika, ms }] of kadrovi.entries()) {
      await platno.setContent(
        `<body style="margin:0;background:${POZADINA[tema]};display:grid;place-items:center;height:100vh"><img src="data:image/png;base64,${slika.toString('base64')}" style="width:340px;box-sizing:border-box;border:7px solid #0b0b0c;outline:1px solid ${tema === 'dark' ? '#48484a' : '#d2d2d7'};border-radius:40px">`,
      );
      const ime = `${String(i).padStart(3, '0')}.png`;
      writeFileSync(join(mapa, ime), await platno.screenshot());
      popis.push(`file '${ime}'\nduration ${ms / 1000}`);
    }
    await platno.close();
    // Zadnji kadar se ponovi jer ffmpeg inace zanemari njegovo trajanje.
    popis.push(`file '${String(kadrovi.length - 1).padStart(3, '0')}.png'`);
    writeFileSync(join(mapa, 'popis.txt'), popis.join('\n'));
    const izlaz = join(process.cwd(), 'docs', 'images', `forma-${tema}.gif`);
    execFileSync('ffmpeg', [
      '-y', '-loglevel', 'error', '-f', 'concat', '-i', 'popis.txt', '-fps_mode', 'vfr',
      '-vf', 'split[a][b];[a]palettegen=max_colors=160:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle', '-loop', '0', izlaz,
    ], { cwd: mapa, stdio: 'inherit' });
    popraviPozadinu(izlaz, POZADINA[tema]);
    rmSync(mapa, { recursive: true, force: true });
    console.log(`${tema}: ${kadrovi.length} kadrova, ${(kadrovi.reduce((s, k) => s + k.ms, 0) / 1000).toFixed(1)} s`);
  }
} finally {
  await preglednik.close();
  demo.stop();
}
