// Forma s izmisljenim podacima, bez racuna, kljuceva i prave baze.
//
//   npm run demo
//
// Digne lazni Supabase i pravi build, pa ispise adresu koja te odmah prijavi.
// Sve zivi u memoriji i nestane s Ctrl+C.
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const KORIJEN = join(dirname(fileURLToPath(import.meta.url)), '..');
const NEXT = join(KORIJEN, 'node_modules', 'next', 'dist', 'bin', 'next');

async function cekaj(url, proces, ime) {
  for (let i = 0; i < 120; i++) {
    if (proces.exitCode !== null) throw new Error(`${ime} se ugasio. Je li port slobodan?`);
    const ok = await fetch(url, { redirect: 'manual' }).then((r) => r.status < 500, () => false);
    if (ok) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`${ime} se nije javio u minuti.`);
}

export async function pokreniDemo({ port = 3100, lazniPort = 54329 } = {}) {
  const env = {
    ...process.env,
    LAZNI_PORT: String(lazniPort),
    NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${lazniPort}`,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: 'demo',
    SUPABASE_SCHEMA: 'forma',
    // Opis obroka odgovara lazni model, pa demo ne trosi niciji kljuc.
    NEBIUS_API_KEY: 'demo',
    NEBIUS_URL: `http://127.0.0.1:${lazniPort}/nebius/v1`,
  };
  const node = (args, stdio) => spawn(process.execPath, args, { cwd: KORIJEN, env, stdio });

  await new Promise((gotovo, greska) => {
    node([join('tools', 'kopiraj-zxing.mjs')], 'ignore').on('exit', () =>
      node([NEXT, 'build'], ['ignore', 'ignore', 'inherit']).on('exit', (kod) => (kod ? greska(new Error('Build nije prošao.')) : gotovo())),
    );
  });

  const lazni = node([join('tools', 'lazni-supabase.mjs')], 'ignore');
  const app = node([NEXT, 'start', '-p', String(port)], 'ignore');
  const stop = () => {
    lazni.kill();
    app.kill();
  };
  try {
    await cekaj(`http://127.0.0.1:${lazniPort}/__dani`, lazni, 'Lažni Supabase');
    await cekaj(`http://127.0.0.1:${port}/login`, app, 'Forma');
  } catch (e) {
    stop();
    throw e;
  }
  return { url: `http://localhost:${lazniPort}/__demo?u=http://localhost:${port}`, port, stop };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log('Gradim Formu, oko minute...');
  try {
    const demo = await pokreniDemo();
    console.log(`\n  Forma demo:  ${demo.url}\n\n  Podaci su izmišljeni i žive samo dok ovo radi. Ctrl+C gasi.\n`);
    const kraj = () => {
      demo.stop();
      process.exit(0);
    };
    process.on('SIGINT', kraj);
    process.on('SIGTERM', kraj);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
