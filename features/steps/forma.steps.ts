import { createBdd } from 'playwright-bdd';
import { AxeBuilder } from '@axe-core/playwright';
import { expect, type BrowserContext, type Page } from '@playwright/test';
import { test } from './oprema';

const { Given, When, Then } = createBdd(test);

const LAZNI = `http://127.0.0.1:${process.env.LAZNI_PORT ?? '54321'}`;
const ID = '11111111-2222-3333-4444-555555555555';

/** Kolacic sesije koji @supabase/ssr cita za lazni projekt na 127.0.0.1. */
function kolacic() {
  const b64u = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const jwt = `${b64u({ alg: 'HS256', typ: 'JWT' })}.${b64u({ sub: ID, role: 'authenticated', exp: 4102444800, aud: 'authenticated' })}.potpis`;
  const sesija = {
    access_token: jwt,
    refresh_token: 'r',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: 4102444800,
    user: { id: ID, aud: 'authenticated', role: 'authenticated', email: 'ana@primjer.hr' },
  };
  return 'base64-' + Buffer.from(JSON.stringify(sesija)).toString('base64url');
}

async function prijavi(context: BrowserContext, baseURL: string, profil: 'prazan' | 'pun') {
  const r = await fetch(`${LAZNI}/__stanje`, { method: 'POST', body: JSON.stringify({ profil, fitbit: true }) });
  expect(r.ok).toBe(true);
  await context.addCookies([{ name: 'sb-127-auth-token', value: kolacic(), url: baseURL }]);
}

// Preglednik u testu zivi u Europe/Berlin (playwright.config.ts), a CI runner u UTC.
// Datum se zato racuna u istoj zoni kao preglednik, inace izmedju 23 i 24 h UTC
// test trazi jucerasnji dan.
const ZONA = 'Europe/Berlin';
const datumU = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const danas = () => datumU(new Date());

Given('sam prijavljen s praznim profilom', async ({ context, baseURL }) => {
  await prijavi(context, baseURL!, 'prazan');
});

Given('sam prijavljen s punim profilom', async ({ context, baseURL }) => {
  await prijavi(context, baseURL!, 'pun');
});

When('otvorim {string}', async ({ page }, put: string) => {
  await page.goto(put);
});

Then('sam na {string}', async ({ page }, put: string) => {
  await expect(page).toHaveURL((url) => url.pathname === put);
});

When('upišem tijelo: žensko, {int} godina, {int} cm, {int} kg', async ({ page }, god: number, cm: number, kg: number) => {
  await page.getByText('Žensko', { exact: true }).click();
  await page.getByLabel('Godine').fill(String(god));
  await page.getByLabel(/^Visina/).fill(String(cm));
  await page.getByLabel(/^Težina/).fill(String(kg));
  await page.getByRole('button', { name: 'Dalje' }).click();
});

When('odaberem cilj {string} i {int} treninga tjedno', async ({ page }, cilj: string, n: number) => {
  await page.getByText(cilj, { exact: true }).click();
  await page.getByRole('group', { name: 'Koliko treninga tjedno' }).getByText(String(n), { exact: true }).click();
});

When('spremim profil', async ({ page }) => {
  await page.getByRole('button', { name: 'Spremi i nastavi' }).click();
});

Then('vidim ciljeve za dan treninga i odmora', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tvoji brojevi su spremni');
  await expect(page.getByRole('rowheader', { name: 'Trening' })).toBeVisible();
  await expect(page.getByRole('rowheader', { name: 'Odmor' })).toBeVisible();
});

Then('naslov kaže {string}', async ({ page }, naslov: string) => {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(naslov);
});

When('na Hrani ručno upišem {string} od {int} kcal', async ({ page }, ime: string, kcal: number) => {
  await page.goto('/hrana');
  await otvoriDodaj(page);
  await page.getByRole('button', { name: 'Ručni unos' }).click();
  await page.getByLabel('Što si jeo', { exact: true }).fill(ime);
  await page.getByLabel('Kalorije, kcal').fill(String(kcal));
  await page.getByRole('button', { name: 'Dodaj', exact: true }).click();
  await expect(page.locator('section[aria-labelledby="hrana-dan"]')).toContainText(ime);
});

