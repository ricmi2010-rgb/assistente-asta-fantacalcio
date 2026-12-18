# Assistente Asta Fantacalcio — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pagina web offline (un solo file HTML) che consiglia in tempo reale VAI / LASCIA / FAI SALIRE durante l'asta di riparazione e l'asta principale di una lega Classic.

**Architecture:** Logica pura in moduli TypeScript testati (regole budget, valutazione, rivali, verdetto, store), UI Preact sopra uno store con salvataggio automatico in localStorage. Vite + `vite-plugin-singlefile` producono `dist/index.html` autosufficiente, apribile da file e senza rete.

**Tech Stack:** TypeScript, Preact, Vite, vite-plugin-singlefile, Vitest (+ jsdom per i test di store), `xlsx` (SheetJS, da npm) per CSV/Excel.

**Spec:** `docs/specs/2026-12-18-assistente-asta-design.md`

## Global Constraints

- Tutto il testo dell'interfaccia in italiano.
- Nessuna chiamata di rete a runtime: `dist/index.html` deve funzionare aperto da `file://` senza internet.
- Ruoli `P` `D` `C` `A`; rosa di default `{P:3, D:8, C:8, A:6}`; crediti asta principale 500; offerta minima 1.
- Riparazione: budget = crediti avanzati + metà prezzo pagato di ogni svincolato (arrotondamento per difetto di default, configurabile) + 50. Stessa regola per i ceduti all'estero.
- Obiettivo = valore +15%. Evita = mai VAI né FAI SALIRE.
- Nessun budget o tetto può essere negativo; nessun tetto può lasciare una squadra senza crediti per completare la rosa.
- Verdetto visibile in meno di ~3 secondi: ricerca con 2–3 lettere, Invio seleziona il primo risultato.
- Lo stato si salva a ogni modifica; un refresh non perde nulla.

## Review Focus

1. **Refresh o chiusura della pagina a metà asta**: tutto (rose, log, budget manuali, etichette) deve tornare identico. → test in Task 6.
2. **Annulla dopo un'aggiudicazione che ha fatto scattare "Ha svincolato?"**: annullare deve ripristinare budget e svincoli segnati da quell'azione. → test in Task 6.
3. **Nomi con accenti, apostrofi e omonimi** ("Koné", "Kone'", due "Martinez"): la ricerca li trova senza accenti e mostra sempre la squadra. → test in Task 5.
4. **Listone in formato diverso** (riga titolo sopra le intestazioni, colonna FVM assente, CSV con `;`): importa comunque, usa la quotazione al posto dell'FVM e lo dice. → test in Task 2.
5. **Squadra con budget esattamente uguale agli slot vuoti, o rosa piena**: tetto = offerta minima o 0, mai negativo; verdetto LASCIA con motivo chiaro. → test in Task 3 e Task 4.

---

## File Structure

```
fantacalcio/
  package.json, tsconfig.json, vite.config.ts, index.html
  src/
    types.ts        tipi condivisi
    rules.ts        budget, slot, tetti di spesa per squadra
    listone.ts      import listone da righe (CSV/Excel)
    valuation.ts    valore di ogni giocatore (quota del denaro in gioco)
    verdict.ts      verdetto VAI / LASCIA / FAI_SALIRE + spiegazione
    search.ts       ricerca giocatori normalizzata
    store.ts        stato, azioni, annulla, persistenza, export/import
    ui/             App.tsx, AstaView.tsx, SvincoliView.tsx, LegaView.tsx,
                    ListoneView.tsx, SetupView.tsx, styles.css
  tests/            un file *.test.ts per modulo
```

---

