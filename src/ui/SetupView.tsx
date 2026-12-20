import { useState } from 'preact/hooks';
import type { State } from '../types';
import { ROLES } from '../types';
import { exportJson, importJson } from '../store';
import { num, type Dispatch } from './common';

export function SetupView({ s, dispatch, notify }: { s: State; dispatch: Dispatch; notify: (m: string) => void }) {
  const c = s.config;
  const [name, setName] = useState('');
  const [lo, setLo] = useState('');
  const [me, setMe] = useState(false);

  const add = (e: Event) => {
    e.preventDefault();
    if (!name.trim()) return;
    dispatch({ type: 'addTeam', name: name.trim(), isMe: me, leftover: num(lo) });
    setName(''); setLo(''); setMe(false);
  };

  const download = async () => {
    const filename = `asta-backup-${new Date().toISOString().slice(0, 16).replace(':', '')}.json`;
    const dl = await (window as any).claude?.use?.('downloads');
    if (dl) { try { await dl.save({ filename, data: exportJson(s) }); } catch { notify('Download annullato'); } return; }
    const blob = new Blob([exportJson(s)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const restore = async (f: File | undefined) => {
    if (!f) return;
    try { dispatch({ type: 'replaceState', state: importJson(await f.text()) }); notify('Backup ripristinato'); }
    catch (e) { notify((e as Error).message); }
  };

  return (
    <section>
      <h2>Lega</h2>
      <div class="grid">
        <label>Tipo asta
          <select value={c.mode} onChange={e => dispatch({ type: 'setConfig', config: { mode: (e.target as HTMLSelectElement).value as any } })}>
            <option value="riparazione">Riparazione</option>
            <option value="principale">Principale</option>
          </select>
        </label>
        {c.mode === 'principale'
          ? <label>Crediti iniziali<input type="number" value={c.credits} onChange={e => dispatch({ type: 'setConfig', config: { credits: num((e.target as HTMLInputElement).value) } })} /></label>
          : <>
            <label>Bonus riparazione<input type="number" value={c.repairBonus} onChange={e => dispatch({ type: 'setConfig', config: { repairBonus: num((e.target as HTMLInputElement).value) } })} /></label>
            <label>Metà svincolati
              <select value={c.halfRounding} onChange={e => dispatch({ type: 'setConfig', config: { halfRounding: (e.target as HTMLSelectElement).value as any } })}>
                <option value="down">arrotonda per difetto</option>
                <option value="up">arrotonda per eccesso</option>
              </select>
            </label>
          </>}
        {ROLES.map(r => (
          <label key={r}>Rosa {r}<input type="number" min={0} value={c.roster[r]}
            onChange={e => dispatch({ type: 'setConfig', config: { roster: { ...c.roster, [r]: num((e.target as HTMLInputElement).value) } } })} /></label>
        ))}
      </div>

      <h2>Partecipanti ({s.teams.length})</h2>
      <div class="tablewrap"><table class="teamsTable">
        <thead><tr><th>Squadra</th><th>{c.mode === 'riparazione' ? 'Crediti avanzati' : ''}</th><th></th></tr></thead>
        <tbody>
          {s.teams.map(t => (
            <tr key={t.id}>
              <td>
                <input value={t.name} aria-label={`Nome ${t.name}`} onChange={e => dispatch({ type: 'updateTeam', teamId: t.id, patch: { name: (e.target as HTMLInputElement).value } })} />
                {t.isMe ? <strong class="me"> (io)</strong> : <button class="link" onClick={() => dispatch({ type: 'updateTeam', teamId: t.id, patch: { isMe: true } })}>sono io</button>}
              </td>
              <td>{c.mode === 'riparazione' && <input type="number" value={t.leftover} aria-label={`Crediti avanzati ${t.name}`}
                onChange={e => dispatch({ type: 'updateTeam', teamId: t.id, patch: { leftover: num((e.target as HTMLInputElement).value) } })} />}</td>
              <td><button class="danger" onClick={() => dispatch({ type: 'removeTeam', teamId: t.id })}>Elimina</button></td>
            </tr>
          ))}
        </tbody>
      </table></div>
      <form class="row" onSubmit={add}>
        <input aria-label="Nome squadra" placeholder="Nome squadra" value={name} onInput={e => setName((e.target as HTMLInputElement).value)} />
        {c.mode === 'riparazione' && <input aria-label="Crediti avanzati" type="number" placeholder="Crediti avanzati" value={lo} onInput={e => setLo((e.target as HTMLInputElement).value)} />}
        <label class="check"><input type="checkbox" aria-label="Sono io" checked={me} onChange={e => setMe((e.target as HTMLInputElement).checked)} /> Sono io</label>
        <button type="submit">Aggiungi squadra</button>
      </form>

      <h2>Backup</h2>
      <p class="hint">Tutto si salva da solo in questo browser. Esporta un backup prima dell'asta e dopo ogni fase importante.</p>
      <div class="row">
        <button onClick={download}>Esporta backup</button>
        <label class="button">Importa backup<input type="file" accept=".json" hidden onChange={e => restore((e.target as HTMLInputElement).files?.[0])} /></label>
      </div>
    </section>
  );
}
