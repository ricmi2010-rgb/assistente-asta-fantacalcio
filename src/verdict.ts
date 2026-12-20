import type { State } from './types';
import { budgetMaxEstimate, capFor, emptySlots, isCertain, maxBid, playerById, totalEmpty } from './rules';
import { myValue } from './valuation';

export interface RivalInfo { teamId: string; name: string; cap: number; capMax: number; certain: boolean; mayRelease: boolean; }
export interface Verdict { kind: 'VAI' | 'LASCIA' | 'FAI_SALIRE'; upTo: number; value: number; reason: string; rivals: RivalInfo[]; uncertain: boolean; }

export function verdict(playerId: string, s: State): Verdict {
  const p = playerById(s, playerId);
  const me = s.teams.find(t => t.isMe);
  const value = myValue(playerId, s);
  const out = (kind: Verdict['kind'], upTo: number, reason: string, rivals: RivalInfo[] = [], uncertain = false): Verdict =>
    ({ kind, upTo: Math.max(0, upTo), value, reason, rivals, uncertain });
  if (!p) return out('LASCIA', 0, 'Giocatore non trovato');
  if (!me) return out('LASCIA', 0, 'Imposta la tua squadra ("sono io") nelle Impostazioni');

  const rivals: RivalInfo[] = [];
  for (const t of s.teams) {
    if (t.isMe) continue;
    const empty = emptySlots(t, p.role, s);
    const certain = isCertain(t);
    if (empty === 0 && certain) continue;
    const mayRelease = empty === 0;
    const total = totalEmpty(t, s) + (mayRelease ? 1 : 0);
    rivals.push({
      teamId: t.id, name: t.name, certain, mayRelease,
      cap: maxBid(t, p.role, s),
      capMax: capFor(budgetMaxEstimate(t, s), total, s.config.minBid),
    });
  }
  rivals.sort((a, b) => b.capMax - a.capMax);
  const uncertain = rivals.some(r => !r.certain);

  const tag = s.tags[playerId]?.tag ?? 'neutro';
  if (tag === 'evita') return out('LASCIA', 0, 'Segnato come Evita', rivals, uncertain);
  if (emptySlots(me, p.role, s) === 0) return out('LASCIA', 0, `Ruolo ${p.role} già completo`, rivals, uncertain);
  const myCap = maxBid(me, p.role, s);
  const upTo = Math.min(value, myCap);
  if (upTo < s.config.minBid) return out('LASCIA', 0, `Budget insufficiente: devi tenere crediti per gli altri slot`, rivals, uncertain);

  const strong = rivals.filter(r => r.cap >= upTo).sort((a, b) => b.cap - a.cap)[0];
  const push = Math.floor(upTo * s.config.pushFactor);
  if (tag === 'neutro' && strong && push >= s.config.minBid) {
    return out('FAI_SALIRE', push,
      `${strong.name} ne ha bisogno e può spendere ${strong.cap}: fallo pagare`, rivals, uncertain);
  }

  const parts = [`Vale ${value} per te, puoi spendere fino a ${myCap}.`];
  const maxCap = Math.max(0, ...rivals.map(r => r.cap));
  if (!uncertain && maxCap < upTo) parts.push(`Nessuno può superare ${maxCap}: basta ${Math.max(s.config.minBid, maxCap + 1)}.`);
  const unsure = rivals.find(r => !r.certain && r.capMax >= upTo) ?? rivals.find(r => !r.certain);
  if (unsure) parts.push(`⚠ ${unsure.name} potrebbe avere fino a ${unsure.capMax}.`);
  return out('VAI', upTo, parts.join(' '), rivals, uncertain);
}