### Task 1: Progetto, tipi e build in un solo file

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/types.ts`, `tests/build.test.ts`

**Interfaces:**
- Produces (`src/types.ts`):
```ts
export type Role = 'P' | 'D' | 'C' | 'A';
export const ROLES: Role[] = ['P', 'D', 'C', 'A'];
export interface Player { id: string; name: string; team: string; role: Role; quotazione: number; fvm: number; }
export interface Owned { playerId: string; price: number; released: boolean; }
export interface ManualBudget { value: number; atSeq: number; } // budget letto su Fantalab dopo l'acquisto n. atSeq
export interface Team { id: string; name: string; isMe: boolean; leftover: number; roster: Owned[]; releasesKnown: boolean; manualBudget: ManualBudget | null; }
export interface Purchase { seq: number; playerId: string; teamId: string; price: number; }
export type Tag = 'obiettivo' | 'neutro' | 'evita';
export interface PlayerTag { tag: Tag; myMax: number | null; }
export interface LeagueConfig {
  mode: 'principale' | 'riparazione';
  credits: number;            // 500
  roster: Record<Role, number>; // {P:3,D:8,C:8,A:6}
  minBid: number;             // 1
  repairBonus: number;        // 50
  halfRounding: 'down' | 'up';// 'down'
  objectiveBoost: number;     // 0.15
  pushFactor: number;         // 0.85
  rivalReleaseGuess: number;  // 3
}
export interface State { config: LeagueConfig; players: Player[]; teams: Team[]; tags: Record<string, PlayerTag>; log: Purchase[]; }
export const DEFAULT_CONFIG: LeagueConfig;
```

- [ ] **Step 1:** `git init`, `npm init -y`, installa `preact`, `xlsx` e dev: `typescript vite @preact/preset-vite vite-plugin-singlefile vitest jsdom`. Script: `"dev": "vite"`, `"build": "vite build"`, `"test": "vitest run"`. `vite.config.ts` con `preact()` e `viteSingleFile()`.
- [ ] **Step 2: Test che fallisce** `tests/build.test.ts`: dopo `npm run build` (eseguito nel test con `execSync`), `dist/` contiene solo `index.html`; il file non contiene `src="http` né `href="http`; `DEFAULT_CONFIG` vale `{mode:'riparazione', credits:500, roster:{P:3,D:8,C:8,A:6}, minBid:1, repairBonus:50, halfRounding:'down', objectiveBoost:0.15, pushFactor:0.85, rivalReleaseGuess:3}`.
- [ ] **Step 3:** `npm test` → FAIL.
- [ ] **Step 4:** Scrivi `src/types.ts`, `index.html` minimo, `src/main.tsx` che monta `<div>Assistente Asta</div>`.
- [ ] **Step 5:** `npm test` → PASS. Apri `dist/index.html` da file nel browser (Playwright) e verifica che compaia "Assistente Asta".
- [ ] **Step 6:** Commit `chore: scaffold progetto e tipi`.

---

### Task 2: Import del listone

**Files:** Create `src/listone.ts`, `tests/listone.test.ts`

**Interfaces:**
- Produces:
```ts
export interface ImportResult { players: Player[]; usedQuotazioneAsFvm: boolean; skipped: number; }
export function parseListone(rows: unknown[][]): ImportResult;
export function readFile(file: File): Promise<unknown[][]>; // xlsx/csv → righe (SheetJS, primo foglio)
export function normalize(s: string): string; // minuscolo, senza accenti/apostrofi/spazi doppi
```

Regole: l'intestazione è la prima riga che contiene una colonna ruolo (`R` o `Ruolo`) e una `Nome`. Colonne riconosciute senza distinzione maiuscole: `Id`, `R`/`Ruolo`, `Nome`, `Squadra`, `Qt.A`/`Qt. A`/`Quotazione`, `FVM`. Se manca `Id`, id = `normalize(nome + '|' + squadra)`. Se manca `FVM`, fvm = quotazione e `usedQuotazioneAsFvm = true`. Righe senza nome o con ruolo non P/D/C/A → `skipped++`.

- [ ] **Step 1: Test che falliscono:**
  - `parses fantacalcio.it layout`: riga 0 = `['Quotazioni Fantacalcio Stagione 2026 27']`, riga 1 = `['Id','R','RM','Nome','Squadra','Qt.A','Qt.I','Diff.','Qt.A M','Qt.I M','Diff.M','FVM','FVM M']`, riga 2 = `[572,'P','Por','Sommer','Inter',18,20,2,18,20,2,120,120]` → un giocatore `{id:'572', name:'Sommer', team:'Inter', role:'P', quotazione:18, fvm:120}`, `usedQuotazioneAsFvm:false`.
  - `falls back to quotazione when FVM missing`: intestazioni `['Ruolo','Nome','Squadra','Quotazione']` → `usedQuotazioneAsFvm:true`, fvm = quotazione.
  - `skips invalid rows`: ruolo `'X'` e nome vuoto → `skipped:2`.
  - `normalize`: `normalize("Koné")===normalize("Kone'")===normalize("kone")`.
- [ ] **Step 2:** `npx vitest run tests/listone.test.ts` → FAIL.
- [ ] **Step 3:** Implementa. `readFile` usa `XLSX.read(await file.arrayBuffer())` e `sheet_to_json(sheet, {header:1})`; per CSV lascia che SheetJS rilevi `;` o `,`.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat: import listone`.

