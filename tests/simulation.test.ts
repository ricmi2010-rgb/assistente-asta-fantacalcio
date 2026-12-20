import { describe, it, expect } from 'vitest';
import { apply } from '../src/store';
import { budget, budgetMaxEstimate, emptySlots, maxBid, playerById } from '../src/rules';
import { isAvailable, marketValue } from '../src/valuation';
import { verdict } from '../src/verdict';
import { search } from '../src/search';
import { realisticRepair, rng } from './simworld';

describe('simulazione asta di riparazione', () => {
  it('40 assegnazioni: nessun numero negativo, ogni verdetto ha un motivo, tetti rispettati', () => {
    let h = realisticRepair(8, 7);
    const r = rng(99);
    let assigned = 0;
    for (let step = 0; step < 400 && assigned < 40; step++) {
      const s = h.present;
      const free = s.players.filter(p => isAvailable(p.id, s));
      const p = free[Math.floor(r() * free.length)];
      const v = verdict(p.id, s);
      const me = s.teams.find(t => t.isMe)!;
      expect(v.reason.length).toBeGreaterThan(0);
      expect(v.upTo).toBeGreaterThanOrEqual(0);
      if (v.kind !== 'LASCIA') expect(v.upTo).toBeLessThanOrEqual(maxBid(me, p.role, s));
      for (const t of s.teams) {
        expect(budget(t, s)).toBeGreaterThanOrEqual(0);
        expect(budgetMaxEstimate(t, s)).toBeGreaterThanOrEqual(budget(t, s));
      }
      const buyers = s.teams.filter(t => maxBid(t, p.role, s) >= 1);
      if (!buyers.length) continue;
      const t = buyers[Math.floor(r() * buyers.length)];
      const price = 1 + Math.floor(r() * Math.min(maxBid(t, p.role, s), Math.max(1, marketValue(p.id, s) * 1.5)));
      h = apply(h, { type: 'assign', playerId: p.id, teamId: t.id, price });
      assigned++;
    }
    expect(assigned).toBe(40);
    const s = h.present;
    for (const t of s.teams) for (const role of ['P', 'D', 'C', 'A'] as const) expect(emptySlots(t, role, s)).toBeGreaterThanOrEqual(0);
  });

  it('i valori sono plausibili: il più forte disponibile vale più di un mediocre, nessuno supera il budget più alto', () => {
    const s = realisticRepair(8, 7).present;
    const maxBudget = Math.max(...s.teams.map(t => budget(t, s)));
    const freeA = s.players.filter(p => p.role === 'A' && isAvailable(p.id, s)).sort((a, b) => b.fvm - a.fvm);
    const top = marketValue(freeA[0].id, s), mid = marketValue(freeA[10].id, s);
    expect(top).toBeGreaterThan(mid);
    for (const p of s.players) expect(marketValue(p.id, s)).toBeLessThanOrEqual(maxBudget);
    console.log('budget squadre:', s.teams.map(t => `${t.name}=${budget(t, s)}`).join(' '));
    for (const role of ['P', 'D', 'C', 'A'] as const) {
      const fr = s.players.filter(p => p.role === role && isAvailable(p.id, s)).sort((a, b) => b.fvm - a.fvm).slice(0, 3);
      console.log(role, fr.map(p => `fvm ${p.fvm} → ${marketValue(p.id, s)}`).join(' | '));
    }
    const v = verdict(freeA[0].id, s);
    console.log('verdetto top A:', v.kind, v.upTo, v.reason);
  });

  it('la ricerca resta veloce con 580 giocatori', () => {
    const s = realisticRepair(8, 7).present;
    const t0 = performance.now();
    for (let i = 0; i < 50; i++) search('agioc', s);
    expect((performance.now() - t0) / 50).toBeLessThan(50);
    expect(playerById(s, 'A0')).toBeDefined();
  });
});
