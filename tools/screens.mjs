// Snima ekrane s produkcije u docs/images, s pravim podacima.
//
// Treba spremljenu sesiju (Playwright storageState), jer su ekrani iza prijave.
// Kako do nje: u Chromeu se prijavi na Formu, otvori DevTools > Application > Cookies,
// ili pokreni `npx playwright open https://forma-five-beryl.vercel.app`, prijavi se i
// spremi stanje. Putanju daj kroz FORMA_STATE.
//
//   FORMA_STATE=~/.forma-state.json node tools/screens.mjs
//   FORMA_STATE=... node tools/screens.mjs --out .shots --base http://localhost:3000
//
// E-mail se maskira prije snimke, da u repo ne uđe ništa osobno.

import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const arg = (ime, podrazumijevano) => {
  const i = process.argv.indexOf(`--${ime}`);
  return i > -1 ? process.argv[i + 1] : podrazumijevano;
};

const base = arg('base', 'https://forma-five-beryl.vercel.app');
const out = arg('out', join('docs', 'images'));
const state = (process.env.FORMA_STATE ?? '').replace(/^~/, homedir());

if (!state) {
  console.error('Nema FORMA_STATE. Bez sesije ekrani vraćaju prijavu, ne podatke.');
  process.exit(1);
}

mkdirSync(out, { recursive: true });

const maskirajMail = () => {
  const obilazak = (cvor) => {
    if (cvor.nodeType === 3 && cvor.nodeValue?.includes('@')) {
      cvor.nodeValue = cvor.nodeValue.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+/g, 'jure@privatno');
    }
    cvor.childNodes?.forEach(obilazak);
  };
  obilazak(document.body);
};

const ekrani = [
  { ruta: '/', ime: 'danas-fitbit.png', puna: true },
  { ruta: '/kardio', ime: 'kardio.png', visina: 1150 },
  { ruta: '/profil', ime: 'profil.png', puna: true },
];

const browser = await chromium.launch();
const ctx = await browser.newContext({
  storageState: state,
  viewport: { width: 1440, height: 1000 },
  deviceScaleFactor: 1,
  locale: 'hr-HR',
  timezoneId: 'Europe/Berlin',
  colorScheme: 'light',
});
const stranica = await ctx.newPage();

for (const { ruta, ime, puna, visina } of ekrani) {
  await stranica.goto(base + ruta, { waitUntil: 'networkidle', timeout: 90000 });
  await stranica.evaluate(maskirajMail);
  await stranica.waitForTimeout(600);
  const putanja = join(out, ime);
  await stranica.screenshot(puna ? { path: putanja, fullPage: true } : { path: putanja, clip: { x: 0, y: 0, width: 1440, height: visina } });
  console.log(ime, ruta);
}

await browser.close();
