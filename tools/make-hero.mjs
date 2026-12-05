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
const satoshi400 = font('satoshi-400.woff2');
const satoshi700 = font('satoshi-700.woff2');
const boska = font('boska-400.woff2');

const macros = (p, c, f) =>
  `<div class="macros"><span><b>P</b> ${p}</span><span><b>C</b> ${c}</span><span><b>M</b> ${f}</span></div>`;

const html = `<!doctype html>
<html lang="hr"><meta charset="utf-8">
<style>
  @font-face { font-family: Satoshi; font-weight: 400; src: url(${satoshi400}) format('woff2'); }
  @font-face { font-family: Satoshi; font-weight: 700; src: url(${satoshi700}) format('woff2'); }
  @font-face { font-family: Boska; font-weight: 400; src: url(${boska}) format('woff2'); }
  :root {
    --paper: #f2eee5;
    --card: #fffdf7;
    --ink: #16150f;
    --muted: #6f6a5e;
    --line: #e0d9cb;
    --accent: #ad4a20;
    --good: #2f5d46;
  }
  * { box-sizing: border-box; margin: 0; }
  html, body { width: 2400px; height: 1000px; overflow: hidden; }
  body {
    background: var(--paper);
    color: var(--ink);
    font-family: Satoshi, sans-serif;
    padding: 84px 96px;
    display: grid;
    grid-template-columns: 760px 1fr;
    gap: 72px;
    align-items: center;
    position: relative;
  }
  body::before {
    content: "";
    position: absolute;
    inset: 0;
    background-image:
      linear-gradient(to right, rgba(22,21,15,0.045) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(22,21,15,0.045) 1px, transparent 1px);
    background-size: 96px 96px;
    pointer-events: none;
  }
  .left { position: relative; }
  .kicker {
    font-size: 26px;
    color: var(--muted);
    margin-bottom: 26px;
    padding-bottom: 22px;
    border-bottom: 1px solid var(--line);
    max-width: 520px;
  }
  h1 {
    font-family: Boska, serif;
    font-size: 168px;
    line-height: 0.9;
    letter-spacing: -0.03em;
    margin-bottom: 34px;
  }
  h1 em { font-style: italic; color: var(--accent); }
  .pitch { font-size: 40px; line-height: 1.28; color: #24221a; max-width: 660px; margin-bottom: 40px; }
  .facts { display: flex; gap: 34px; font-size: 24px; color: var(--muted); }
  .facts b { color: var(--ink); font-weight: 700; }
  .right { position: relative; display: grid; grid-template-columns: 1fr 1fr; gap: 26px; }
  .card {
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 12px;
    padding: 30px 32px;
    box-shadow: 0 1px 0 rgba(22,21,15,0.04);
  }
  .label {
    font-size: 26px;
    color: var(--muted);
    margin-bottom: 16px;
  }
  .big { font-size: 78px; font-weight: 700; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
  .unit { font-size: 30px; font-weight: 400; color: var(--muted); margin-left: 8px; }
  .macros { display: flex; gap: 22px; margin-top: 14px; font-size: 25px; font-variant-numeric: tabular-nums; color: #3a372e; }
  .macros b { color: var(--accent); font-weight: 700; }
  .row { display: flex; justify-content: space-between; font-size: 26px; padding: 11px 0; border-bottom: 1px solid var(--line); font-variant-numeric: tabular-nums; }
  .row:last-child { border-bottom: 0; }
  .row span { color: var(--muted); }
  .next { margin-top: 16px; font-size: 26px; color: var(--good); font-weight: 700; }
  .delta { font-size: 78px; font-weight: 700; color: var(--good); letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
  .note { margin-top: 14px; font-size: 24px; color: var(--muted); }
</style>
<div class="left">
  <div class="kicker">Mjeri ono što radi. Ostalo je šum.</div>
  <h1>For<em>ma</em></h1>
  <div class="pitch">Kalorije, makro i mikro nutrijenti, treninzi i progressive overload. Tri režima, šest šablona, sve u jednoj bazi.</div>
  <div class="facts"><span><b>87</b> testova</span><span><b>3</b> režima</span><span><b>6</b> šablona</span><span><b>36</b> nutrijenata</span></div>
</div>
<div class="right">
  <div class="card">
    <div class="label">Cut, dan treninga</div>
    <div class="big">2393<span class="unit">kcal</span></div>
    ${macros(176, 179, 108)}
  </div>
  <div class="card">
    <div class="label">Cut, dan odmora</div>
    <div class="big">1980<span class="unit">kcal</span></div>
    ${macros(176, 74, 109)}
  </div>
  <div class="card">
    <div class="label">Bench Press, 3 × 6-8</div>
    <div class="row"><span>80 kg × 8</span>RIR 1</div>
    <div class="row"><span>80 kg × 8</span>RIR 1</div>
    <div class="next">→ 82.5 kg × 6</div>
  </div>
  <div class="card">
    <div class="label">Mjesec, e1RM</div>
    <div class="delta">+4.0%</div>
    <div class="note">101 kg → 105 kg, napredak</div>
  </div>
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
  '--window-size=2400,1000',
  `--screenshot=${png}`,
  pathToFileURL(join(outDir, 'hero.html')).href,
], { stdio: 'inherit' });

console.log(`wrote ${png}`);
