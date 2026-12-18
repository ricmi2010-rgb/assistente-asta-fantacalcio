import { useState } from 'preact/hooks';
import type { Player, State, Team } from '../types';
import { ROLES } from '../types';
import { budget, budgetMaxEstimate, emptySlots, isCertain } from '../rules';
import { search } from '../search';

export type Dispatch = (a: import('../store').Action) => void;

export function BudgetLabel({ team, s }: { team: Team; s: State }) {
  const b = budget(team, s);
  if (isCertain(team)) return <span>{b}</span>;
  return <span title="Svincoli non ancora noti">≥ {b} <span class="warn">⚠</span> <small>(max {budgetMaxEstimate(team, s)})</small></span>;
}

export function Slots({ team, s }: { team: Team; s: State }) {
  return (
    <span class="slots">
      {ROLES.map(r => {
        const tot = s.config.roster[r];
        const have = tot - emptySlots(team, r, s);
        return <span key={r} class={have >= tot ? 'full' : ''}>{r} {have}/{tot}</span>;
      })}
    </span>
  );
}

export const RoleBadge = ({ p }: { p: Player }) => <span class={`role role-${p.role}`}>{p.role}</span>;

/** Ricerca con lista di risultati navigabile da tastiera. */
export function PlayerPicker({ s, onPick, label = 'Cerca giocatore', autoFocus = false, inputRef }: {
  s: State; onPick: (p: Player) => void; label?: string; autoFocus?: boolean; inputRef?: preact.RefObject<HTMLInputElement | null>;
}) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const results = search(q, s);
  const pick = (p: Player) => { onPick(p); setQ(''); setSel(0); };
  return (
    <div class="picker">
      <input aria-label={label} placeholder={label + '…'} value={q} autoFocus={autoFocus} ref={inputRef}
        autoComplete="off" spellcheck={false}
        onInput={e => { setQ((e.target as HTMLInputElement).value); setSel(0); }}
        onKeyDown={e => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setSel(i => Math.min(i + 1, results.length - 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setSel(i => Math.max(i - 1, 0)); }
          else if (e.key === 'Enter' && results[sel]) { e.preventDefault(); pick(results[sel]); }
          else if (e.key === 'Escape') setQ('');
        }} />
      {results.length > 0 && (
        <ul role="listbox" class="results">
          {results.map((p, i) => (
            <li key={p.id} role="option" aria-selected={i === sel} class={i === sel ? 'sel' : ''}
              onMouseDown={e => { e.preventDefault(); pick(p); }}>
              <RoleBadge p={p} /> {p.name} <small>{p.team}</small>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export const num = (v: string) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : 0; };
