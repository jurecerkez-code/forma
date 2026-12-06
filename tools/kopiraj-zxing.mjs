// Skener barkoda na iPhoneu (Safari nema BarcodeDetector) cita kod preko zxing
// WebAssemblyja. Datoteka se posluzuje s vlastite domene, ne s CDN-a, da radi
// i bez mreze i da CSP ne mora pustati tudje adrese. Kopira se iz node_modules
// prije svakog builda, pa je uvijek iste verzije kao JavaScript koji je ucitava.
import { copyFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const izvor = require.resolve('zxing-wasm/reader/zxing_reader.wasm');
const cilj = join(process.cwd(), 'public', 'zxing');
mkdirSync(cilj, { recursive: true });
copyFileSync(izvor, join(cilj, 'zxing_reader.wasm'));
console.log('zxing_reader.wasm kopiran u public/zxing');