When('na Hrani se vratim na jučer i ručno upišem {string} od {int} kcal', async ({ page }, ime: string, kcal: number) => {
  await page.goto('/hrana');
  await page.getByRole('button', { name: 'Prethodni dan' }).click();
  await expect(page.locator('main > *').getByText('Upisuješ za prošli dan.').first()).toBeVisible();
  await otvoriDodaj(page);
  await page.getByRole('button', { name: 'Ručni unos' }).click();
  await page.getByLabel('Što si jeo', { exact: true }).fill(ime);
  await page.getByLabel('Kalorije, kcal').fill(String(kcal));
  await page.getByRole('button', { name: 'Dodaj', exact: true }).click();
  await expect(page.locator('section[aria-labelledby="hrana-dan"]')).toContainText(ime);
});

Then('jučerašnja hrana je poslana na račun', async () => {
  const [g, m, d] = danas().split('-').map(Number);
  const jucer = datumU(new Date(Date.UTC(g, m - 1, d - 1, 12)));
  await expect
    .poll(async () => Object.keys((await (await fetch(`${LAZNI}/__dani`)).json()) as Record<string, unknown>))
    .toContain(`hrana:${jucer}`);
});

When('na Treningu slučajno pokrenem i završim trening', async ({ page }) => {
  await page.goto('/treniraj');
  await page.getByRole('button', { name: 'Počni trening' }).click();
  await page.getByRole('button', { name: 'Završi trening' }).click();
  await expect(page.getByText(/^Trajanje /)).toBeVisible();
});

When('obrišem taj trening', async ({ page }) => {
  await page.getByRole('button', { name: 'Obriši trening' }).click();
  await page.getByRole('button', { name: 'Obriši', exact: true }).click();
});

Then('trening nije zapisan ni nakon ponovnog otvaranja', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Počni trening' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Počni trening' })).toBeVisible();
  await expect(page.getByText('Sat krene s prvom kvačicom.')).toBeVisible();
});

Then('Danas pokazuje {int} pojedenih kcal', async ({ page }, kcal: number) => {
  const plan = page.locator('section[aria-labelledby="plan-naslov"]');
  await expect(plan).toContainText(`${kcal} od`);
});

Then('današnja hrana je poslana na račun', async () => {
  await expect
    .poll(async () => {
      const dani = (await (await fetch(`${LAZNI}/__dani`)).json()) as Record<string, unknown>;
      return Object.keys(dani);
    })
    .toContain(`hrana:${danas()}`);
});

/** Kolicina u gramima: mjera se prebaci na g kad nudi i druge. */
/** Otvori plocu za upis, osim ako je vec otvorena. */
async function otvoriDodaj(page: Page) {
  const ploca = page.getByRole('dialog', { name: 'Dodaj hranu' });
  if (!(await ploca.isVisible())) await page.getByRole('button', { name: 'Dodaj hranu' }).click();
  await expect(ploca).toBeVisible();
}

async function upisiGrame(page: Page, g: number) {
  const mjera = page.getByLabel('Mjera', { exact: true });
  if (await mjera.count()) await mjera.selectOption('g');
  await page.getByLabel('Količina', { exact: true }).fill(String(g));
}

When('na Hrani potražim {string} i dodam {int} g prvog rezultata', async ({ page }, upit: string, g: number) => {
  await page.goto('/hrana');
  await otvoriDodaj(page);
  await expect(page.getByText(/namirnica s vitaminima i mineralima/)).toBeVisible();
  await page.getByLabel('Ili potraži namirnicu').fill(upit);
  await page.getByRole('list', { name: 'Rezultati pretrage' }).getByRole('button').first().click();
  await upisiGrame(page, g);
  await page.getByRole('button', { name: 'Dodaj u dan' }).click();
});

When('na Hrani otvorim skener i upišem barkod {string}', async ({ page }, kod: string) => {
  await page.goto('/hrana');
  await otvoriDodaj(page);
  await page.getByRole('button', { name: 'Skeniraj barkod' }).click();
  await page.getByRole('button', { name: 'Ne čita? Upiši broj' }).click();
  await page.getByLabel('Broj ispod barkoda').fill(kod);
  await page.getByRole('button', { name: 'Traži', exact: true }).click();
});

