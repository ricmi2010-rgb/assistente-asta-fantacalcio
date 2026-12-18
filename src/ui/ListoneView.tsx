import { useState } from 'preact/hooks';
import type { Role, State, Tag } from '../types';
import { ROLES } from '../types';
import { parseListone, readFile, normalize } from '../listone';
import { isAvailable, myValue } from '../valuation';
import { num, RoleBadge, type Dispatch } from './common';

export function ListoneView({ s, dispatch }: { s: State; dispatch: Dispatch }) {
  const [msg, setMsg] = useState('');
  const [role, setRole] = useState<Role | ''>('');
  const [q, setQ] = useState('');
  const [onlyFree, setOnlyFree] = useState(true);

  const load = async (f: File | undefined) => {
    if (!f) return;
    try {
      const r = parseListone(await readFile(f));
      if (s.players.length && !confirm('Sostituire il listone attuale? Rose e acquisti restano, ma i giocatori assenti dal nuovo file spariranno dai conteggi.')) return;
      dispatch({ type: 'importPlayers', players: r.players });
      setMsg(`${r.players.length} giocatori caricati` + (r.skipped ? `, ${r.skipped} righe ignorate` : '') +
        (r.usedQuotazioneAsFvm ? '. FVM non trovato: uso la quotazione come valore.' : '.'));
    } catch (e) { setMsg('Errore: ' + (e as Error).message); }
  };

  const nq = normalize(q);
  const rows = s.players
    .filter(p => (!role || p.role === role) && (!nq || normalize(p.name).includes(nq) || normalize(p.team).includes(nq)) && (!onlyFree || isAvailable(p.id, s)))
    .sort((a, b) => b.fvm - a.fvm);

  return (
    <section>
      <div class="row">
        <label class="button primary">Carica listone (Excel o CSV)
          <input type="file" aria-label="Carica listone" accept=".xlsx,.xls,.csv" hidden onChange={e => load((e.target as HTMLInputElement).files?.[0])} />
        </label>
        {msg && <span class="notice">{msg}</span>}
      </div>
      {!s.players.length && <p class="hint">Scarica il listone quotazioni da Fantacalcio.it (file Excel con le colonne R, Nome, Squadra, Qt.A, FVM) e caricalo qui.</p>}
      {s.players.length > 0 && <>
        <div class="row">
          <select aria-label="Filtra ruolo" value={role} onChange={e => setRole((e.target as HTMLSelectElement).value as Role | '')}>
            <option value="">Tutti i ruoli</option>{ROLES.map(r => <option key={r} value={r}>{r}</option>)}
          </select>
          <input aria-label="Filtra nome" placeholder="Nome o squadra…" value={q} onInput={e => setQ((e.target as HTMLInputElement).value)} />
          <label class="check"><input type="checkbox" checked={onlyFree} onChange={e => setOnlyFree((e.target as HTMLInputElement).checked)} /> Solo liberi</label>
          <span class="hint">{rows.length} giocatori</span>
        </div>
        <div class="tablewrap"><table class="listone">
          <thead><tr><th>R</th><th>Nome</th><th>Squadra</th><th>FVM</th><th>Valore</th><th>Etichetta</th><th>Mio max</th></tr></thead>
          <tbody>
            {rows.slice(0, 200).map(p => {
              const t = s.tags[p.id] ?? { tag: 'neutro' as Tag, myMax: null };
              return (
                <tr key={p.id} class={`tag-${t.tag}`}>
                  <td><RoleBadge p={p} /></td><td>{p.name}</td><td>{p.team}</td><td>{p.fvm}</td><td>{myValue(p.id, s)}</td>
                  <td>
                    <select aria-label={`Etichetta ${p.name}`} value={t.tag} onChange={e => dispatch({ type: 'setTag', playerId: p.id, tag: { ...t, tag: (e.target as HTMLSelectElement).value as Tag } })}>
                      <option value="neutro">Neutro</option><option value="obiettivo">Obiettivo</option><option value="evita">Evita</option>
                    </select>
                  </td>
                  <td><input type="number" class="small" aria-label={`Mio max ${p.name}`} value={t.myMax ?? ''}
                    onChange={e => { const v = (e.target as HTMLInputElement).value; dispatch({ type: 'setTag', playerId: p.id, tag: { ...t, myMax: v === '' ? null : num(v) } }); }} /></td>
                </tr>
              );
            })}
          </tbody>
        </table></div>
        {rows.length > 200 && <p class="hint">Mostro i primi 200: usa i filtri.</p>}
      </>}
    </section>
  );
}
