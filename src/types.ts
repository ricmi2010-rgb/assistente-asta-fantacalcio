export type Role = 'P' | 'D' | 'C' | 'A';
export const ROLES: Role[] = ['P', 'D', 'C', 'A'];

export interface Player { id: string; name: string; team: string; role: Role; quotazione: number; fvm: number; }
export interface Owned { playerId: string; price: number; released: boolean; }
/** Budget letto su Fantalab dopo l'acquisto n. atSeq del log. */
export interface ManualBudget { value: number; atSeq: number; }
export interface Team {
  id: string; name: string; isMe: boolean; leftover: number; roster: Owned[];
  releasesKnown: boolean; manualBudget: ManualBudget | null;
}
export interface Purchase { seq: number; playerId: string; teamId: string; price: number; }
export type Tag = 'obiettivo' | 'neutro' | 'evita';
export interface PlayerTag { tag: Tag; myMax: number | null; }

export interface LeagueConfig {
  mode: 'principale' | 'riparazione';
  credits: number;
  roster: Record<Role, number>;
  minBid: number;
  repairBonus: number;
  halfRounding: 'down' | 'up';
  objectiveBoost: number;
  pushFactor: number;
  rivalReleaseGuess: number;
}

export interface State {
  config: LeagueConfig; players: Player[]; teams: Team[];
  tags: Record<string, PlayerTag>; log: Purchase[];
}

export const DEFAULT_CONFIG: LeagueConfig = {
  mode: 'riparazione', credits: 500, roster: { P: 3, D: 8, C: 8, A: 6 }, minBid: 1,
  repairBonus: 50, halfRounding: 'down', objectiveBoost: 0.15, pushFactor: 0.85, rivalReleaseGuess: 3,
};
