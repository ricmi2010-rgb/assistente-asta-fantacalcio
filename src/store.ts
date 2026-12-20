import { useEffect, useRef, useState } from 'preact/hooks';
import { startCloud } from './cloud';
import { DEFAULT_CONFIG, type LeagueConfig, type Player, type PlayerTag, type Role, type State, type Team } from './types';
import { budget, emptySlots, playerById } from './rules';

export type Action =
  | { type: 'setConfig'; config: Partial<LeagueConfig> }
  | { type: 'importPlayers'; players: Player[] }
  | { type: 'addTeam'; name: string; isMe: boolean; leftover: number }
  | { type: 'removeTeam'; teamId: string }
  | { type: 'updateTeam'; teamId: string; patch: Partial<Pick<Team, 'name' | 'leftover' | 'isMe'>> }
  | { type: 'addOwned'; teamId: string; playerId: string; price: number }
  | { type: 'removeOwned'; teamId: string; playerId: string }
  | { type: 'toggleRelease'; teamId: string; playerId: string }
  | { type: 'setReleasesKnown'; teamId: string; known: boolean }
  | { type: 'setManualBudget'; teamId: string; value: number | null }
  | { type: 'assign'; playerId: string; teamId: string; price: number }
  | { type: 'markRelease'; teamId: string; playerIds: string[] }
  /** Risposta a "Ha svincolato?": si fonde con l'assegnazione appena fatta (un solo Annulla). */
  | { type: 'resolveAnomaly'; teamId: string; playerIds: string[]; manual: number | null }
  | { type: 'setTag'; playerId: string; tag: PlayerTag }
  | { type: 'replaceState'; state: State }
  | { type: 'undo' };

export interface Anomaly { teamId: string; role: Role; reason: 'over_budget' | 'role_full'; candidates: string[]; }
export interface History { present: State; past: State[]; }

const KEY = 'fanta-asta-v1';
const MAX_UNDO = 50;

export const emptyState = (): State => ({ config: { ...DEFAULT_CONFIG, roster: { ...DEFAULT_CONFIG.roster } }, players: [], teams: [], tags: {}, log: [] });
export const emptyHistory = (): History => ({ present: emptyState(), past: [] });

let idCounter = 0;
const newId = () => `t${Date.now().toString(36)}${(idCounter++).toString(36)}`;

const mapTeam = (s: State, teamId: string, f: (t: Team) => Team): State =>
  ({ ...s, teams: s.teams.map(t => (t.id === teamId ? f(t) : t)) });

export function reduce(s: State, a: Action): State {
  switch (a.type) {
    case 'setConfig':
      return { ...s, config: { ...s.config, ...a.config, roster: { ...s.config.roster, ...(a.config.roster ?? {}) } } };
    case 'importPlayers':
      return { ...s, players: a.players };
    case 'addTeam': {
      const teams = a.isMe ? s.teams.map(t => ({ ...t, isMe: false })) : s.teams;
      return { ...s, teams: [...teams, { id: newId(), name: a.name, isMe: a.isMe, leftover: a.leftover, roster: [], releasesKnown: false, manualBudget: null }] };
    }
    case 'removeTeam':
      return { ...s, teams: s.teams.filter(t => t.id !== a.teamId), log: s.log.filter(p => p.teamId !== a.teamId) };
    case 'updateTeam': {
      const teams = a.patch.isMe ? s.teams.map(t => ({ ...t, isMe: false })) : s.teams;
      return mapTeam({ ...s, teams }, a.teamId, t => ({ ...t, ...a.patch }));
    }
    case 'addOwned':
      return mapTeam(s, a.teamId, t => ({ ...t, roster: [...t.roster.filter(o => o.playerId !== a.playerId), { playerId: a.playerId, price: a.price, released: false }] }));
    case 'removeOwned':
      return mapTeam(s, a.teamId, t => ({ ...t, roster: t.roster.filter(o => o.playerId !== a.playerId) }));
    case 'toggleRelease':
      return mapTeam(s, a.teamId, t => ({ ...t, roster: t.roster.map(o => (o.playerId === a.playerId ? { ...o, released: !o.released } : o)) }));
    case 'markRelease':
      return mapTeam(s, a.teamId, t => ({ ...t, roster: t.roster.map(o => (a.playerIds.includes(o.playerId) ? { ...o, released: true } : o)) }));
    case 'setReleasesKnown':
      return mapTeam(s, a.teamId, t => ({ ...t, releasesKnown: a.known }));
    case 'setManualBudget': {
      const atSeq = s.log.reduce((m, p) => Math.max(m, p.seq), 0);
      return mapTeam(s, a.teamId, t => ({ ...t, manualBudget: a.value === null ? null : { value: a.value, atSeq } }));
    }
    case 'assign': {
      const seq = s.log.reduce((m, p) => Math.max(m, p.seq), 0) + 1;
      return { ...s, log: [...s.log, { seq, playerId: a.playerId, teamId: a.teamId, price: a.price }] };
    }
    case 'resolveAnomaly': {
      // Nessuna risposta ("Non lo so ancora"): il budget noto è sbagliato, quindi torna incerto (⚠).
      if (!a.playerIds.length && a.manual === null) return mapTeam(s, a.teamId, t => ({ ...t, releasesKnown: false, manualBudget: null }));
      let n = a.playerIds.length ? reduce(s, { type: 'markRelease', teamId: a.teamId, playerIds: a.playerIds }) : s;
      if (a.manual !== null) n = reduce(n, { type: 'setManualBudget', teamId: a.teamId, value: a.manual });
      return n;
    }
    case 'setTag':
      return { ...s, tags: { ...s.tags, [a.playerId]: a.tag } };
    case 'replaceState':
      return a.state;
    case 'undo':
      return s;
  }
}

