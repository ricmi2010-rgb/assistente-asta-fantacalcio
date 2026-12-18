import { useState } from 'preact/hooks';
import type { Player, State } from '../types';
import { ROLES } from '../types';
import { half, playerById } from '../rules';
import { parseRosterText } from '../paste';
import { BudgetLabel, num, PlayerPicker, RoleBadge, Slots, type Dispatch } from './common';

export function SvincoliView({ s, dispatch }: { s: State; dispatch: Dispatch }) {
  const [teamId, setTeamId] = useState(s.teams.find(t => t.isMe)?.id ?? s.teams[0]?.id ?? '');
  const [picked, setPicked] = useState<Player | null>(null);
  const [price, setPrice] = useState('');
  const [paste, setPaste] = useState('');
  const [unmatched, setUnmatched] = useState<string[]>([]);
  const t = s.teams.find(x => x.id === teamId) ?? s.teams[0];
  if (!t) return <section><p class="hint">Aggiungi prima i partecipanti in Impostazioni.</p></section>;

  const addOne = (e: Event) => {
    e.preventDefault();
    if (!picked) return;
    dispatch({ type: 'addOwned', teamId: t.id, playerId: picked.id, price: num(price) });
    setPicked(null); setPrice('');
  };
  const addPasted = () => {
    const r = parseRosterText(paste, s);
    r.matched.forEach(m => dispatch({ type: 'addOwned', teamId: t.id, playerId: m.playerId, price: m.price }));
    setUnmatched(r.unmatched);
    setPaste(r.unmatched.join('\n'));
  };

  const owners = new Map(s.teams.flatMap(x => x.roster.filter(o => !o.released).map(o => [o.playerId, x] as const)));

  return (
    <section>
      <div class="row">
        <label>Squadra
          <select aria-label="Squadra" value={t.id} onChange={e => setTeamId((e.target as HTMLSelectElement).value)}>
            {s.teams.map(x => <option key={x.id} value={x.id}>{x.name}{x.isMe ? ' (io)' : ''}</option>)}
          </select>
        </label>
        <div class="stat">Budget: <strong data-testid="my-budget"><BudgetLabel team={t} s={s} /></strong></div>
        <Slots team={t} s={s} />
        {!t.isMe && <label class="check"><input type="checkbox" checked={t.releasesKnown}
          onChange={e => dispatch({ type: 'setReleasesKnown', teamId: t.id, known: (e.target as HTMLInputElement).checked })} /> Svincoli confermati</label>}
      </div>
      {s.config.mode === 'riparazione' && <p class="hint">Budget = {t.leftover} avanzati + {s.config.repairBonus} bonus + metà del prezzo dei giocatori spuntati come svincolati.</p>}

      <h3>Rosa</h3>
      <div class="tablewrap"><table>
        <thead><tr><th>R</th><th>Giocatore</th><th>Pagato</th><th>Rientro</th><th>Svincola</th><th></th></tr></thead>
        <tbody>
          {ROLES.flatMap(r => t.roster.filter(o => playerById(s, o.playerId)?.role === r)).map(o => {
            const p = playerById(s, o.playerId)!;
            return (
              <tr key={o.playerId} class={o.released ? 'released' : ''}>
                <td><RoleBadge p={p} /></td><td>{p.name} <small>{p.team}</small></td><td>{o.price}</td>
                <td>{o.released ? `+${half(o.price, s.config.halfRounding)}` : ''}</td>
                <td><input type="checkbox" aria-label={`Svincola ${p.name}`} checked={o.released} onChange={() => dispatch({ type: 'toggleRelease', teamId: t.id, playerId: o.playerId })} /></td>
                <td><button class="link" onClick={() => dispatch({ type: 'removeOwned', teamId: t.id, playerId: o.playerId })}>togli</button></td>
              </tr>
            );
          })}
        </tbody>
      </table></div>
      {t.roster.some(o => !playerById(s, o.playerId)) && <p class="warn">Alcuni giocatori della rosa non sono nel listone attuale.</p>}

      <h3>Aggiungi giocatore</h3>
      <form class="row" onSubmit={addOne}>
        {picked
          ? <span class="chip"><RoleBadge p={picked} /> {picked.name} <button type="button" class="link" onClick={() => setPicked(null)}>✕</button></span>
          : <PlayerPicker s={s} onPick={p => { setPicked(p); setTimeout(() => (document.querySelector('[aria-label="Prezzo pagato"]') as HTMLInputElement)?.focus()); }} />}
        <input aria-label="Prezzo pagato" type="number" class="small" placeholder="Prezzo" value={price} onInput={e => setPrice((e.target as HTMLInputElement).value)} />
        <button type="submit" disabled={!picked}>Aggiungi in rosa</button>
        {picked && owners.get(picked.id) && owners.get(picked.id)!.id !== t.id && <span class="warn">Già nella rosa di {owners.get(picked.id)!.name}</span>}
      </form>
      <details>
        <summary>Incolla rosa intera</summary>
        <p class="hint">Una riga per giocatore: <code>Nome;prezzo</code> (vanno bene anche tab o spazio).</p>
        <textarea aria-label="Incolla rosa" rows={8} value={paste} onInput={e => setPaste((e.target as HTMLTextAreaElement).value)} />
        <button onClick={addPasted}>Aggiungi righe</button>
        {unmatched.length > 0 && <p class="warn">Non riconosciute ({unmatched.length}): correggi il nome o aggiungile a mano.</p>}
      </details>
    </section>
  );
}
