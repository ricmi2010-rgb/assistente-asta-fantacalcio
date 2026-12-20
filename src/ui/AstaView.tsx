import { useEffect, useRef, useState } from 'preact/hooks';
import type { Player, State } from '../types';
import { budget, maxBid, playerById, isCertain, capFor, totalEmpty } from '../rules';
import { verdict } from '../verdict';
import { detectAnomaly, type Anomaly } from '../store';
import { isAvailable, ownerOf } from '../valuation';
import { num, PlayerPicker, RoleBadge, Slots, type Dispatch } from './common';

const LABEL = { VAI: 'VAI', FAI_SALIRE: 'FAI SALIRE', LASCIA: 'LASCIA' } as const;

export function AstaView({ s, dispatch, canUndo }: { s: State; dispatch: Dispatch; canUndo: boolean }) {
  const me = s.teams.find(t => t.isMe);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [price, setPrice] = useState('');
  const [anomaly, setAnomaly] = useState<(Anomaly & { playerId: string; price: number }) | null>(null);
  const [checked, setChecked] = useState<string[]>([]);
  const [manual, setManual] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const priceRef = useRef<HTMLInputElement>(null);

  const focusSearch = () => setTimeout(() => searchRef.current?.focus());
  useEffect(() => { focusSearch(); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLInputElement;
      const typing = (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && el.value !== '';
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); undo(); }
      if (e.key === 'Escape') { setPlayerId(null); setAnomaly(null); focusSearch(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!me) return <section><p class="hint">Vai in Impostazioni: aggiungi i partecipanti e segna quale squadra sei tu.</p></section>;
  if (!s.players.length) return <section><p class="hint">Carica il listone nella scheda Listone.</p></section>;

  const p = playerId ? playerById(s, playerId) : undefined;
  const v = p ? verdict(p.id, s) : null;
  const free = p ? isAvailable(p.id, s) : false;
  const priceOk = /^\d+$/.test(price) && Number(price) >= s.config.minBid;
  const holder = p && !free ? ownerOf(p.id, s) : undefined;

  function undo() { dispatch({ type: 'undo' }); setAnomaly(null); }

  const pick = (pl: Player) => { setPlayerId(pl.id); setPrice(''); setAnomaly(null); setTimeout(() => priceRef.current?.focus()); };

  const assign = (teamId: string) => {
    if (!p) return;
    const a = { type: 'assign' as const, playerId: p.id, teamId, price: Number(price) };
    const an = detectAnomaly(s, a);
    dispatch(a);
    if (an) { setAnomaly({ ...an, playerId: p.id, price: a.price }); setChecked([]); setManual(''); return; }
    setPlayerId(null); setPrice(''); focusSearch();
  };

  const confirmAnomaly = (unknown = false) => {
    if (!anomaly) return;
    dispatch({ type: 'resolveAnomaly', teamId: anomaly.teamId, playerIds: unknown ? [] : checked, manual: unknown || manual === '' ? null : num(manual) });
    setAnomaly(null); setPlayerId(null); setPrice(''); focusSearch();
  };
  const rejectAnomaly = () => { undo(); setTimeout(() => priceRef.current?.focus()); };

  const anomalyTeam = anomaly ? s.teams.find(t => t.id === anomaly.teamId) : undefined;
  const recent = [...s.log].reverse().slice(0, 6);

  return (
    <section class="asta">
      <div class="mybar">
        <span>Budget <strong data-testid="asta-budget">{budget(me, s)}</strong></span>
        <span>Spesa max <strong>{capFor(budget(me, s), totalEmpty(me, s), s.config.minBid)}</strong></span>
        <Slots team={me} s={s} />
      </div>

      <PlayerPicker s={s} label="Giocatore chiamato" onPick={pick} inputRef={searchRef} />

      {p && v && (
        <div class={`verdict v-${v.kind}`} data-testid="verdict">
          <div class="who"><RoleBadge p={p} /> <strong>{p.name}</strong> <small>{p.team} · FVM {p.fvm} · valore {v.value}</small></div>
          {!free && !holder && <div class="warn">Già assegnato.</div>}
          {holder && (
            <div class="holder">
              <span class="warn">In rosa di {holder.name}{holder.isMe ? ' (tua)' : ''}. L'ha svincolato?</span>
              <button onClick={() => { dispatch({ type: 'markRelease', teamId: holder.id, playerIds: [p.id] }); setTimeout(() => priceRef.current?.focus()); }}>Sì, svincolato</button>
            </div>
          )}
          <div class="big">{LABEL[v.kind]}{v.kind !== 'LASCIA' && <> fino a <span class="num">{v.upTo}</span></>}</div>
          <div class="reason">{v.reason}</div>
          {v.rivals.length > 0 && (
            <ul class="rivals">
              {v.rivals.slice(0, 6).map(r => (
                <li key={r.teamId}>
                  {r.name}: max <strong>{r.cap}</strong>
                  {!r.certain && r.capMax > r.cap && <span class="warn"> ⚠ fino a {r.capMax}{r.mayRelease ? ' (se svincola)' : ''}</span>}
                </li>
              ))}
            </ul>
          )}
          {v.rivals.length === 0 && <div class="hint">Nessun rivale ha bisogno di questo ruolo.</div>}
        </div>
      )}

      {p && free && !anomaly && (
        <div class="assign">
          <label>Prezzo finale<input ref={priceRef} type="number" class="small" value={price} min={s.config.minBid}
            onInput={e => setPrice((e.target as HTMLInputElement).value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); ((document.querySelector('.teams button.primary') ?? document.querySelector('.teams button')) as HTMLButtonElement | null)?.focus(); } }} /></label>
          {price !== '' && !priceOk && <span class="warn">Prezzo intero, almeno {s.config.minBid}</span>}
          <div class="teams">
            {s.teams.map(t => (
              <button key={t.id} class={t.isMe ? 'primary' : ''} disabled={!priceOk} aria-label={`Assegna a ${t.name}`} onClick={() => assign(t.id)}>
                {t.name}<small>{maxBid(t, p.role, s)}{isCertain(t) ? '' : '+'}</small>
              </button>
            ))}
          </div>
        </div>
      )}

      {anomaly && anomalyTeam && (
        <div class="anomaly" role="alertdialog" aria-label="Ha svincolato?">
          <h3>Ha svincolato?</h3>
          <p>{anomaly.reason === 'role_full'
            ? `${anomalyTeam.name} aveva già il reparto ${anomaly.role} completo.`
            : `${anomalyTeam.name} ha speso ${anomaly.price}, ma risultava avere ${budget(anomalyTeam, { ...s, log: s.log.slice(0, -1) })} crediti.`} Seleziona i giocatori svincolati.</p>
          <div class="cands">
            {anomaly.candidates.map(id => {
              const c = playerById(s, id); if (!c) return null;
              return <label class="check" key={id}><input type="checkbox" aria-label={`Svincolato ${c.name}`} checked={checked.includes(id)}
                onChange={e => setChecked(x => (e.target as HTMLInputElement).checked ? [...x, id] : x.filter(y => y !== id))} /> <RoleBadge p={c} /> {c.name} <small>pagato {anomalyTeam.roster.find(o => o.playerId === id)?.price}</small></label>;
            })}
          </div>
          <label>Oppure budget attuale letto su Fantalab<input type="number" class="small" value={manual} onInput={e => setManual((e.target as HTMLInputElement).value)} /></label>
          <div class="row">
            <button class="primary" onClick={() => confirmAnomaly()}>Conferma</button>
            <button onClick={() => confirmAnomaly(true)}>Non lo so ancora</button>
            <button class="danger" onClick={rejectAnomaly}>No, è un errore</button>
          </div>
        </div>
      )}

      <div class="row">
        <button onClick={undo} disabled={!canUndo}>Annulla ultimo</button>
        <span class="hint">Invio = scegli · Esc = pulisci · Ctrl+Z = annulla</span>
      </div>

      {recent.length > 0 && <>
        <h3>Ultime aggiudicazioni</h3>
        <ul class="log">
          {recent.map(x => { const pl = playerById(s, x.playerId); const t = s.teams.find(tt => tt.id === x.teamId);
            return <li key={x.seq}>{pl && <RoleBadge p={pl} />} {pl?.name ?? '?'} → {t?.name ?? '?'} <strong>{x.price}</strong></li>; })}
        </ul>
      </>}
      <p class="hint">"+" accanto a una squadra = budget incerto (svincoli non ancora noti).</p>
    </section>
  );
}
