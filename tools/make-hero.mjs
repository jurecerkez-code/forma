import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const fontDir = join(homedir(), 'AppData', 'Local', 'hermes', 'assets', 'fontkit', 'woff2');
const outDir = join(root, 'docs', 'images');
mkdirSync(outDir, { recursive: true });

const font = (file) => `data:font/woff2;base64,${readFileSync(join(fontDir, file)).toString('base64')}`;
const switzer400 = font('switzer-400.woff2');
const switzer600 = font('switzer-600.woff2');

// Real output of src/domain/regimes.ts for: male 28, 180 cm, 80 kg, moderate, 4 training days.
const week = [
  { day: 'pon', type: 'T', kcal: 2398 },
  { day: 'uto', type: 'O', kcal: 1983 },
  { day: 'sri', type: 'T', kcal: 2398 },
  { day: 'cet', type: 'O', kcal: 1983 },
  { day: 'pet', type: 'T', kcal: 2398 },
  { day: 'sub', type: 'O', kcal: 1983 },
  { day: 'ned', type: 'T', kcal: 2398 },
];
const peak = Math.max(...week.map((d) => d.kcal));
const average = Math.round(week.reduce((sum, d) => sum + d.kcal, 0) / week.length);

const rows = [
  { label: 'Energija', value: '2398', unit: 'kcal', ri: 2000 },
  { label: 'Proteini', value: '176', unit: 'g', ri: 50 },
  { label: 'Ugljikohidrati', value: '180', unit: 'g', ri: 260 },
  { label: 'Masti', value: '108', unit: 'g', ri: 70 },
];

const bar = (d) => `
    <div class="day">
      <div class="kcal">${d.kcal}</div>
      <div class="bar ${d.type === 'T' ? 'train' : 'rest'}" style="height:${Math.round((d.kcal / peak) * 112)}px"></div>
      <div class="name">${d.day}</div>
    </div>`;

const html = `<!doctype html>
<html lang="hr"><meta charset="utf-8">
<style>
  @font-face { font-family: Switzer; font-weight: 400; src: url(${switzer400}) format('woff2'); }
  @font-face { font-family: Switzer; font-weight: 600; src: url(${switzer600}) format('woff2'); }
  :root {
    --paper: #f7f5f0;
    --ink: #14130f;
    --muted: #5d584d;
    --line: #d6cfc0;
  }
  * { box-sizing: border-box; margin: 0; }
  html, body { width: 2000px; height: 1040px; overflow: hidden; }
  body {
    background: var(--paper);
    color: var(--ink);
    font-family: Switzer, sans-serif;
    padding: 88px 92px;
    display: grid;
    grid-template-columns: 1fr 660px;
    gap: 80px;
    align-items: center;
  }
  h1 {
    font-size: 138px;
    font-weight: 600;
    letter-spacing: -0.05em;
    line-height: 0.84;
  }
  .tagline { font-size: 30px; line-height: 1.42; color: var(--muted); margin-top: 28px; max-width: 560px; }
  .rule { height: 1px; background: var(--line); margin: 40px 0 28px; max-width: 500px; }
  .week { display: flex; gap: 10px; align-items: flex-end; }
  .day { width: 58px; text-align: center; }
  .kcal { font-size: 16px; color: var(--muted); font-variant-numeric: tabular-nums; margin-bottom: 7px; }
  .bar { border-radius: 2px 2px 0 0; }
  .bar.train { background: var(--ink); }
  .bar.rest { border: 1px solid var(--line); }
  .name { font-size: 16px; color: var(--muted); margin-top: 9px; }
  .avg { font-size: 21px; color: var(--muted); margin-top: 24px; max-width: 540px; line-height: 1.4; }
  .avg b { color: var(--ink); font-weight: 600; }
  .decl {
    background: #fffdf8;
    border: 1px solid var(--line);
    border-top: 6px solid var(--ink);
    padding: 34px 40px 30px;
  }
  .decl-head { margin-bottom: 22px; }
  .decl-head h2 { font-size: 27px; font-weight: 600; letter-spacing: -0.01em; }
  .decl-head span { display: block; font-size: 20px; color: var(--muted); margin-top: 6px; }
  .row { display: grid; grid-template-columns: 1fr auto 96px; align-items: baseline; gap: 14px; padding: 15px 0; border-top: 1px solid var(--line); }
  .row:first-of-type { border-top: 0; }
  .row .label { font-size: 27px; }
  .row .value { font-size: 36px; font-weight: 600; font-variant-numeric: tabular-nums; text-align: right; }
  .row .value small { font-size: 19px; font-weight: 400; color: var(--muted); margin-left: 6px; }
  .row .pct { font-size: 18px; color: var(--muted); text-align: right; font-variant-numeric: tabular-nums; }
  .row.big .label { font-size: 27px; }
  .row.big .value { font-size: 56px; letter-spacing: -0.02em; }
  .foot { font-size: 19px; color: var(--muted); border-top: 1px solid var(--line); padding-top: 20px; line-height: 1.4; }
</style>
<div>
  <h1>Forma</h1>
  <div class="tagline">Kalorije, makro i mikro nutrijenti, trening i progresija. Bez trenera i bez pretplate.</div>
  <div class="rule"></div>
  <div class="week">${week.map(bar).join('')}</div>
  <div class="avg">Tjedan: <b>${average} kcal</b> prosječno. Dan treninga nosi više, dan odmora vraća razliku.</div>
</div>
<div class="decl">
  <div class="decl-head">
    <h2>Deklaracija, dan treninga</h2>
    <span>cut, 4 treninga tjedno, 80 kg</span>
  </div>
  ${rows
    .map(
      (r, i) => `
  <div class="row${i === 0 ? ' big' : ''}">
    <div class="label">${r.label}</div>
    <div class="value">${r.value}<small>${r.unit}</small></div>
    <div class="pct">${Math.round((Number(r.value) / r.ri) * 100)}% RI</div>
  </div>`,
    )
    .join('')}
  <div class="foot">36 nutrijenata se prati. Referentne vrijednosti iz Uredbe EU 1169/2011.</div>
</div>
</html>`;

writeFileSync(join(outDir, 'hero.html'), html);

const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const png = join(outDir, 'hero.png');
execFileSync(chrome, [
  '--headless=new',
  '--disable-gpu',
  '--hide-scrollbars',
  '--force-device-scale-factor=1',
  '--window-size=2000,1040',
  `--screenshot=${png}`,
  pathToFileURL(join(outDir, 'hero.html')).href,
], { stdio: 'inherit' });

console.log(`wrote ${png}`);