---

### Task 3: Regole di budget e slot

**Files:** Create `src/rules.ts`, `tests/rules.test.ts`

**Interfaces:**
- Consumes: tipi del Task 1.
- Produces:
```ts
export function half(price: number, rounding: 'down' | 'up'): number;
export function spent(team: Team, log: Purchase[], afterSeq?: number): number;
export function budget(team: Team, s: State): number;            // budget minimo noto
export function budgetMaxEstimate(team: Team, s: State): number; // = budget se certo
export function isCertain(team: Team): boolean;                  // isMe || releasesKnown || manualBudget
export function filled(team: Team, role: Role, s: State): number; // posseduti non svincolati + acquisti nel log
export function emptySlots(team: Team, role: Role, s: State): number; // max(0, roster[role] - filled)
export function totalEmpty(team: Team, s: State): number;
export function maxBid(team: Team, role: Role, s: State): number;
```

Regole:
- `budget`: se `manualBudget` → `value − spent(dopo atSeq)`. Altrimenti principale: `credits − spent`. Riparazione: `leftover + repairBonus + Σ half(price) svincolati − spent`. Minimo 0.
- `budgetMaxEstimate` (rivale non certo, riparazione): `budget + Σ half(price)` dei suoi `rivalReleaseGuess` giocatori non svincolati più cari.
- `maxBid`: 0 se `emptySlots(role) === 0`; altrimenti `max(0, budget − (totalEmpty − 1) × minBid)`.

- [ ] **Step 1: Test che falliscono** (stato di riparazione: io con leftover 12, possiedo D pagato 40 svincolato e C pagato 15 svincolato):
  - `repair budget` → `12 + 50 + 20 + 7 = 89` con rounding `down`; `90` con `up`.
  - `budget after purchases` → acquisto da 30 → `59`.
  - `manual budget overrides` → `manualBudget {value:70, atSeq:2}`, acquisto seq 3 da 10 → `60`; acquisto seq 1 ignorato.
  - `principale` → 500 − 120 spesi = 380.
  - `maxBid keeps credits for remaining slots` → budget 20, 5 slot vuoti in totale → `16`.
  - `maxBid edge`: budget 5, 5 slot vuoti → `1`; budget 3, 5 slot → `0` (mai negativo); ruolo pieno → `0`.
  - `estimate for uncertain rival` → leftover 5, giocatori 60/30/20/10 non svincolati, guess 3 → min `55`, max `55+30+15+10 = 110`.