When('s deklaracije upišem {string} od {int} kcal', async ({ page }, naziv: string, kcal: number) => {
  await page.getByLabel('Naziv', { exact: true }).fill(naziv);
  await page.getByLabel('Energija, kcal').fill(String(kcal));
  await page.getByRole('button', { name: 'Spremi proizvod' }).click();
});

When('dodam {int} g', async ({ page }, g: number) => {
  await upisiGrame(page, g);
  await page.getByRole('button', { name: 'Dodaj u dan' }).click();
});

Then('piše {string}', async ({ page }, tekst: string) => {
  await expect(page.getByRole('status').filter({ hasText: tekst })).toBeVisible();
});

When('na Hrani dodam {string} kao {string} u količini {string}', async ({ page }, upit: string, mjera: string, kolicina: string) => {
  await page.goto('/hrana');
  await otvoriDodaj(page);
  await expect(page.getByText(/namirnica s vitaminima i mineralima/)).toBeVisible();
  await page.getByLabel('Ili potraži namirnicu').fill(upit);
  await page.getByRole('list', { name: 'Rezultati pretrage' }).getByRole('button', { name: new RegExp(`^${upit}`) }).first().click();
  await page.getByLabel('Mjera', { exact: true }).selectOption({ label: mjera });
  await page.getByLabel('Količina', { exact: true }).fill(kolicina);
  await page.getByRole('button', { name: 'Dodaj u dan' }).click();
});

Then('u tablici Pojedeno ukupno piše {int} kcal', async ({ page }, kcal: number) => {
  const ukupno = page.locator('section[aria-labelledby="hrana-dan"] tfoot tr');
  await expect(ukupno.getByRole('rowheader', { name: 'Ukupno' })).toBeVisible();
  await expect(ukupno.locator('td').first()).toHaveText(String(kcal));
});

Then('u Pojedenom piše {string}', async ({ page }, tekst: string) => {
  await expect(page.locator('section[aria-labelledby="hrana-dan"]')).toContainText(tekst);
});

Then('vidim vitamine i minerale dana', async ({ page }) => {
  await page.getByText('Vitamini i minerali').click();
  await expect(page.getByRole('rowheader', { name: 'Željezo' })).toBeVisible();
});

Then('današnja hrana na računu ima grame i nutrijente', async () => {
  await expect
    .poll(async () => {
      const dani = (await (await fetch(`${LAZNI}/__dani`)).json()) as Record<string, { g?: number; n?: Record<string, number> }[]>;
      const obrok = dani[`hrana:${danas()}`]?.[0];
      return Boolean(obrok?.g === 60 && obrok?.n?.iron_mg);
    })
    .toBe(true);
});

Then('na računu je moj proizvod {string}', async ({}, kod: string) => {
  await expect
    .poll(async () => {
      const r = await fetch(`${LAZNI}/rest/v1/moji_proizvodi?barkod=eq.${kod}`);
      return ((await r.json()) as unknown[]).length;
    })
    .toBe(1);
});

const jucer = () => {
  const [g, m, d] = danas().split('-').map(Number);
  return datumU(new Date(Date.UTC(g, m - 1, d - 1, 12)));
};

Given('jučer sam odradio Push A s Bench Pressom 3 x 60 kg x 8', async ({ page }) => {
  await page.goto('/treniraj');
  await page.evaluate(
    ([d]) => {
      const set = { kg: '60', reps: '8', gotov: true };
      localStorage.setItem('forma:log', JSON.stringify({ [d]: { 'ppl:push': { 'Bench Press': [set, set, set] } } }));
      localStorage.setItem('forma:program', 'ppl');
    },
    [jucer()],
  );
});

