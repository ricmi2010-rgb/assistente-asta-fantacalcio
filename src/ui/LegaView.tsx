import type { State } from '../types';
import { ROLES } from '../types';
import { budget, emptySlots, isCertain, totalEmpty, capFor } from '../rules';
import { BudgetLabel, num, type Dispatch } from './common';

export function LegaView({ s, dispatch }: { s: State; dispatch: Dispatch }) {
  return (
    <section>
      <div class="tablewrap"><table class="lega">
        <thead><tr><th>Squadra</th><th>Budget</th>{ROLES.map(r => <th key={r}>{r} liberi</th>)}<th>Spesa max</th><th>Budget da Fantalab</th></tr></thead>
        <tbody>
          {s.teams.map(t => (
            <tr key={t.id} class={t.isMe ? 'me' : ''}>
              <td>{t.name}{t.isMe ? ' (io)' : ''}</td>
              <td><BudgetLabel team={t} s={s} /></td>
              {ROLES.map(r => <td key={r} class={emptySlots(t, r, s) ? '' : 'muted'}>{emptySlots(t, r, s)}</td>)}
              <td>{capFor(budget(t, s), totalEmpty(t, s), s.config.minBid)}{isCertain(t) ? '' : '+'}</td>
              <td>
                <input type="number" class="small" aria-label={`Budget Fantalab ${t.name}`} placeholder="—"
                  value={t.manualBudget ? budget(t, s) : ''}
                  onChange={e => { const v = (e.target as HTMLInputElement).value; dispatch({ type: 'setManualBudget', teamId: t.id, value: v === '' ? null : num(v) }); }} />
              </td>
            </tr>
          ))}
        </tbody>
      </table></div>
      <p class="hint">"⚠" = svincoli non ancora noti: il budget mostrato è il minimo sicuro. Se Fantalab mostra i crediti di qualcuno, scrivili in "Budget da Fantalab": diventano certi.</p>
    </section>
  );
}
