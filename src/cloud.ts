import type { State } from './types';

interface Snap { exists: boolean; data(): any; metadata: { fromCache: boolean } }
interface Doc { onSnapshot(cb: (s: Snap) => void, err?: (e: unknown) => void): unknown; set(d: unknown): Promise<unknown> }

/**
 * Sincronizza lo stato con un documento del database dell'account (pagina online).
 * shortcut: l'ultimo che salva vince e le modifiche fatte prima della prima lettura dal server si perdono,
 * va bene per una persona su 1-2 dispositivi; con più persone servirebbe un documento per acquisto.
 */
export function connectCloud(doc: Doc, getLocal: () => State, onRemote: (s: State) => void) {
  let ready = false;
  let last = '';
  doc.onSnapshot(snap => {
    if (snap.metadata.fromCache) return;
    const first = !ready;
    ready = true;
    if (!snap.exists) { if (first) write(getLocal()); return; }
    const json = JSON.stringify(snap.data().state);
    if (json === last) return;
    last = json;
    onRemote(snap.data().state);
  });
  function write(s: State) {
    last = JSON.stringify(s);
    doc.set({ state: s }).catch(() => {});
  }
  return { push(s: State) { if (ready) write(s); } };
}

/** Collega il cloud solo se la pagina gira su claude.ai con il database dichiarato. */
export async function startCloud(getLocal: () => State, onRemote: (s: State) => void) {
  const c = (window as any).claude;
  if (!c?.use) return null;
  const [db, user] = await Promise.all([c.use('db'), c.use('user')]);
  if (!db || !user) return null;
  return connectCloud(db.doc(`data/users/${await user.id()}/state`), getLocal, onRemote);
}
