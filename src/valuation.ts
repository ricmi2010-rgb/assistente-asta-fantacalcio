import { ROLES, type Role, type State } from './types';
import { budget, emptySlots, playerById, totalEmpty } from './rules';

export function isAvailable(playerId: string, s: State): boolean {
  if (s.log.some(p => p.playerId === playerId)) return false;
  return !s.teams.some(t => t.roster.some(o => o.playerId === playerId && !o.released));
}

interface Market { surplus: number; demand: Record<Role, number>; totalDemand: number; fvmSum: Record<Role, number>; }
const cache = new WeakMap<State, Market>();

/** Denaro in gioco e, per ruolo, domanda (slot vuoti) e somma FVM dei disponibili più forti che la coprono. */
function market(s: State): Market {
  const hit = cache.get(s);
  if (hit) return hit;
  const surplus = s.teams.reduce((a, t) => a + Math.max(0, budget(t, s) - totalEmpty(t, s) * s.config.minBid), 0);
  const demand = { P: 0, D: 0, C: 0, A: 0 } as Record<Role, number>;
  const fvmSum = { P: 0, D: 0, C: 0, A: 0 } as Record<Role, number>;
  for (const r of ROLES) {
    demand[r] = s.teams.reduce((a, t) => a + emptySlots(t, r, s), 0);
    fvmSum[r] = s.players.filter(p => p.role === r && isAvailable(p.id, s))
      .map(p => p.fvm).sort((a, b) => b - a).slice(0, demand[r]).reduce((a, f) => a + f, 0);
  }
  const m = { surplus, demand, totalDemand: ROLES.reduce((a, r) => a + demand[r], 0), fvmSum };
  cache.set(s, m);
  return m;
}

/**
 * Quota del denaro in gioco: il surplus della lega si divide tra i ruoli in proporzione agli
 * slot da riempire, e dentro il ruolo in proporzione all'FVM dei disponibili che servono.
 * Pochi giocatori buoni per tanta domanda ⇒ ognuno vale di più (scarsità).
 */
export function marketValue(playerId: string, s: State): number {
  const p = playerById(s, playerId);
  const min = s.config.minBid;
  if (!p || !isAvailable(playerId, s)) return min;
  const m = market(s);
  if (m.demand[p.role] === 0 || m.fvmSum[p.role] === 0 || m.totalDemand === 0) return min;
  const roleMoney = m.surplus * m.demand[p.role] / m.totalDemand;
  return min + Math.round(roleMoney * p.fvm / m.fvmSum[p.role]);
}

export function myValue(playerId: string, s: State): number {
  const tag = s.tags[playerId];
  if (tag?.myMax != null) return tag.myMax;
  const v = marketValue(playerId, s);
  return tag?.tag === 'obiettivo' ? Math.round(v * (1 + s.config.objectiveBoost)) : v;
}
