import type { Player, State } from './types';
import { normalize } from './listone';

export interface PasteResult { matched: { playerId: string; price: number; line: string }[]; unmatched: string[]; }

function candidates(name: string, team: string, s: State): Player[] {
  const byTeam = (ps: Player[]) => (team ? ps.filter(p => normalize(p.team) === team) : ps);
  const exact = byTeam(s.players.filter(p => normalize(p.name) === name));
  if (exact.length || name.length < 3) return exact;
  return byTeam(s.players.filter(p => { const n = normalize(p.name); return n.startsWith(name) || n.split(/[\s.]+/).includes(name); }));
}

/** Una riga per giocatore: "Nome;prezzo", "Nome<TAB>prezzo", "Nome prezzo"; omonimi: "Nome (Squadra);prezzo". */
export function parseRosterText(text: string, s: State): PasteResult {
  const out: PasteResult = { matched: [], unmatched: [] };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trimEnd();
    if (!line.trim()) continue;
    const m = line.trim().match(/^(.*?)\s*(?:\(([^)]*)\))?[\s;,]+(\d+)$/);
    if (!m) { out.unmatched.push(line); continue; }
    const found = candidates(normalize(m[1]), m[2] ? normalize(m[2]) : '', s);
    if (found.length === 1) out.matched.push({ playerId: found[0].id, price: Number(m[3]), line });
    else if (found.length > 1) out.unmatched.push(`${line} (ambiguo: ${found.map(p => `${p.name} ${p.team} ${p.role}`).join(', ')})`);
    else out.unmatched.push(line);
  }
  return out;
}
