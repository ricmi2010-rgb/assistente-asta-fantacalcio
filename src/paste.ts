import type { State } from './types';
import { normalize } from './listone';

export interface PasteResult { matched: { playerId: string; price: number; line: string }[]; unmatched: string[]; }

/** Una riga per giocatore: "Nome;prezzo", "Nome<TAB>prezzo" o "Nome prezzo". */
export function parseRosterText(text: string, s: State): PasteResult {
  const out: PasteResult = { matched: [], unmatched: [] };
  const byName = new Map(s.players.map(p => [normalize(p.name), p]));
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^(.*?)[\s;,]+(\d+)$/);
    const name = m ? normalize(m[1]) : '';
    const exact = name ? byName.get(name) : undefined;
    const p = exact ?? (name.length >= 3 ? [...byName.entries()].find(([n]) => n.startsWith(name) || n.split(' ').includes(name))?.[1] : undefined);
    if (m && p) out.matched.push({ playerId: p.id, price: Number(m[2]), line: raw.trimEnd() });
    else out.unmatched.push(raw.trimEnd());
  }
  return out;
}