- [ ] **Step 2:** → FAIL. **Step 3:** implementa. **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat: regole budget e slot`.

---

### Task 4: Valutazione e verdetto

**Files:** Create `src/valuation.ts`, `src/verdict.ts`, `tests/valuation.test.ts`, `tests/verdict.test.ts`

**Interfaces:**
- Consumes: `rules.ts` (Task 3).
- Produces:
```ts
// valuation.ts
export function isAvailable(playerId: string, s: State): boolean; // non posseduto (o svincolato) e non nel log
export function marketValue(playerId: string, s: State): number;
export function myValue(playerId: string, s: State): number;
// verdict.ts
export interface RivalInfo { teamId: string; name: string; cap: number; capMax: number; certain: boolean; mayRelease: boolean; }
export interface Verdict { kind: 'VAI' | 'LASCIA' | 'FAI_SALIRE'; upTo: number; value: number; reason: string; rivals: RivalInfo[]; uncertain: boolean; }
export function verdict(playerId: string, s: State): Verdict;
```

Algoritmo di `marketValue` (quota del denaro in gioco; la scarsità è inclusa):
```
domanda[r]   = Σ squadre emptySlots(r)
rilevanti    = per ogni ruolo, i primi domanda[r] disponibili per fvm decrescente
surplus      = Σ squadre max(0, budget − totalEmpty × minBid)
sommaFvm     = Σ fvm dei rilevanti
valore(p)    = minBid + round(surplus × fvm(p) / sommaFvm)   (minBid se sommaFvm = 0 o p non disponibile)
```
`myValue` = `myMax` se impostato; altrimenti `round(marketValue × (1 + objectiveBoost))` se obiettivo; altrimenti `marketValue`.

Regole di `verdict` (io = squadra con `isMe`), nell'ordine:
1. Tag `evita` → LASCIA, "Segnato come Evita".
2. `emptySlots(io, ruolo) = 0` → LASCIA, "Ruolo {ruolo} già completo".
3. `upTo = min(myValue, maxBid(io))`; se `< minBid` → LASCIA, "Budget insufficiente".
4. `rivals` = altre squadre con `emptySlots > 0`, oppure non certe con ruolo pieno (`mayRelease: true`); `cap = maxBid`, `capMax` = lo stesso calcolo con `budgetMaxEstimate`. Per un rivale `mayRelease` (ruolo pieno ma non certo) `cap = 0` e `capMax` si calcola come se avesse uno slot libero in quel ruolo. `uncertain` = almeno un rivale non certo.
5. Tag `neutro` e un rivale con `cap ≥ upTo` → FAI_SALIRE fino a `floor(upTo × pushFactor)`, "{nome} ne ha bisogno e può spendere {cap}: fallo pagare".
6. Altrimenti VAI fino a `upTo`. Se tutti i rivali sono certi e `max(cap) < upTo`: "Nessuno può superare {max}: basta {max+1}". Se `uncertain`: aggiungi " ⚠ {nome} potrebbe avere fino a {capMax}".

- [ ] **Step 1: Test che falliscono** (fixture condivisa `tests/fixtures.ts`: 3 squadre in riparazione, 10 giocatori su tutti i ruoli):
  - `value is minBid when no demand in role`.
  - `value scales with surplus`: raddoppiare il leftover di tutti fa aumentare il valore di un D rilevante.
  - `scarcer role is worth more`: stesso fvm, ruolo con domanda > offerta → valore più alto.
  - `objective boost` → `round(v × 1.15)`; `myMax` vince sempre.
  - Un test per ogni regola 1–6 del verdetto, con `kind`, `upTo` e una sottostringa del `reason`.
  - `never negative`: budget 3 e 5 slot → LASCIA "Budget insufficiente".
- [ ] **Step 2:** → FAIL. **Step 3:** implementa. **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat: valutazione e verdetto`.

---

### Task 5: Ricerca giocatori

**Files:** Create `src/search.ts`, `tests/search.test.ts`

**Interfaces:**
- Consumes: `normalize` (Task 2), `isAvailable` (Task 4).
- Produces: `export function search(q: string, s: State, limit = 8): Player[];`

Ordine: disponibili prima dei non disponibili; poi cognome che inizia con q, nome che inizia con q, q contenuto; poi fvm decrescente. Una query con meno di 2 caratteri restituisce `[]`.

- [ ] **Step 1: Test che falliscono:** `"kon"` trova "Koné"; `"martinez"` restituisce due giocatori con squadre diverse; `"bas"` mette "Bastoni" prima di "Sebastiano…"; un giocatore già assegnato finisce dopo uno disponibile; `"b"` → `[]`.
- [ ] **Step 2–4:** FAIL → implementa → PASS.
- [ ] **Step 5:** Commit `feat: ricerca`.

---

