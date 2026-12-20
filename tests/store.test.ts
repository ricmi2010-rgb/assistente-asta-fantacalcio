// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { apply, emptyHistory, detectAnomaly, load, save, exportJson, importJson, type History } from '../src/store';
import { budget, isCertain } from '../src/rules';
import { pl } from './fixtures';

const players = [pl('d1', 'D'), pl('d2', 'D'), pl('d3', 'D'), pl('a1', 'A')];
const cfg = { roster: { P: 1, D: 2, C: 1, A: 1 } };

function setup(): History {
  let h = emptyHistory();
  h = apply(h, { type: 'setConfig', config: cfg });
  h = apply(h, { type: 'importPlayers', players });
  h = apply(h, { type: 'addTeam', name: 'Io', isMe: true, leftover: 10 });
  h = apply(h, { type: 'addTeam', name: 'Luca', isMe: false, leftover: 0 });
  const luca = h.present.teams[1].id;
  h = apply(h, { type: 'addOwned', teamId: luca, playerId: 'd1', price: 30 });
  h = apply(h, { type: 'addOwned', teamId: luca, playerId: 'd2', price: 10 });
  return h;
}
const id = (h: History, name: string) => h.present.teams.find(t => t.name === name)!.id;

beforeEach(() => localStorage.clear());

describe('store', () => {
  it('assign adds to log with increasing seq and updates budget', () => {
    let h = setup();
    const io = id(h, 'Io');
    h = apply(h, { type: 'assign', playerId: 'd3', teamId: io, price: 7 });
    h = apply(h, { type: 'assign', playerId: 'a1', teamId: io, price: 3 });
    expect(h.present.log.map(p => p.seq)).toEqual([1, 2]);
    expect(budget(h.present.teams[0], h.present)).toBe(50);
  });

  it('undo restores previous state, step by step', () => {
    const h0 = setup();
    const luca = id(h0, 'Luca');
    let h = apply(h0, { type: 'assign', playerId: 'd3', teamId: luca, price: 3 });
    h = apply(h, { type: 'markRelease', teamId: luca, playerIds: ['d2'] });
    h = apply(h, { type: 'undo' });
    expect(h.present.teams[1].roster.find(o => o.playerId === 'd2')!.released).toBe(false);
    expect(h.present.log).toHaveLength(1);
    h = apply(h, { type: 'undo' });
    expect(h.present).toEqual(h0.present);
  });

  it('undo with empty history is a no-op', () => {
    const h = emptyHistory();
    expect(apply(h, { type: 'undo' }).present).toEqual(h.present);
  });

  it('setManualBudget records the current seq', () => {
    let h = setup();
    const luca = id(h, 'Luca');
    h = apply(h, { type: 'assign', playerId: 'a1', teamId: luca, price: 3 });
    h = apply(h, { type: 'setManualBudget', teamId: luca, value: 40 });
    expect(h.present.teams[1].manualBudget).toEqual({ value: 40, atSeq: 1 });
    h = apply(h, { type: 'setManualBudget', teamId: luca, value: null });
    expect(h.present.teams[1].manualBudget).toBeNull();
  });

  it('anomaly: role full', () => {
    const h = setup();
    const a = detectAnomaly(h.present, { type: 'assign', playerId: 'd3', teamId: id(h, 'Luca'), price: 1 });
    expect(a).toEqual({ teamId: id(h, 'Luca'), role: 'D', reason: 'role_full', candidates: ['d1', 'd2'] });
  });

  it('anomaly: over budget', () => {
    const h = setup();
    const a = detectAnomaly(h.present, { type: 'assign', playerId: 'a1', teamId: id(h, 'Luca'), price: 51 });
    expect(a?.reason).toBe('over_budget');
    expect(a?.candidates).toEqual(['d1', 'd2']);
    expect(detectAnomaly(h.present, { type: 'assign', playerId: 'a1', teamId: id(h, 'Luca'), price: 50 })).toBeNull();
  });

  it('persistence round-trip', () => {
    let h = setup();
    h = apply(h, { type: 'setTag', playerId: 'd3', tag: { tag: 'obiettivo', myMax: 12 } });
    save(h.present);
    expect(load()).toEqual(h.present);
  });

  it('load falls back to empty state on corrupt storage', () => {
    localStorage.setItem('fanta-asta-v1', '{nope');
    expect(load()).toEqual(emptyHistory().present);
  });

  it('export/import round-trip and rejects garbage', () => {
    const h = setup();
    expect(importJson(exportJson(h.present))).toEqual(h.present);
    expect(() => importJson('{"a":1}')).toThrow('Backup non valido');
    expect(() => importJson('ciao')).toThrow('Backup non valido');
  });

  it('removeTeam drops its purchases too', () => {
    let h = setup();
    const luca = id(h, 'Luca');
    h = apply(h, { type: 'assign', playerId: 'a1', teamId: luca, price: 3 });
    h = apply(h, { type: 'removeTeam', teamId: luca });
    expect(h.present.teams).toHaveLength(1);
    expect(h.present.log).toHaveLength(0);
  });
});

describe('review fixes', () => {
  it('resolveAnomaly is folded into the assignment: one undo restores everything', () => {
    const h0 = setup();
    const luca = id(h0, 'Luca');
    let h = apply(h0, { type: 'assign', playerId: 'd3', teamId: luca, price: 60 });
    h = apply(h, { type: 'resolveAnomaly', teamId: luca, playerIds: ['d1'], manual: null });
    expect(h.present.teams[1].roster.find(o => o.playerId === 'd1')!.released).toBe(true);
    h = apply(h, { type: 'resolveAnomaly', teamId: luca, playerIds: [], manual: 33 });
    expect(budget(h.present.teams[1], h.present)).toBe(33);
    h = apply(h, { type: 'undo' });
    expect(h.present).toEqual(h0.present);
  });

  it('save failure does not throw and reports false', () => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = () => { throw new Error('QuotaExceeded'); };
    try { expect(save(emptyHistory().present)).toBe(false); }
    finally { Storage.prototype.setItem = orig; }
    expect(save(emptyHistory().present)).toBe(true);
  });
});

describe('"Non lo so ancora"', () => {
  it('leaves the rival marked uncertain, folded into the assignment', () => {
    let h = setup();
    const luca = id(h, 'Luca');
    h = apply(h, { type: 'setManualBudget', teamId: luca, value: 20 });
    const before = h;
    h = apply(h, { type: 'assign', playerId: 'a1', teamId: luca, price: 35 });
    h = apply(h, { type: 'resolveAnomaly', teamId: luca, playerIds: [], manual: null });
    const t = h.present.teams.find(x => x.id === luca)!;
    expect(isCertain(t)).toBe(false);
    expect(apply(h, { type: 'undo' }).present).toEqual(before.present);
  });
});
