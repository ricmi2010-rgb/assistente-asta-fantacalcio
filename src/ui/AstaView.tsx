import type { State } from '../types';
import type { Dispatch } from './common';

export function AstaView(_: { s: State; dispatch: Dispatch; canUndo: boolean }) {
  return <section><p class="hint">Schermata asta in arrivo.</p></section>;
}
