import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { chromium, build, prepare } from './helpers';
import type { Browser, Page } from 'playwright';

let browser: Browser;
beforeAll(async () => { build(); browser = await chromium.launch(); }, 120000);
afterAll(async () => { await browser?.close(); });

async function setupAsta(page: Page) {
  await prepare(page);
  // Luca ha Dimarco pagato 40; Bastoni è un mio obiettivo.
  await page.getByLabel('Squadra', { exact: true }).selectOption({ label: 'Luca' });
  await page.getByLabel('Cerca giocatore').fill('dimar');
  await page.getByRole('option', { name: /Dimarco/ }).click();
  await page.getByLabel('Prezzo pagato').fill('40');
  await page.getByRole('button', { name: 'Aggiungi in rosa' }).click();
  await page.getByRole('button', { name: 'Listone' }).click();
  await page.getByLabel('Etichetta Bastoni').selectOption('obiettivo');
  await page.getByRole('button', { name: 'Asta' }).click();
}

const lucaBudget = async (page: Page) => {
  await page.getByRole('button', { name: 'Lega' }).click();
  const t = await page.getByRole('row', { name: /Luca/ }).locator('td').nth(1).textContent();
  await page.getByRole('button', { name: 'Asta' }).click();
  return t;
};

describe('asta dal vivo', () => {
  it('verdetto rapido, anomalia svincolo, annulla', async () => {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await setupAsta(page);

    const search = page.getByLabel('Giocatore chiamato');
    await expect.poll(() => search.evaluate(el => el === document.activeElement)).toBe(true);
    const t0 = Date.now();
    await search.pressSequentially('bas');
    await search.press('Enter');
    await page.getByTestId('verdict').getByText(/VAI fino a \d+/).waitFor({ timeout: 1000 });
    expect(Date.now() - t0).toBeLessThan(1500);
    expect(await page.getByTestId('verdict').textContent()).toContain('Luca');

    expect(await lucaBudget(page)).toContain('≥ 55');
    await search.fill('bas'); await search.press('Enter');
    await page.getByLabel('Prezzo finale').fill('60');
    await page.getByRole('button', { name: 'Assegna a Luca' }).click();
    await page.getByText('Ha svincolato?').waitFor();
    await page.getByLabel('Svincolato Dimarco').check();
    await page.getByRole('button', { name: 'Conferma' }).click();
    expect(await lucaBudget(page)).toContain('≥ 15');

    await page.getByRole('button', { name: 'Annulla ultimo' }).click();
    await page.keyboard.press('Control+z');
    expect(await lucaBudget(page)).toContain('≥ 55');
    expect(errors).toEqual([]);
  });

  it('"No, è un errore" annulla l\'assegnazione', async () => {
    const page = await browser.newPage();
    await setupAsta(page);
    const search = page.getByLabel('Giocatore chiamato');
    await search.fill('bas'); await search.press('Enter');
    await page.getByLabel('Prezzo finale').fill('60');
    await page.getByRole('button', { name: 'Assegna a Luca' }).click();
    await page.getByRole('button', { name: 'No, è un errore' }).click();
    expect(await lucaBudget(page)).toContain('≥ 55');
    await search.fill('bas');
    expect(await page.getByRole('option').first().textContent()).toContain('Bastoni');
  });

  it('su telefono niente scroll orizzontale', async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await setupAsta(page);
    const search = page.getByLabel('Giocatore chiamato');
    await search.fill('bas'); await search.press('Enter');
    for (const tab of ['Asta', 'Svincoli', 'Lega', 'Listone', 'Impostazioni']) {
      await page.getByRole('button', { name: tab, exact: true }).click();
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(over, tab).toBeLessThanOrEqual(0);
    }
  });
});
