import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { chromium, build, prepare } from './helpers';
import type { Browser } from 'playwright';

let browser: Browser;
beforeAll(async () => { build(); browser = await chromium.launch(); }, 120000);
afterAll(async () => { await browser?.close(); });

describe('schermate di preparazione', () => {
  it('svincolo aggiorna il budget e sopravvive al refresh', async () => {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await prepare(page);
    await expect.poll(() => page.getByTestId('my-budget').textContent()).toBe('82');
    await page.reload();
    await page.getByRole('button', { name: 'Svincoli' }).click();
    expect(await page.getByTestId('my-budget').textContent()).toBe('82');
    await page.getByRole('button', { name: 'Lega' }).click();
    await expect.poll(() => page.getByRole('row', { name: /Luca/ }).textContent()).toContain('≥ 55');
    expect(errors).toEqual([]);
  }, 60000);
});
