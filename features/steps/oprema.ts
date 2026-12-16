import { test as osnova } from 'playwright-bdd';

/**
 * Stranica koja nakon otvaranja pričeka da React preuzme gumbe. Bez toga test u
 * WebKitu dodirne gumb prije nego što on išta radi, brže nego što čovjek stigne.
 */
export const test = osnova.extend({
  page: async ({ page }, koristi) => {
    const otvori = page.goto.bind(page);
    page.goto = async (put, opcije) => {
      const odgovor = await otvori(put, opcije);
      await page.waitForFunction(() =>
        [...document.querySelectorAll('a, button')].some((g) => Object.keys(g).some((k) => k.startsWith('__reactProps'))),
      );
      return odgovor;
    };
    await koristi(page);
  },
});