### Task 6: Store, annulla, persistenza e rilevamento svincoli

**Files:** Create `src/store.ts`, `tests/store.test.ts` (ambiente `jsdom`)

**Interfaces:**
- Consumes: tutti i moduli precedenti.
- Produces:
```ts
export type Action =
  | { type: 'setConfig'; config: Partial<LeagueConfig> }
  | { type: 'importPlayers'; players: Player[] }
  | { type: 'addTeam'; name: string; isMe: boolean; leftover: number }
  | { type: 'removeTeam'; teamId: string }
  | { type: 'addOwned'; teamId: string; playerId: string; price: number }
  | { type: 'toggleRelease'; teamId: string; playerId: string }
  | { type: 'setReleasesKnown'; teamId: string; known: boolean }
  | { type: 'setManualBudget'; teamId: string; value: number | null }
  | { type: 'assign'; playerId: string; teamId: string; price: number }
  | { type: 'markRelease'; teamId: string; playerIds: string[] } // risposta a "Ha svincolato?"
  | { type: 'setTag'; playerId: string; tag: PlayerTag }
  | { type: 'undo' };
export interface Anomaly { teamId: string; role: Role; reason: 'over_budget' | 'role_full'; candidates: string[] } // playerIds nel ruolo, svincolabili
export function reduce(s: State, a: Action): State;
export function detectAnomaly(s: State, a: Extract<Action, {type:'assign'}>): Anomaly | null; // valutata PRIMA di applicare assign
export function load(): State;                 // localStorage 'fanta-asta-v1', altrimenti stato vuoto con DEFAULT_CONFIG
export function save(s: State): void;
export function exportJson(s: State): string;
export function importJson(text: string): State; // lancia Error('Backup non valido') se mancano chiavi
export function useStore(): [State, (a: Action) => void]; // hook Preact: reduce + save a ogni azione
```
`undo` ripristina lo stato precedente all'ultima azione registrata (stack in memoria con le ultime 50 azioni). Un `assign` seguito da `markRelease` conta come due passi annullabili.

- [ ] **Step 1: Test che falliscono:**
  - `assign adds to log with increasing seq` e aggiorna `budget`.
  - `undo restores previous state` dopo `assign`; dopo `assign`+`markRelease` due `undo` riportano budget e svincoli all'origine.
  - `anomaly over budget`: rivale non certo con budget 20, assign da 35 → `{reason:'over_budget'}`; rivale certo → comunque anomalia (avviso), squadra mia → anomalia.
  - `anomaly role full`: rivale con 8 D, assign di un D → `{reason:'role_full', candidates: i suoi 8 D}`.
  - `persistence round-trip`: `save(s); load()` deep-equal `s` (Review Focus 1).
  - `importJson rejects garbage` → lancia `'Backup non valido'`.
- [ ] **Step 2–4:** FAIL → implementa → PASS.
- [ ] **Step 5:** Commit `feat: store e persistenza`.

---

### Task 7: Schermate di preparazione (Impostazioni, Listone, Rose e svincoli, Lega)

**Files:** Create `src/ui/App.tsx`, `src/ui/SetupView.tsx`, `src/ui/ListoneView.tsx`, `src/ui/SvincoliView.tsx`, `src/ui/LegaView.tsx`, `src/ui/styles.css`; Modify `src/main.tsx`; Test `tests/ui-prep.e2e.ts` (Playwright su `dist/index.html`)

**Interfaces:**
- Consumes: `useStore`, `Action` (Task 6), `parseListone`/`readFile` (Task 2), `budget`/`budgetMaxEstimate`/`emptySlots`/`maxBid`/`isCertain` (Task 3), `search` (Task 5).

