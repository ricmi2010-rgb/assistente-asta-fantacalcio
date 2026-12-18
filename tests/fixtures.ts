import { DEFAULT_CONFIG, type LeagueConfig, type Player, type Role, type State, type Team } from '../src/types';

export const pl = (id: string, role: Role, fvm = 10, name = id, team = 'X'): Player =>
  ({ id, name, team, role, quotazione: fvm, fvm });

export const team = (id: string, over: Partial<Team> = {}): Team =>
  ({ id, name: id, isMe: false, leftover: 0, roster: [], releasesKnown: false, manualBudget: null, ...over });

export const state = (over: Partial<Omit<State, 'config'>> & { config?: Partial<LeagueConfig> } = {}): State => ({
  players: [], teams: [], tags: {}, log: [], ...over,
  config: { ...DEFAULT_CONFIG, ...(over.config ?? {}) },
});

/** n giocatori dello stesso ruolo, posseduti a un prezzo. */
export const owned = (prefix: string, role: Role, n: number, price = 1) => {
  const players = Array.from({ length: n }, (_, i) => pl(`${prefix}${i}`, role));
  return { players, roster: players.map(p => ({ playerId: p.id, price, released: false })) };
};