Then('odabran je dan {string}', async ({ page }, dan: string) => {
  await expect(page.getByRole('group', { name: 'Dan programa' }).getByRole('button', { name: dan, exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByText('Na redu je prema zadnjem treningu')).toBeVisible();
});

When('odaberem dan {string} i otvorim {string}', async ({ page }, dan: string, vjezba: string) => {
  await page.getByRole('group', { name: 'Dan programa' }).getByRole('button', { name: dan, exact: true }).click();
  await page.getByRole('button', { name: new RegExp(`^${vjezba}`) }).click();
});

Then('prijedlog za danas je {string}', async ({ page }, tekst: string) => {
  await expect(page.getByText(`Danas: ${tekst}`)).toBeVisible();
});

When('označim prvi set gotovim', async ({ page }) => {
  await page.getByLabel('Set 1 gotov').check();
});

Then('prvi set ima {word} kg i {int} ponavljanja', async ({ page }, kg: string, reps: number) => {
  await expect(page.getByLabel('Set 1, kilogrami')).toHaveValue(kg);
  await expect(page.getByLabel('Set 1, ponavljanja')).toHaveValue(String(reps));
});

Then('teče odmor između setova', async ({ page }) => {
  await expect(page.getByRole('group', { name: 'Odmor između setova' })).toContainText(/Odmor \d:\d{2}/);
});

let izvoz: { podaci?: { profiles?: { name?: string }[] } } = {};

When('preuzmem sve podatke s Profila', async ({ page }) => {
  await page.goto('/profil');
  const [preuzimanje] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Preuzmi sve podatke' }).click()]);
  expect(preuzimanje.suggestedFilename()).toMatch(/^forma-izvoz-\d{4}-\d{2}-\d{2}\.json$/);
  const put = await preuzimanje.path();
  const { readFile } = await import('node:fs/promises');
  izvoz = JSON.parse(await readFile(put, 'utf8'));
});

Then('datoteka ima moj profil', async () => {
  expect(izvoz.podaci?.profiles?.[0]?.name).toBe('Ana');
});

When('na Profilu obrišem račun upisom {string}', async ({ page }, rijec: string) => {
  await page.goto('/profil');
  await page.getByText('Obriši račun', { exact: true }).click();
  const gumb = page.getByRole('button', { name: 'Trajno obriši račun' });
  await expect(gumb).toBeDisabled();
  await page.getByLabel('Za potvrdu upiši OBRIŠI').fill(rijec);
  await gumb.click();
  await page.waitForURL((url) => url.pathname === '/login');
});

Then('račun je obrisan na serveru', async () => {
  expect(await (await fetch(`${LAZNI}/__obrisan`)).json()).toBe(true);
});

Then('na stranici ne piše {string}', async ({ page }, tekst: string) => {
  await expect(page.locator('main')).not.toContainText(tekst);
});

Given('na uređaju postoji zapis hrane', async ({ page }) => {
  await page.goto('/hrana');
  await page.evaluate(
    ([d]) => localStorage.setItem('forma:hrana', JSON.stringify({ [d]: [{ ime: 'Kruh', kcal: 200, p: 6, u: 40, m: 2 }] })),
    [danas()],
  );
});

When('se odjavim na Profilu', async ({ page }) => {
  await page.goto('/profil');
  await page.locator('main').getByRole('button', { name: 'Odjava' }).click();
  await page.waitForURL((url) => url.pathname === '/login');
});

Then('na uređaju nema Forminih zapisa', async ({ page }) => {
  const kljucevi = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('forma:')));
  expect(kljucevi).toEqual([]);
});

Given('Forma je jednom otvorena s mrežom', async ({ page }) => {
  await page.goto('/treniraj');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // Servisni radnik u pozadini sprema ostale stranice i slike vjezbi.
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const popis = (await (await fetch('/vjezbe/popis.json')).json()) as string[];
          // Verzija spremnika raste s izdanjima; uzima se ona koju je radnik napravio.
          const ime = (await caches.keys()).find((k) => k.startsWith('forma-'));
          if (!ime) return false;
          const cache = await caches.open(ime);
          const ima = await Promise.all(popis.map((p) => cache.match(p)));
          return ima.every(Boolean) && !!(await cache.match('/treniraj')) && !!(await cache.match('/podaci/namirnice.json'));
        }),
      { timeout: 30_000 },
    )
    .toBe(true);
});

When('ostanem bez mreže i otvorim {string}', async ({ page, context }, put: string) => {
  await context.setOffline(true);
  await page.goto(put);
});

When('na Treningu izaberem program {string}', async ({ page }, naziv: string) => {
  await page.goto('/treniraj');
  await page.locator('#program').selectOption({ label: naziv });
});

