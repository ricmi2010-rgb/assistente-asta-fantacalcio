import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { resolve } from 'node:path';
import * as XLSX from 'xlsx';

const require = createRequire(import.meta.url);
export const { chromium } = require('playwright') as typeof import('playwright');

export const URL = 'file://' + resolve('dist/index.html');
export function build() { execSync('npx vite build', { stdio: 'pipe' }); }

const LISTONE: [string, string, string, number, number][] = [
  ['P', 'Sommer', 'Inter', 18, 120], ['P', 'Maignan', 'Milan', 20, 130], ['P', 'Di Gregorio', 'Juventus', 15, 90], ['P', 'Carnesecchi', 'Atalanta', 12, 70],
  ['D', 'Bastoni', 'Inter', 22, 90], ['D', 'Dimarco', 'Inter', 25, 140], ['D', 'Theo Hernandez', 'Milan', 20, 110], ['D', 'Bremer', 'Juventus', 15, 60],
  ['D', 'Koné', 'Roma', 8, 20], ['D', 'Di Lorenzo', 'Napoli', 18, 80], ['D', 'Dumfries', 'Inter', 19, 95], ['D', 'Calafiori', 'Bologna', 10, 30],
  ['C', 'Barella', 'Inter', 22, 120], ['C', 'Calhanoglu', 'Inter', 24, 150], ['C', 'Pulisic', 'Milan', 28, 200], ['C', 'Koopmeiners', 'Juventus', 20, 100],
  ['C', 'Lookman', 'Atalanta', 27, 180], ['C', 'McTominay', 'Napoli', 22, 130], ['C', 'Basic', 'Lazio', 8, 15], ['C', 'Zaccagni', 'Lazio', 20, 110],
  ['A', 'Lautaro Martinez', 'Inter', 35, 310], ['A', 'Retegui', 'Atalanta', 30, 250], ['A', 'Vlahovic', 'Juventus', 28, 220], ['A', 'Lukaku', 'Napoli', 27, 200],
  ['A', 'Kean', 'Fiorentina', 26, 190], ['A', 'Thuram', 'Inter', 29, 230],
];
export function listoneXlsx(): Buffer {
  const rows = [['Quotazioni Fantacalcio'], ['Id', 'R', 'Nome', 'Squadra', 'Qt.A', 'FVM'], ...LISTONE.map((r, i) => [i + 1, ...r])];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'Tutti');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}

/** Porta una pagina vuota allo stato "preparazione fatta": Io (12) e Luca (5), listone caricato, Io ha svincolato Bastoni pagato 40. */
export async function prepare(page: import('playwright').Page) {
  await page.goto(URL);
  await page.getByRole('button', { name: 'Impostazioni' }).click();
  for (const [name, lo, me] of [['Io', '12', true], ['Luca', '5', false]] as const) {
    await page.getByLabel('Nome squadra', { exact: true }).fill(name);
    await page.getByLabel('Crediti avanzati', { exact: true }).fill(lo);
    if (me) await page.getByLabel('Sono io', { exact: true }).check();
    await page.getByRole('button', { name: 'Aggiungi squadra' }).click();
  }
  await page.getByRole('button', { name: 'Listone' }).click();
  await page.getByLabel('Carica listone').setInputFiles({ name: 'listone.xlsx', mimeType: 'application/octet-stream', buffer: listoneXlsx() });
  await page.getByText('26 giocatori caricati').waitFor();
  await page.getByRole('button', { name: 'Svincoli' }).click();
  await page.getByLabel('Cerca giocatore').fill('bast');
  await page.getByRole('option', { name: /Bastoni/ }).click();
  await page.getByLabel('Prezzo pagato').fill('40');
  await page.getByRole('button', { name: 'Aggiungi in rosa' }).click();
  await page.getByLabel('Svincola Bastoni').check();
}