export function apply(h: History, a: Action): History {
  if (a.type === 'undo') {
    if (!h.past.length) return h;
    return { present: h.past[h.past.length - 1], past: h.past.slice(0, -1) };
  }
  if (a.type === 'resolveAnomaly') return { present: reduce(h.present, a), past: h.past };
  return { present: reduce(h.present, a), past: [...h.past, h.present].slice(-MAX_UNDO) };
}

/** Da valutare PRIMA di applicare l'assegnazione. */
export function detectAnomaly(s: State, a: Extract<Action, { type: 'assign' }>): Anomaly | null {
  const t = s.teams.find(x => x.id === a.teamId);
  const p = playerById(s, a.playerId);
  if (!t || !p) return null;
  const active = t.roster.filter(o => !o.released);
  if (emptySlots(t, p.role, s) === 0) {
    return { teamId: t.id, role: p.role, reason: 'role_full', candidates: active.filter(o => playerById(s, o.playerId)?.role === p.role).map(o => o.playerId) };
  }
  if (a.price > budget(t, s)) return { teamId: t.id, role: p.role, reason: 'over_budget', candidates: active.map(o => o.playerId) };
  return null;
}

function isState(x: any): x is State {
  return x && typeof x === 'object' && x.config && Array.isArray(x.players) && Array.isArray(x.teams) && x.tags && Array.isArray(x.log);
}

export function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    const s = raw ? JSON.parse(raw) : null;
    return isState(s) ? s : emptyState();
  } catch { return emptyState(); }
}

/** false se il browser rifiuta il salvataggio (memoria piena, modalità privata…). */
export function save(s: State): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; }
}

export const exportJson = (s: State) => JSON.stringify(s, null, 1);

export function importJson(text: string): State {
  let s: unknown;
  try { s = JSON.parse(text); } catch { throw new Error('Backup non valido'); }
  if (!isState(s)) throw new Error('Backup non valido');
  return s;
}

export function useStore(): [State, (a: Action) => void, boolean, boolean] {
  const [h, setH] = useState<History>(() => ({ present: load(), past: [] }));
  const [saveFailed, setSaveFailed] = useState(false);
  const cur = useRef(h.present);
  cur.current = h.present;
  const cloud = useRef<{ push(s: State): void } | null>(null);
  useEffect(() => {
    startCloud(() => cur.current, s => { save(s); setH({ present: s, past: [] }); }).then(c => { cloud.current = c; }, () => {});
  }, []);
  // Un'altra scheda ha salvato: adotto il suo stato invece di sovrascriverlo al prossimo clic.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => { if (e.key === KEY) setH({ present: load(), past: [] }); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  const dispatch = (a: Action) => setH(prev => {
    const next = apply(prev, a);
    if (next.present !== prev.present) { setSaveFailed(!save(next.present)); cloud.current?.push(next.present); }
    return next;
  });
  return [h.present, dispatch, h.past.length > 0, saveFailed];
}
