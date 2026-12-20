import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { chromium, build, URL } from './helpers';
import { realisticRepair } from '../simworld';
import { exportJson } from '../../src/store';
import type { Browser } from 'playwright';

let browser: Browser;
beforeAll(async () => { build(); browser = await chromium.launch(); }, 120000);
afterAll(async () => { await browser?.close(); });

describe('prova generale con 8 squadre', () => {
  it('importa il backup, 40 assegnazioni da interfaccia, mai numeri negativi', async () => {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(URL);
    await page.getByRole('button', { name: 'Impostazioni' }).click();
    const json = exportJson(realisticRepair(8, 7).present);
    await page.locator('input[type=file][accept=".json"]').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(json) });
    await page.getByText('Backup ripristinato').waitFor();
    await page.getByRole('button', { name: 'Asta' }).click();
    const search = page.getByLabel('Giocatore chiamato');
    let done = 0;
    for (let i = 0; done < 40 && i < 120; i++) {
      await search.fill('giocatore' + (i % 60));
      await search.press('Enter');
      await page.getByTestId('verdict').waitFor();
      expect(await page.getByTestId('verdict').locator('.reason').textContent()).not.toBe('');
      const btns = page.locator('.teams button');
      if (!(await btns.count())) { await page.keyboard.press('Escape'); continue; }
      await page.getByLabel('Prezzo finale').fill('1');
      const b = btns.nth(i % (await btns.count()));
      await b.click();
      if (await page.getByRole('button', { name: 'Non lo so ancora' }).isVisible()) await page.getByRole('button', { name: 'Non lo so ancora' }).click();
      done++;
    }
    expect(done).toBe(40);
    for (const tab of ['Asta', 'Lega', 'Svincoli']) {
      await page.getByRole('button', { name: tab, exact: true }).click();
      const text = await page.locator('main').innerText();
      expect(text, tab).not.toMatch(/(^|[\s(≥])-\d/);
    }
    expect(errors).toEqual([]);
  }, 120000);
});
