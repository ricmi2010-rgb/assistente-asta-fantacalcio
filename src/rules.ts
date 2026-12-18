import { ROLES, type Player, type Purchase, type Role, type State, type Team } from './types';

const index = new WeakMap<Player[], Map<string, Player>>();
export function playerById(s: State, id: string): Player | undefined {
  let m = index.get(s.players);
  if (!m) { m = new Map(s.players.map(p => [p.id, p])); index.set(s.players, m); }
  return m.get(id);
}

export const half = (price: number, rounding: 'down' | 'up') =>
  rounding === 'down' ? Math.floor(price / 2) : Math.ceil(price / 2);

export function spent(team: Team, log: Purchase[], afterSeq = 0): number {
  return log.filter(p => p.teamId === team.id && p.seq > afterSeq).reduce((a, p) => a + p.price, 0);
}

export function budget(team: Team, s: State): number {
  const c = s.config;
  let b: number;
  if (team.manualBudget) b = team.manualBudget.value - spent(team, s.log, team.manualBudget.atSeq);
  else if (c.mode === 'principale') b = c.credits - spent(team, s.log);
  else b = team.leftover + c.repairBonus
    + team.roster.filter(o => o.released).reduce((a, o) => a + half(o.price, c.halfRounding), 0)
    - spent(team, s.log);
  return Math.max(0, b);
}

export const isCertain = (team: Team) => team.isMe || team.releasesKnown || team.manualBudget !== null;

export function budgetMaxEstimate(team: Team, s: State): number {
  const b = budget(team, s);
  if (isCertain(team) || s.config.mode === 'principale') return b;
  const extra = team.roster.filter(o => !o.released).map(o => o.price)
    .sort((a, b) => b - a).slice(0, s.config.rivalReleaseGuess)
    .reduce((a, p) => a + half(p, s.config.halfRounding), 0);
  return b + extra;
}

export function filled(team: Team, role: Role, s: State): number {
  const own = team.roster.filter(o => !o.released && playerById(s, o.playerId)?.role === role).length;
  const bought = s.log.filter(p => p.teamId === team.id && playerById(s, p.playerId)?.role === role).length;
  return own + bought;
}

export const emptySlots = (team: Team, role: Role, s: State) =>
  Math.max(0, s.config.roster[role] - filled(team, role, s));

export const totalEmpty = (team: Team, s: State) =>
  ROLES.reduce((a, r) => a + emptySlots(team, r, s), 0);

/** Massimo che la squadra può offrire per un giocatore del ruolo, lasciando minBid per ogni altro slot vuoto. */
export function capFor(b: number, empty: number, minBid: number): number {
  return empty <= 0 ? 0 : Math.max(0, b - (empty - 1) * minBid);
}

export function maxBid(team: Team, role: Role, s: State): number {
  if (emptySlots(team, role, s) === 0) return 0;
  return capFor(budget(team, s), totalEmpty(team, s), s.config.minBid);
}
