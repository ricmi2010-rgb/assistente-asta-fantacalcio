import { ROLES, type Player, type Role, type State } from '../src/types';
import { apply, emptyHistory, type History } from '../src/store';

/** Generatore pseudo-casuale riproducibile. */
export function rng(seed: number) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32); }

/** Lega realistica di riparazione: n squadre con rosa completa pagata ~500, poi svincoli casuali. */
export function realisticRepair(nTeams = 8, seed = 7): History {
  const r = rng(seed);
  const perRole: Record<Role, number> = { P: 60, D: 200, C: 200, A: 120 };
  const players: Player[] = [];
  for (const role of ROLES) for (let i = 0; i < perRole[role]; i++) {
    const fvm = Math.max(1, Math.round(400 * Math.pow(1 - i / perRole[role], 3) * (role === 'A' ? 1.2 : role === 'P' ? 0.4 : 1)));
    players.push({ id: `${role}${i}`, name: `${role}giocatore${i}`, team: 'X', role, quotazione: Math.round(fvm / 10) + 1, fvm });
  }
  let h = emptyHistory();
  h = apply(h, { type: 'importPlayers', players });
  for (let t = 0; t < nTeams; t++) h = apply(h, { type: 'addTeam', name: `T${t}`, isMe: t === 0, leftover: Math.floor(r() * 30) });
  const roster = h.present.config.roster;
  const pool: Record<Role, Player[]> = { P: [], D: [], C: [], A: [] };
  players.forEach(p => pool[p.role].push(p));
  for (const role of ROLES) {
    const avail = pool[role].slice(0, nTeams * roster[role] + 10);
    for (let t = 0; t < nTeams; t++) for (let k = 0; k < roster[role]; k++) {
      const p = avail.splice(Math.floor(r() * avail.length), 1)[0];
      const price = Math.max(1, Math.round(p.fvm * (500 / 1000) * (0.6 + r() * 0.8)));
      h = apply(h, { type: 'addOwned', teamId: h.present.teams[t].id, playerId: p.id, price });
    }
  }
  for (const t of h.present.teams) {
    const n = 4 + Math.floor(r() * 4);
    for (const o of [...t.roster].sort(() => r() - 0.5).slice(0, n)) h = apply(h, { type: 'toggleRelease', teamId: t.id, playerId: o.playerId });
  }
  return h;
}
export type { State };
