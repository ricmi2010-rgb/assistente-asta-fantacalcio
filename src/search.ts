import type { Player, State } from './types';
import { normalize } from './listone';
import { isAvailable } from './valuation';

const normCache = new WeakMap<Player, string>();
const norm = (p: Player) => {
  let n = normCache.get(p);
  if (n === undefined) { n = normalize(p.name); normCache.set(p, n); }
  return n;
};

/** 0 = il nome inizia con q, 1 = una parola inizia con q, 2 = q contenuto, -1 = nessuna corrispondenza. */
function rank(name: string, q: string): number {
  if (name.startsWith(q)) return 0;
  if (name.split(/[\s.-]+/).some(w => w.startsWith(q))) return 1;
  return name.includes(q) ? 2 : -1;
}

export function search(q: string, s: State, limit = 8): Player[] {
  const nq = normalize(q);
  if (nq.length < 2) return [];
  return s.players
    .map(p => ({ p, r: rank(norm(p), nq), avail: isAvailable(p.id, s) }))
    .filter(x => x.r >= 0)
    .sort((a, b) => Number(b.avail) - Number(a.avail) || a.r - b.r || b.p.fvm - a.p.fvm)
    .slice(0, limit)
    .map(x => x.p);
}
