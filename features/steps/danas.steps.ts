import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';

const { Given, When, Then } = createBdd();

Given('je demo profil i četiri treninga tjedno', async () => {
  // Demo profil je fiksiran u app/page.tsx; ovdje nema što postavljati.
});

When('otvorim ekran danas', async ({ page }) => {
  await page.goto('/');
});

Then('naslov kaže {string}', async ({ page }, naslov: string) => {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(naslov);
});

Then('veliki broj je {int}', async ({ page }, broj: number) => {
  await expect(page.getByTestId('kcal-target')).toHaveText(String(broj));
});

Then('makro red ima proteine, ugljikohidrate i masti', async ({ page }) => {
  const red = page.locator('dl');
  await expect(red).toContainText('Proteini');
  await expect(red).toContainText('Ugljikohidrati');
  await expect(red).toContainText('Masti');
});

Then('tjedan ima sedam stupaca', async ({ page }) => {
  await expect(page.getByTestId('week').locator('> div')).toHaveCount(7);
});

Then('je prosjek tjedna {int}', async ({ page }, broj: number) => {
  await expect(page.locator('section:has(h2:text("Tjedan"))')).toContainText(`${broj} kcal`);
});
