import { describe, it, expect } from 'vitest';
import { verdict } from '../src/verdict';
import { marketValue } from '../src/valuation';
import { pl, team, state, owned } from './fixtures';
import type { Team, PlayerTag } from '../src/types';

const cfg = { roster: { P: 1, D: 2, C: 1, A: 1 } };
const players = [pl('d1', 'D', 100), pl('d2', 'D', 40), pl('c1', 'C', 100), pl('a1', 'A', 100), pl('p1', 'P', 100)];
const world = (rivals: Team[], tags: Record<string, PlayerTag> = {}, me: Partial<Team> = {}) =>
  state({ players: [...players, ...owned('z', 'D', 2).players], teams: [team('me', { isMe: true, leftover: 30, ...me }), ...rivals], tags, config: cfg });

describe('verdict', () => {
  it('1. Evita → LASCIA', () => {
    const v = verdict('d1', world([], { d1: { tag: 'evita', myMax: null } }));
    expect(v.kind).toBe('LASCIA');
    expect(v.reason).toContain('Evita');
  });

  it('2. role full → LASCIA', () => {
    const v = verdict('d1', world([], {}, { roster: owned('z', 'D', 2).roster }));
    expect(v.kind).toBe('LASCIA');
    expect(v.reason).toContain('Ruolo D già completo');
  });

  it('3. no money → LASCIA, never negative', () => {
    const v = verdict('d1', world([], {}, { manualBudget: { value: 3, atSeq: 0 } }));
    expect(v.kind).toBe('LASCIA');
    expect(v.reason).toContain('Budget insufficiente');
    expect(v.upTo).toBeGreaterThanOrEqual(0);
  });

  it('4. lists rivals who need the role; uncertain rival with full role may release', () => {
    const full = team('marco', { leftover: 20, roster: owned('z', 'D', 2).roster });
    const s = world([team('luca', { leftover: 10, releasesKnown: true }), full]);
    const v = verdict('d1', s);
    const luca = v.rivals.find(r => r.name === 'luca')!;
    expect(luca).toMatchObject({ certain: true, mayRelease: false, cap: 56 });
    const marco = v.rivals.find(r => r.name === 'marco')!;
    expect(marco.mayRelease).toBe(true);
    expect(marco.cap).toBe(0);
    expect(marco.capMax).toBeGreaterThan(0);
    expect(v.uncertain).toBe(true);
  });

  it('5. neutral player wanted by a richer rival → FAI_SALIRE at 85%', () => {
    const rich = team('luca', { manualBudget: { value: 500, atSeq: 0 } });
    const s = world([rich]);
    const v = verdict('d1', s);
    const upTo = Math.min(marketValue('d1', s), 76);
    expect(v.kind).toBe('FAI_SALIRE');
    expect(v.upTo).toBe(Math.floor(upTo * 0.85));
    expect(v.reason).toContain('luca ne ha bisogno');
  });

  it('6a. VAI, and nobody can beat a certain low cap', () => {
    const poor = team('luca', { manualBudget: { value: 5, atSeq: 0 } });
    const v = verdict('d1', world([poor], { d1: { tag: 'obiettivo', myMax: null } }));
    expect(v.kind).toBe('VAI');
    expect(v.reason).toContain('Nessuno può superare 1');
  });

  it('6b. VAI with warning when a rival is uncertain', () => {
    const unsure = team('luca', { leftover: 0, roster: [{ playerId: 'a1', price: 60, released: false }] });
    const v = verdict('d1', world([unsure], { d1: { tag: 'obiettivo', myMax: null } }));
    expect(v.kind).toBe('VAI');
    expect(v.reason).toContain('⚠ luca potrebbe avere fino a');
  });

  it('objective is never FAI_SALIRE', () => {
    const rich = team('luca', { manualBudget: { value: 500, atSeq: 0 } });
    expect(verdict('d1', world([rich], { d1: { tag: 'obiettivo', myMax: null } })).kind).toBe('VAI');
  });
});

describe('verdict fixes', () => {
  it('never says FAI SALIRE fino a 0: with only minBid to spend it is VAI fino a 1', () => {
    const rich = team('luca', { manualBudget: { value: 500, atSeq: 0 } });
    const v = verdict('d1', world([rich], {}, { manualBudget: { value: 5, atSeq: 0 } }));
    expect(v.kind).toBe('VAI');
    expect(v.upTo).toBe(1);
  });
});