Contenuto:
- **App**: schede in alto `Asta · Svincoli · Lega · Listone · Impostazioni`; parte su Impostazioni se non ci sono giocatori, altrimenti su Asta.
- **Impostazioni**: modalità, crediti, rosa per ruolo, arrotondamento, bonus riparazione; aggiunta/rimozione partecipanti (nome, "sono io", crediti avanzati); pulsanti Esporta backup (download `.json`) / Importa backup.
- **Listone**: caricamento file (se `usedQuotazioneAsFvm` mostra "FVM non trovato: uso la quotazione"); tabella filtrabile per ruolo e testo; per ogni riga etichetta Obiettivo/Neutro/Evita e campo "mio max".
- **Svincoli**: selettore squadra; aggiunta giocatori in rosa (ricerca + prezzo) oppure incolla testo `Nome;prezzo` una riga per giocatore (abbinamento con `search`, righe non abbinate elencate in rosso); spunta svincolo per giocatore; in alto budget risultante e slot vuoti per ruolo, aggiornati subito. Per i rivali: interruttore "Svincoli confermati".
- **Lega**: tabella partecipanti con budget (`≥ X ⚠` e `max Y` se non certo), slot vuoti P/D/C/A, tetto di spesa, campo "budget da Fantalab" (→ `setManualBudget`).

- [ ] **Step 1: Test e2e che fallisce:** build, apri `dist/index.html`; aggiungi "Io" (crediti avanzati 12) e "Luca" (5); importa `tests/fixtures/listone.xlsx` (generato nel test con SheetJS); in Svincoli aggiungi a "Io" un D da 40 e lo spunti → il budget mostra `82`; ricarica la pagina → è ancora `82`.
- [ ] **Step 2:** → FAIL. **Step 3:** implementa. **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat: schermate di preparazione`.

---

### Task 8: Schermata Asta dal vivo

**Files:** Create `src/ui/AstaView.tsx`; Modify `src/ui/styles.css`; Test `tests/ui-asta.e2e.ts`

**Interfaces:**
- Consumes: `verdict`, `myValue` (Task 4), `search` (Task 5), `useStore`, `detectAnomaly` (Task 6), `budget`/`emptySlots` (Task 3).

Comportamento:
- Barra fissa: mio budget e `P x/3 D x/8 C x/8 A x/6`.
- Campo di ricerca sempre a fuoco; risultati con ruolo e squadra; ↑/↓ per scegliere, Invio seleziona.
- Verdetto grande: VAI verde, FAI SALIRE arancione, LASCIA grigio; sotto "fino a N", la riga del motivo e la lista dei rivali interessati (nome, tetto, ⚠ se non certo).
- "Assegna" (scorciatoia `A`): scegli la squadra (tasti 1–9) e il prezzo, poi Invio. Se `detectAnomaly` restituisce qualcosa, si apre il pannello "Ha svincolato? Chi?" con i candidati spuntabili più "No, è un errore" (annulla l'assegnazione). Dopo l'assegnazione la ricerca si svuota e torna a fuoco.
- "Annulla ultimo" (`Ctrl+Z`).
- Usabile su telefono: layout a colonna singola sotto 600px, pulsanti alti almeno 44px.

- [ ] **Step 1: Test e2e che fallisce:** con lo stato del Task 7, digita `bas` + Invio → verdetto visibile entro 1s con testo `VAI fino a`; assegna a "Luca" a 3 crediti con un ruolo pieno → compare "Ha svincolato?"; spunta un candidato → il budget di Luca nella scheda Lega cambia; `Ctrl+Z` due volte → stato iniziale. Ripeti a viewport 390×844: nessuno scroll orizzontale.
- [ ] **Step 2:** → FAIL. **Step 3:** implementa. **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat: schermata asta dal vivo`.

---

### Task 9: Prova generale e consegna

**Files:** Create `README.md` (italiano: come aprire il file, scaricare il listone, fare il backup, flusso consigliato il giorno dell'asta)

- [ ] **Step 1:** `npm test` e i test e2e → tutto PASS.
- [ ] **Step 2:** Simulazione completa con script Playwright: 6 squadre, listone fixture, 40 assegnazioni casuali valide. Controlla che nessun budget o tetto mostrato sia negativo e che ogni verdetto abbia un motivo non vuoto.
- [ ] **Step 3:** `npm run build`; copia `dist/index.html` in `fantacalcio/AssistenteAsta.html`.
- [ ] **Step 4:** Commit `docs: README e build finale`.
