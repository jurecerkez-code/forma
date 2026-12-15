// Slike za README, snimljene iz demoa: telefoni i naslovna, svijetla i tamna.
//
//   npx playwright install chromium   (jednom)
//   npm run slike
//
// Podaci su izmisljeni (tools/demo-podaci.mjs), pa u repo ne ulazi nista osobno.
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { pokreniDemo } from './demo.mjs';

const IZLAZ = join('docs', 'images');
const EKRANI = [
  { ime: 'danas', ruta: '/' },
  { ime: 'trening', ruta: '/treniraj' },
  { ime: 'hrana', ruta: '/hrana' },
  { ime: 'izvjestaj', ruta: '/izvjestaj?mjesec=prosli' },
  { ime: 'napredak', ruta: '/izvjestaj?mjesec=prosli', sidro: '#izvjestaj-napredak' },
];
const TEMA = {
  light: { naslov: '#1d1d1f', opis: '#6e6e73', rub: '#d2d2d7', sjena: 'rgb(0 0 0 / .16)', pozadina: 'linear-gradient(160deg, #ffffff, #e9ebf1)' },
  dark: { naslov: '#f5f5f7', opis: '#a1a1a6', rub: '#48484a', sjena: 'rgb(0 0 0 / .6)', pozadina: 'linear-gradient(160deg, #1c1c1e, #000000)' },
};

const data = (b, tip = 'image/png') => `data:${tip};base64,${b.toString('base64')}`;
const FONT = "-apple-system, BlinkMacSystemFont, 'SF Pro Display', system-ui, 'Segoe UI', Roboto, sans-serif";

const telefon = (slika, t, sirina) =>
  `<img src="${slika}" style="display:block;width:${sirina}px;border-radius:${sirina * 0.11}px;border:${sirina * 0.022}px solid #0b0b0c;outline:1px solid ${t.rub};box-shadow:0 ${sirina * 0.06}px ${sirina * 0.14}px ${t.sjena}">`;

mkdirSync(IZLAZ, { recursive: true });
console.log('Gradim demo, oko minute...');
const demo = await pokreniDemo();
const preglednik = await chromium.launch({
  args: ['--lang=hr-HR'],
  env: { ...process.env, LANGUAGE: 'hr' },
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
});

try {
  for (const [tema, t] of Object.entries(TEMA)) {
    const ctx = await preglednik.newContext({
      viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'hr-HR', timezoneId: 'Europe/Berlin', colorScheme: tema, reducedMotion: 'reduce',
    });
    const str = await ctx.newPage();
    await str.goto(demo.url, { waitUntil: 'networkidle' });
    await str.evaluate(() => localStorage.setItem('forma:program', 'jurin'));

    const snimke = {};
    for (const { ime, ruta, sidro } of EKRANI) {
      await str.goto(`http://localhost:${demo.port}${ruta}`, { waitUntil: 'networkidle' });
      if (sidro) await str.locator(sidro).evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 60));
      await str.waitForTimeout(500);
      snimke[ime] = data(await str.screenshot());
    }

    const platno = await preglednik.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
    for (const { ime } of EKRANI) {
      await platno.setContent(`<body style="margin:0;background:transparent"><div id="t" style="display:inline-block;padding:20px 28px 52px">${telefon(snimke[ime], t, 360)}</div>`);
      await platno.locator('#t').screenshot({ path: join(IZLAZ, `${ime}-${tema}.png`), omitBackground: true });
    }

    const ikona = data(readFileSync(join('public', 'ikone', '512.png')));
    await platno.setContent(`
      <body style="margin:0;background:transparent;font-family:${FONT}">
      <div id="h" style="position:relative;width:1600px;height:800px;overflow:hidden;border-radius:36px;background:${t.pozadina}">
        <div style="position:absolute;left:84px;top:204px;width:560px">
          <img src="${ikona}" width="104" height="104" style="display:block;border-radius:24px">
          <div style="margin-top:34px;font-size:118px;line-height:1;font-weight:700;letter-spacing:-.04em;color:${t.naslov}">Forma</div>
          <div style="margin-top:26px;font-size:32px;line-height:1.38;color:${t.opis}">Trening, hrana i san na jednom mjestu. Na kraju mjeseca vidiš koje vježbe rastu i što ispraviti.</div>
        </div>
        <div style="position:absolute;left:690px;top:130px">${telefon(snimke.trening, t, 256)}</div>
        <div style="position:absolute;left:1286px;top:130px">${telefon(snimke.napredak, t, 256)}</div>
        <div style="position:absolute;left:970px;top:76px">${telefon(snimke.danas, t, 292)}</div>
      </div>`);
    await platno.locator('#h').screenshot({ path: join(IZLAZ, `hero-${tema}.png`), omitBackground: true });
    await platno.close();
    await ctx.close();
    console.log(`${tema}: naslovna i ${EKRANI.length} ekrana`);
  }
} finally {
  await preglednik.close();
  demo.stop();
}
