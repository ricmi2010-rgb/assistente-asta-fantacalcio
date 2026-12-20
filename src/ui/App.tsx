import { useEffect, useState } from 'preact/hooks';
import { useStore } from '../store';
import { SetupView } from './SetupView';
import { ListoneView } from './ListoneView';
import { SvincoliView } from './SvincoliView';
import { LegaView } from './LegaView';
import { AstaView } from './AstaView';
import './styles.css';

const TABS = ['Asta', 'Svincoli', 'Lega', 'Listone', 'Impostazioni'] as const;
type TabName = typeof TABS[number];

export function App() {
  const [s, dispatch, canUndo, saveFailed] = useStore();
  const [tab, setTab] = useState<TabName>(s.players.length && s.teams.length ? 'Asta' : 'Impostazioni');
  const [toast, setToast] = useState('');
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(''), 3000); return () => clearTimeout(id); }, [toast]);

  return (
    <div class="app">
      <nav>
        {TABS.map(t => <button key={t} class={t === tab ? 'active' : ''} aria-current={t === tab} onClick={() => setTab(t)}>{t}</button>)}
      </nav>
      {saveFailed && <div class="savefail" role="alert">⚠ Salvataggio non riuscito in questo browser: vai in Impostazioni ed esporta subito un backup.</div>}
      <main>
        {tab === 'Asta' && <AstaView s={s} dispatch={dispatch} canUndo={canUndo} />}
        {tab === 'Svincoli' && <SvincoliView s={s} dispatch={dispatch} />}
        {tab === 'Lega' && <LegaView s={s} dispatch={dispatch} />}
        {tab === 'Listone' && <ListoneView s={s} dispatch={dispatch} />}
        {tab === 'Impostazioni' && <SetupView s={s} dispatch={dispatch} notify={setToast} />}
      </main>
      {toast && <div class="toast" role="status">{toast}</div>}
    </div>
  );
}
