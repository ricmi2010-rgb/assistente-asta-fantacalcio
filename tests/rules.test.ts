import { describe, it, expect } from 'vitest';
import { half, budget, budgetMaxEstimate, isCertain, emptySlots, totalEmpty, maxBid, filled } from '../src/rules';
import { pl, team, state } from './fixtures';

const players = [pl('d1', 'D'), pl('c1', 'C'), pl('d2', 'D'), pl('a1', 'A'), pl('p1', 'P')];
const me = () => team('me', {
  isMe: true, leftover: 12,
  roster: [{ playerId: 'd1', price: 40, released: true }, { playerId: 'c1', price: 15, released: true }],
});

describe('half', () => {
  it('rounds down or up', () => {
    expect(half(15, 'down')).toBe(7);
    expect(half(15, 'up')).toBe(8);
    expect(half(40, 'down')).toBe(20);
  });
});

describe('budget', () => {
  it('repair budget = leftover + bonus + half of released', () => {
    const t = me();
    expect(budget(t, state({ players, teams: [t] }))).toBe(89);
    expect(budget(t, state({ players, teams: [t], config: { halfRounding: 'up' } }))).toBe(90);
  });

  it('subtracts purchases', () => {
    const t = me();
    expect(budget(t, state({ players, teams: [t], log: [{ seq: 1, playerId: 'd2', teamId: 'me', price: 30 }] }))).toBe(59);
  });

  it('manual budget overrides, counting only later purchases', () => {
    const t = team('r', { manualBudget: { value: 70, atSeq: 2 } });
    const log = [
      { seq: 1, playerId: 'd2', teamId: 'r', price: 5 },
      { seq: 3, playerId: 'a1', teamId: 'r', price: 10 },
    ];
    expect(budget(t, state({ players, teams: [t], log }))).toBe(60);
  });

  it('principale = credits − spent', () => {
    const t = team('r');
    const log = [{ seq: 1, playerId: 'a1', teamId: 'r', price: 120 }];
    expect(budget(t, state({ players, teams: [t], log, config: { mode: 'principale' } }))).toBe(380);
  });

  it('never negative', () => {
    const t = team('r', { leftover: 0 });
    const log = [{ seq: 1, playerId: 'a1', teamId: 'r', price: 80 }];
    expect(budget(t, state({ players, teams: [t], log }))).toBe(0);
  });
});

describe('certainty and estimate', () => {
  it('me is certain, rivals only when releases known or manual budget', () => {
    expect(isCertain(me())).toBe(true);
    expect(isCertain(team('r'))).toBe(false);
    expect(isCertain(team('r', { releasesKnown: true }))).toBe(true);
    expect(isCertain(team('r', { manualBudget: { value: 1, atSeq: 0 } }))).toBe(true);
  });

  it('estimates an uncertain rival from its most expensive players', () => {
    const ps = [pl('x1', 'A'), pl('x2', 'C'), pl('x3', 'D'), pl('x4', 'D')];
    const r = team('r', { leftover: 5, roster: [60, 30, 20, 10].map((price, i) => ({ playerId: `x${i + 1}`, price, released: false })) });
    const s = state({ players: ps, teams: [r] });
    expect(budget(r, s)).toBe(55);
    expect(budgetMaxEstimate(r, s)).toBe(110);
    const certain = { ...r, releasesKnown: true };
    expect(budgetMaxEstimate(certain, s)).toBe(55);
  });
});

describe('slots and maxBid', () => {
  it('counts owned (not released) and purchases', () => {
    const t = me();
    const s = state({ players, teams: [t], log: [{ seq: 1, playerId: 'd2', teamId: 'me', price: 3 }] });
    expect(filled(t, 'D', s)).toBe(1);
    expect(emptySlots(t, 'D', s)).toBe(7);
    expect(totalEmpty(t, s)).toBe(24);
  });

  it('keeps credits for remaining slots', () => {
    const t = team('r', { manualBudget: { value: 20, atSeq: 0 } });
    const s = state({ players, teams: [t], config: { roster: { P: 1, D: 2, C: 1, A: 1 } } });
    expect(totalEmpty(t, s)).toBe(5);
    expect(maxBid(t, 'D', s)).toBe(16);
  });

  it('edge cases', () => {
    const cfg = { roster: { P: 1, D: 2, C: 1, A: 1 } };
    const t5 = team('r', { manualBudget: { value: 5, atSeq: 0 } });
    expect(maxBid(t5, 'D', state({ players, teams: [t5], config: cfg }))).toBe(1);
    const t3 = team('r', { manualBudget: { value: 3, atSeq: 0 } });
    expect(maxBid(t3, 'D', state({ players, teams: [t3], config: cfg }))).toBe(0);
    const full = team('r', { manualBudget: { value: 50, atSeq: 0 }, roster: [{ playerId: 'p1', price: 1, released: false }] });
    expect(maxBid(full, 'P', state({ players, teams: [full], config: cfg }))).toBe(0);
  });
});