Then('program ima {int} vježbi i prva je {string}', async ({ page }, n: number, prva: string) => {
  const vjezbe = page.getByRole('list', { name: 'Vježbe' }).locator(':scope > li');
  await expect(vjezbe).toHaveCount(n);
  await expect(vjezbe.first()).toContainText(prva);
});

Given('prošli mjesec sam četiri puta odradio noge iz Jurinog programa', async ({ page }) => {
  const [g, m] = danas().split('-').map(Number);
  const dan = (d: number) => new Date(Date.UTC(g, m - 2, d)).toISOString().slice(0, 10);
  const serije = (kg: string, reps: string) => Array.from({ length: 3 }, () => ({ kg, reps, gotov: true }));
  const log = Object.fromEntries(
    [
      [3, '60', '8'],
      [10, '60', '10'],
      [17, '62,5', '10'],
      [24, '65', '10'],
    ].map(([d, kg, reps]) => [
      dan(d as number),
      { 'jurin:jurin_lower': { 'Leg Press': serije('100', '12'), 'Romanian Deadlift': serije(kg as string, reps as string) } },
    ]),
  );
  await page.goto('/treniraj');
  await page.evaluate((l) => localStorage.setItem('forma:log', JSON.stringify(l)), log);
});

Then('u napretku za {string} piše {string} i {string}', async ({ page }, vjezba: string, stanje: string, tekst: string) => {
  const red = page.locator('section[aria-labelledby="izvjestaj-napredak"] li').filter({ hasText: vjezba });
  await expect(red).toContainText(stanje);
  await expect(red).toContainText(tekst);
});

Then('pod Što ispraviti piše {string}', async ({ page }, tekst: string) => {
  await expect(page.locator('section[aria-labelledby="izvjestaj-ispravi"]')).toContainText(tekst);
});

When('na Danas dodam dvije čaše vode', async ({ page }) => {
  await page.goto('/');
  const dodaj = page.getByRole('button', { name: 'Dodaj 250 ml vode' });
  await dodaj.click();
  await dodaj.click();
  await expect(page.locator('section[aria-labelledby="plan-navike"]')).toContainText('0,5 l od 1,6 l');
});

Then('voda je poslana na račun kao dio hrane', async () => {
  await expect
    .poll(async () => {
      const dani = (await (await fetch(`${LAZNI}/__dani`)).json()) as Record<string, { ime: string; g?: number }[]>;
      const lista = dani[`hrana:${danas()}`] ?? [];
      return lista.find((o) => o.ime === 'Voda')?.g ?? 0;
    })
    .toBe(500);
});

When('na prijavi izaberem engleski', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('group', { name: 'Jezik aplikacije' }).getByRole('button', { name: 'English' }).click();
});

Then('prijava je na engleskom', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Continue with your Google account' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

When('u Profilu izaberem engleski', async ({ page }) => {
  await page.goto('/profil');
  await page.getByRole('group', { name: 'Jezik aplikacije' }).getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('group', { name: 'App language' })).toBeVisible();
});

Then('jezik je spremljen na računu i izbornik je na engleskom', async ({ page }) => {
  await expect
    .poll(async () => ((await (await fetch(`${LAZNI}/__tablice`)).json()) as { profiles: { jezik?: string }[] }).profiles[0].jezik)
    .toBe('en');
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Today' }).first()).toBeVisible();
});

When('otvorim prvu vježbu', async ({ page }) => {
  await page.locator('ol > li').first().getByRole('button').first().click();
});

Then('vidim obje slike izvođenja', async ({ page }) => {
  // Dvije se izmjenjuju kao animacija, a ispod su obje kao mirne slike.
  const slike = page.locator('figure img');
  await expect(slike).toHaveCount(4);
  await expect
    .poll(() => slike.evaluateAll((s) => s.map((img) => (img as HTMLImageElement).naturalWidth > 0)))
    .toEqual([true, true, true, true]);
});

