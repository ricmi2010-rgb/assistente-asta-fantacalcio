import { describe, it, expect } from 'vitest';
import { parseListone, normalize } from '../src/listone';

describe('parseListone', () => {
  it('parses fantacalcio.it layout', () => {
    const r = parseListone([
      ['Quotazioni Fantacalcio Stagione 2026 27'],
      ['Id', 'R', 'RM', 'Nome', 'Squadra', 'Qt.A', 'Qt.I', 'Diff.', 'Qt.A M', 'Qt.I M', 'Diff.M', 'FVM', 'FVM M'],
      [572, 'P', 'Por', 'Sommer', 'Inter', 18, 20, 2, 18, 20, 2, 120, 120],
    ]);
    expect(r.players).toEqual([{ id: '572', name: 'Sommer', team: 'Inter', role: 'P', quotazione: 18, fvm: 120 }]);
    expect(r.usedQuotazioneAsFvm).toBe(false);
    expect(r.skipped).toBe(0);
  });

  it('falls back to quotazione when FVM missing', () => {
    const r = parseListone([['Ruolo', 'Nome', 'Squadra', 'Quotazione'], ['D', 'Bastoni', 'Inter', 22]]);
    expect(r.usedQuotazioneAsFvm).toBe(true);
    expect(r.players[0]).toMatchObject({ name: 'Bastoni', role: 'D', quotazione: 22, fvm: 22 });
    expect(r.players[0].id).toBe(normalize('Bastoni|Inter'));
  });

  it('accepts numbers given as text (CSV)', () => {
    const r = parseListone([['R', 'Nome', 'Squadra', 'Qt. A', 'FVM'], ['a', 'Lautaro', 'Inter', '35', '310']]);
    expect(r.players[0]).toMatchObject({ role: 'A', quotazione: 35, fvm: 310 });
  });

  it('skips invalid rows', () => {
    const r = parseListone([['R', 'Nome', 'Squadra', 'Qt.A'], ['X', 'Tizio', 'Inter', 1], ['C', '', 'Inter', 1], ['C', 'Barella', 'Inter', 20]]);
    expect(r.skipped).toBe(2);
    expect(r.players).toHaveLength(1);
  });

  it('throws a clear error when no header row', () => {
    expect(() => parseListone([['a', 'b'], [1, 2]])).toThrow('Intestazioni non trovate');
  });
});

describe('normalize', () => {
  it('ignores accents, apostrophes and case', () => {
    expect(normalize('Koné')).toBe(normalize("Kone'"));
    expect(normalize("Kone'")).toBe('kone');
    expect(normalize('  De   Ketelaere ')).toBe('de ketelaere');
  });
});

import { readFile } from '../src/listone';
describe('readFile', () => {
  it('reads a semicolon CSV', async () => {
    const f = new File(['R;Nome;Squadra;Qt.A;FVM\nD;Koné;Roma;12;80\n'], 'listone.csv');
    const r = parseListone(await readFile(f));
    expect(r.players[0]).toMatchObject({ name: 'Koné', role: 'D', quotazione: 12, fvm: 80 });
  });
});
