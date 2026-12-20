import { describe, it, expect, vi } from 'vitest';
import { connectCloud } from '../src/cloud';
import { emptyState } from '../src/store';

function fakeDoc() {
  let cb: (s: any) => void = () => {};
  const writes: any[] = [];
  return {
    writes,
    emit: (data: any, fromCache = false) => cb({ exists: data !== null, data: () => data, metadata: { fromCache } }),
    doc: { onSnapshot: (f: any) => { cb = f; return () => {}; }, set: vi.fn(async (d: any) => { writes.push(d); }) },
  };
}

describe('connectCloud', () => {
  it('adopts the remote state, ignores its own echo, and never writes before the first server read', async () => {
    const f = fakeDoc();
    const got: any[] = [];
    const local = { ...emptyState(), log: [{ seq: 1, playerId: 'x', teamId: 't', price: 3 }] };
    const c = connectCloud(f.doc, () => local, s => got.push(s));
    c.push(local);
    expect(f.writes).toHaveLength(0);             // nessuna lettura ancora
    f.emit(null, true);                            // cache vuota: non basta
    expect(f.writes).toHaveLength(0);
    f.emit(null, false);                           // server: vuoto → carico il locale
    expect(f.writes).toHaveLength(1);
    f.emit(f.writes[0], false);                    // eco della mia scrittura
    expect(got).toHaveLength(0);
    const other = { ...emptyState(), log: [] };
    f.emit({ state: other }, false);               // modifica da un altro dispositivo
    expect(got).toEqual([other]);
  });
});
