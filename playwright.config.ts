import { defineConfig, devices } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';

const testDir = defineBddConfig({
  features: 'features/**/*.feature',
  steps: 'features/steps/**/*.ts',
});

const PORT = process.env.BDD_PORT ?? '3200';
const CHROME = process.env.CHROME_PATH ? { launchOptions: { executablePath: process.env.CHROME_PATH } } : {};
const LAZNI_PORT = process.env.LAZNI_PORT ?? '54321';

// Scenariji vrte pravi produkcijski build protiv laznog Supabasea na 127.0.0.1,
// pa prolaze cijeli put: proxy, server, klijent, sinkronizacija i odjava.
// Svaki scenarij ide na tri uredjaja. WebKit je najblizi Safariju na iPhoneu.
// @telefon: samo s donjom trakom. @tipkovnica: Safari tipkovnicom preskace veze.
// @https: kolacic jezika je Secure, a WebKit ga na http://127.0.0.1 ne prima.
export default defineConfig({
  testDir,
  projects: [
    { name: 'racunalo', grepInvert: /@telefon/, use: { ...devices['Desktop Chrome'], ...CHROME } },
    { name: 'android', use: { ...devices['Pixel 7'], ...CHROME } },
    { name: 'iphone', grepInvert: /@tipkovnica|@https/, use: { ...devices['iPhone 15'] } },
  ],
  reporter: [['list']],
  workers: 1,
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    locale: 'hr-HR',
    timezoneId: 'Europe/Berlin',
  },
  webServer: [
    {
      command: `node tools/lazni-supabase.mjs`,
      url: `http://127.0.0.1:${LAZNI_PORT}/__dani`,
      reuseExistingServer: false,
      env: { LAZNI_PORT },
    },
    {
      command: `npm run build && npx next start -p ${PORT}`,
      url: `http://127.0.0.1:${PORT}/login`,
      reuseExistingServer: false,
      timeout: 240_000,
      env: {
        NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${LAZNI_PORT}`,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: 'lazni-anon-kljuc',
        SUPABASE_SCHEMA: 'forma',
        OFF_URL: `http://127.0.0.1:${LAZNI_PORT}/off`,
        NEBIUS_API_KEY: 'lazni-kljuc',
        NEBIUS_URL: `http://127.0.0.1:${LAZNI_PORT}/nebius/v1`,
      },
    },
  ],
});