When('složim vlastiti program s danom {string} i spremim ga', async ({ page }, naziv: string) => {
  await page.goto('/treniraj/vlastiti');
  await page.getByLabel('Dan 1').fill(naziv);
  await page.getByRole('button', { name: 'Spremi program' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Spremljeno na račun' })).toBeVisible();
});

When('u vlastiti program iz baze dodam {string} tražeći {string} i {string} tražeći {string}', async ({ page }, a: string, upitA: string, b: string, upitB: string) => {
  await page.goto('/treniraj/vlastiti');
  await page.getByRole('button', { name: 'Dodaj vježbe' }).click();
  const birac = page.getByRole('dialog', { name: 'Vježbe za Dan 1' });
  for (const [ime, upit] of [[a, upitA], [b, upitB]]) {
    await birac.getByRole('searchbox').fill(upit);
    await birac.getByRole('button', { name: `Dodaj ${ime}`, exact: true }).click();
    await expect(birac.getByRole('button', { name: `${ime} je već dodana` })).toBeVisible();
  }
  await birac.getByRole('button', { name: 'Gotovo (2)' }).click();
  await expect(birac).toBeHidden();
  await page.getByRole('button', { name: 'Spremi program' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Spremljeno na račun' })).toBeVisible();
});

Then('slike vježbe {string} su spremljene na uređaj', async ({ page }, id: string) => {
  await expect
    .poll(
      () =>
        page.evaluate(async (i) => {
          const ima = await Promise.all([`/vjezbe/${i}_0.webp`, `/vjezbe/${i}_1.webp`, '/treniraj'].map((p) => caches.match(p)));
          return ima.every(Boolean);
        }, id),
      { timeout: 20_000 },
    )
    .toBe(true);
});

When('kopiram gotov program {string} u vlastiti', async ({ page }, naziv: string) => {
  await page.goto('/treniraj/vlastiti');
  await page.getByLabel('Kopira dane i vježbe ovamo').selectOption({ label: naziv });
});

Then('vlastiti program ima {int} dana i vježbu {string}', async ({ page }, dana: number, vjezba: string) => {
  await expect(page.getByRole('group', { name: /^Dan \d$/ })).toHaveCount(dana);
  await expect(page.getByText(vjezba, { exact: true })).toBeVisible();
});

When('se ponovno prijavim', async ({ context, baseURL }) => {
  await context.addCookies([{ name: 'sb-127-auth-token', value: kolacic(), url: baseURL! }]);
});

Then('vidim dan {string}', async ({ page }, naziv: string) => {
  await expect(page.getByLabel('Dan 1')).toHaveValue(naziv);
});

When('na Hrani opišem {string}', async ({ page }, tekst: string) => {
  await page.goto('/hrana');
  await otvoriDodaj(page);
  await expect(page.getByText(/namirnica s vitaminima i mineralima/)).toBeVisible();
  await page.getByLabel('Opiši što si jeo').fill(tekst);
  await page.getByRole('button', { name: 'Prepoznaj' }).click();
});

Then('prepoznato je {int} namirnice, prva {string}', async ({ page }, n: number, prva: string) => {
  const popis = page.getByRole('form', { name: 'Prepoznato' });
  await expect(popis.getByRole('combobox', { name: /^Namirnica \d/ })).toHaveCount(n);
  await expect(popis.getByRole('combobox', { name: 'Namirnica 1' }).locator('option:checked')).toHaveText(prva);
});

When('spremim jelo i dodam', async ({ page }) => {
  await page.getByRole('button', { name: 'Spremi jelo i dodaj' }).click();
});

When('dodam sve u dan', async ({ page }) => {
  await page.getByRole('button', { name: /^Dodaj u dan \(\d+\)$/ }).click();
});

When('dodirnem Pitaj AI', async ({ page }) => {
  await page.getByRole('button', { name: 'Pitaj AI' }).click();
  await expect(page.getByText('AI je pročitao opis. Provjeri popis i dodaj.')).toBeVisible();
});

Then('AI je dobio samo tekst obroka', async () => {
  const pozivi = (await (await fetch(`${LAZNI}/__ai`)).json()) as { messages: { role: string; content: string }[] }[];
  expect(pozivi).toHaveLength(1);
  const poslano = JSON.stringify(pozivi[0]);
  // Od korisnika ide samo tekst obroka; ostalo je uputa modelu.
  expect(pozivi[0].messages.filter((m) => m.role === 'user')).toEqual([{ role: 'user', content: 'jogurt i šaka badema' }]);
  expect(poslano).not.toContain('ana@');
  expect(poslano).not.toContain(ID);
});

Then('u Mojim jelima je {string}', async ({ page }, naziv: string) => {
  await otvoriDodaj(page);
  await expect(page.getByRole('list', { name: 'Moja jela' }).getByRole('button', { name: naziv })).toBeVisible();
});

Then('jelo {string} je na računu s {int} sastojka', async ({}, naziv: string, n: number) => {
  await expect
    .poll(async () => {
      const t = (await (await fetch(`${LAZNI}/__tablice`)).json()) as { profiles: { jela?: { jela: { naziv: string; sastojci: unknown[] }[] } }[] };
      const jelo = t.profiles[0]?.jela?.jela?.find((x) => x.naziv === naziv);
      return jelo?.sastojci.length ?? 0;
    })
    .toBe(n);
});

When(
  'u Mojim jelima složim {string} od {string} {int} g i {string} {int} g',
  async ({ page }, naziv: string, a: string, ga: number, b: string, gb: number) => {
    await page.goto('/hrana/jela');
    await page.getByRole('button', { name: 'Novo jelo' }).click();
    await page.getByLabel('Naziv jela').fill(naziv);
    for (const [ime, g] of [
      [a, ga],
      [b, gb],
    ] as const) {
      await page.getByLabel('Potraži namirnicu za jelo').fill(ime);
      await page.getByRole('list', { name: 'Rezultati pretrage' }).getByRole('button', { name: new RegExp(`^${ime}`) }).first().click();
      const mjera = page.getByLabel('Mjera', { exact: true });
      if (await mjera.count()) await mjera.selectOption({ label: 'g' });
      await page.getByLabel('Količina', { exact: true }).fill(String(g));
      await page.getByRole('button', { name: 'Dodaj sastojak' }).click();
    }
    await page.getByRole('button', { name: 'Spremi jelo' }).click();
    await expect(page.getByText('Jelo je spremljeno.')).toBeVisible();
  },
);

When('na Hrani dodam jelo {string}', async ({ page }, naziv: string) => {
  await page.goto('/hrana');
  await otvoriDodaj(page);
  await page.getByRole('list', { name: 'Moja jela' }).getByRole('button', { name: naziv }).click();
  await page.getByRole('button', { name: 'Dodaj u dan' }).click();
});

When('dodirnem kvačicu seta {int}', async ({ page }, n: number) => {
  await page.getByLabel(`Set ${n} gotov`).click();
});

Then('set {int} nije gotov i piše {string}', async ({ page }, n: number, tekst: string) => {
  await expect(page.locator('#set-nedostaje')).toHaveText(tekst);
  await expect(page.getByLabel(`Set ${n} gotov`)).not.toBeChecked();
});

When('u set {int} upišem {int} kg i {int} ponavljanja', async ({ page }, n: number, kg: number, reps: number) => {
  await page.getByLabel(`Set ${n}, kilogrami`).fill(String(kg));
  await page.getByLabel(`Set ${n}, ponavljanja`).fill(String(reps));
});

Then('set {int} je gotov sa {int} kg i {int} ponavljanja', async ({ page }, n: number, kg: number, reps: number) => {
  await expect(page.getByLabel(`Set ${n} gotov`)).toBeChecked();
  await expect(page.getByLabel(`Set ${n}, kilogrami`)).toHaveValue(String(kg));
  await expect(page.getByLabel(`Set ${n}, ponavljanja`)).toHaveValue(String(reps));
});

When('obrišem ponavljanja seta {int}', async ({ page }, n: number) => {
  const polje = page.getByLabel(`Set ${n}, ponavljanja`);
  await polje.fill('');
  await polje.blur();
});

When('obrišem {string} iz Pojedenog', async ({ page }, ime: string) => {
  await page.getByRole('button', { name: `Obriši ${ime}`, exact: true }).click();
});

Then('u Pojedenom su redom {string}', async ({ page }, imena: string) => {
  await expect(page.locator('section[aria-labelledby="hrana-dan"] tbody th > span:first-child')).toHaveText(imena.split(', '));
});

When('dodirnem Vrati', async ({ page }) => {
  await page.getByRole('button', { name: 'Vrati', exact: true }).click();
});

Then('na računu su danas redom {string}', async ({}, imena: string) => {
  await expect
    .poll(async () => {
      const dani = (await (await fetch(`${LAZNI}/__dani`)).json()) as Record<string, { ime: string }[]>;
      return (dani[`hrana:${danas()}`] ?? []).map((o) => o.ime);
    })
    .toEqual(imena.split(', '));
});

Then('ukupno za dan piše {string}', async ({ page }, kcal: string) => {
  await expect(page.locator('section[aria-labelledby="hrana-dan"] tfoot td').first()).toHaveText(kcal);
});

Then('Pojedeno je odmah ispod cilja', async ({ page }) => {
  await page.goto('/hrana');
  const naslovi = page.locator('main section h2');
  await expect(naslovi.nth(0)).toHaveText(/^Cilj/);
  await expect(naslovi.nth(1)).toHaveText('Pojedeno');
});

Then('gumb Dodaj hranu je na ekranu i na vrhu i na dnu stranice', async ({ page }) => {
  const gumb = page.getByRole('button', { name: 'Dodaj hranu' });
  await expect(gumb).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(gumb).toBeInViewport({ ratio: 1 });
});

When('na Danas dodirnem Upiši obrok', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Upiši obrok' }).click();
});

Then('otvorena je ploča za upis hrane', async ({ page }) => {
  await expect(page.getByRole('dialog', { name: 'Dodaj hranu' })).toBeVisible();
});

When('počnem opis {string} pa zatvorim i opet otvorim ploču', async ({ page }, tekst: string) => {
  const ploca = page.getByRole('dialog', { name: 'Dodaj hranu' });
  await ploca.getByLabel('Opiši što si jeo').fill(tekst);
  await ploca.getByRole('button', { name: 'Zatvori', exact: true }).click();
  await expect(ploca).toBeHidden();
  await otvoriDodaj(page);
});

Then('opis je i dalje {string}', async ({ page }, tekst: string) => {
  await expect(page.getByLabel('Opiši što si jeo')).toHaveValue(tekst);
});

When('tipkovnicom otvorim izbornik Više', async ({ page }) => {
  await page.getByRole('button', { name: 'Više' }).focus();
  await page.keyboard.press('Enter');
});

Then('fokus je na {string}', async ({ page }, naziv: string) => {
  await expect(page.getByRole('dialog', { name: 'Više' }).getByRole('link', { name: naziv })).toBeFocused();
});

When('pritisnem Escape', async ({ page }) => {
  await page.keyboard.press('Escape');
});

Then('izbornik Više je zatvoren i fokus je na njegovom gumbu', async ({ page }) => {
  await expect(page.getByRole('dialog', { name: 'Više' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Više' })).toBeFocused();
});

When('u izborniku Više dodirnem {string}', async ({ page }, naziv: string) => {
  await page.getByRole('button', { name: 'Više' }).click();
  await page.getByRole('dialog', { name: 'Više' }).getByRole('link', { name: naziv }).click();
});

const EKRANI = ['/', '/treniraj', '/treniraj/vlastiti', '/hrana', '/hrana/jela', '/checkin', '/kardio', '/kalendar', '/izvjestaj', '/profil', '/privatnost'];

Then('svi ekrani prolaze WCAG 2.2 AA', async ({ page }) => {
  test.slow();
  for (const tema of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: 'reduce' });
    for (const put of EKRANI) {
      await page.goto(put, { waitUntil: 'networkidle' });
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(violations.map((v) => `${tema} ${put} ${v.id}: ${v.nodes[0].target}`)).toEqual([]);
    }
    await page.goto('/hrana');
    await otvoriDodaj(page);
    const ploca = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(ploca.violations.map((v) => `${tema} ploca ${v.id}: ${v.nodes[0].target}`)).toEqual([]);
  }
});

Then('gumbi na Hrani imaju najmanje 44 px', async ({ page }) => {
  await page.goto('/hrana');
  await expect(page.getByRole('button', { name: 'Obriši Jogurt' })).toBeVisible();
  const mali = await page.locator('main button:visible').evaluateAll((g) =>
    g.filter((e) => e.getBoundingClientRect().height < 43.5 || e.getBoundingClientRect().width < 43.5).map((e) => e.textContent),
  );
  expect(mali).toEqual([]);
});
