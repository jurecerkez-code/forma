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
      // Svi, a ne prvi: React preuzima stranicu u komadima, pa izbornik bude spreman prije ekrana.
      // Skrivena polja serverskih akcija React umetne sam i nikad ih ne preuzme.
      await page.waitForFunction(() => {
        const sve = [...document.querySelectorAll('a, button, select, input:not([type=hidden])')];
        return sve.length > 0 && sve.every((e) => Object.keys(e).some((k) => k.startsWith('__reactProps')));
      });
      return odgovor;
    };
    await koristi(page);
  },
});
