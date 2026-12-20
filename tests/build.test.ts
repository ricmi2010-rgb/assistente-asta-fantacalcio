import { describe, it, expect } from 'vitest';
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { DEFAULT_CONFIG } from '../src/types';

describe('build', () => {
  it('produces a single self-contained index.html', () => {
    execSync('npx vite build', { stdio: 'pipe' });
    expect(readdirSync('dist')).toEqual(['index.html']);
    const html = readFileSync('dist/index.html', 'utf8');
    expect(html).not.toMatch(/src="http/);
    expect(html).not.toMatch(/href="http/);
  }, 120000);

  it('has the default config from the spec', () => {
    expect(DEFAULT_CONFIG).toEqual({
      mode: 'riparazione', credits: 500, roster: { P: 3, D: 8, C: 8, A: 6 }, minBid: 1,
      repairBonus: 50, halfRounding: 'down', objectiveBoost: 0.15, pushFactor: 0.85, rivalReleaseGuess: 3,
    });
  });
});
