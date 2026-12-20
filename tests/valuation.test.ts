import { describe, it, expect } from 'vitest';
import { marketValue, myValue, isAvailable } from '../src/valuation';
import { pl, team, state, owned } from './fixtures';

const cfg = { roster: { P: 1, D: 2, C: 2, A: 1 } };
const base = () => [pl('d1', 'D', 100), pl('d2', 'D', 50), pl('c1', 'C', 100), pl('c2', 'C', 50), pl('c3', 'C', 50), pl('c4', 'C', 50), pl('a1', 'A', 100), pl('p1', 'P', 100)];
const teams = (lo = 10) => [team('me', { isMe: true, leftover: lo }), team('luca', { leftover: lo })];

describe('isAvailable', () => {
  it('false when owned (not released) or bought', () => {
    const t = team('me', { isMe: true, roster: [{ playerId: 'd1', price: 5, released: false }, { playerId: 'd2', price: 5, released: true }] });
    const s = state({ players: base(), teams: [t], log: [{ seq: 1, playerId: 'c1', teamId: 'me', price: 3 }], config: cfg });
    expect(isAvailable('d1', s)).toBe(false);
    expect(isAvailable('d2', s)).toBe(true);
    expect(isAvailable('c1', s)).toBe(false);
    expect(isAvailable('a1', s)).toBe(true);
  });
});

describe('marketValue', () => {
  it('is minBid when nobody needs the role', () => {
    const { players: ds, roster } = owned('x', 'D', 2);
    const ts = [team('me', { isMe: true, leftover: 10, roster }), team('luca', { leftover: 10, roster: owned('y', 'D', 2).roster })];
    const s = state({ players: [...base(), ...ds, ...owned('y', 'D', 2).players], teams: ts, config: cfg });
    expect(marketValue('d1', s)).toBe(1);
  });

  it('scales with the money in play', () => {
    const low = marketValue('d1', state({ players: base(), teams: teams(10), config: cfg }));
    const high = marketValue('d1', state({ players: base(), teams: teams(100), config: cfg }));
    expect(high).toBeGreaterThan(low);
  });

  it('a scarcer role is worth more at equal fvm', () => {
    // D: domanda 4, solo 2 disponibili. C: domanda 4, 4 disponibili. d2 e c2 hanno entrambi fvm 50.
    const s = state({ players: base(), teams: teams(10), config: cfg });
    expect(marketValue('d2', s)).toBeGreaterThan(marketValue('c2', s));
  });

  it('is minBid for a player already taken', () => {
    const s = state({ players: base(), teams: teams(10), log: [{ seq: 1, playerId: 'd1', teamId: 'luca', price: 9 }], config: cfg });
    expect(marketValue('d1', s)).toBe(1);
  });
});

describe('myValue', () => {
  const s0 = state({ players: base(), teams: teams(10), config: cfg });
  it('boosts objectives by 15%', () => {
    const v = marketValue('d1', s0);
    const s = { ...s0, tags: { d1: { tag: 'obiettivo' as const, myMax: null } } };
    expect(myValue('d1', s)).toBe(Math.round(v * 1.15));
  });
  it('myMax always wins', () => {
    const s = { ...s0, tags: { d1: { tag: 'obiettivo' as const, myMax: 7 } } };
    expect(myValue('d1', s)).toBe(7);
  });
});

describe('livello di prezzo del ruolo', () => {
  it('a top goalkeeper is worth less than a top striker when the role is cheaper', () => {
    const ps = [pl('p1', 'P', 160), pl('p2', 'P', 120), pl('p3', 'P', 100), pl('a1', 'A', 445), pl('a2', 'A', 400), pl('a3', 'A', 300)];
    const s = state({ players: ps, teams: [team('me', { isMe: true, leftover: 100 }), team('luca', { leftover: 100 })], config: { roster: { P: 1, D: 0, C: 0, A: 1 } } });
    expect(marketValue('a1', s)).toBeGreaterThan(marketValue('p1', s));
  });
});

import { ownerOf } from '../src/valuation';
describe('ownerOf', () => {
  it('returns the rival holding an unreleased player', () => {
    const t = team('luca', { roster: [{ playerId: 'd1', price: 5, released: false }, { playerId: 'd2', price: 5, released: true }] });
    const s = state({ players: base(), teams: [t] });
    expect(ownerOf('d1', s)?.id).toBe('luca');
    expect(ownerOf('d2', s)).toBeUndefined();
  });
});
