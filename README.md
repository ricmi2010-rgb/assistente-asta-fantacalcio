# Assistente Asta Fantacalcio

Una pagina web che ti affianca durante l'asta (di riparazione o principale) e per ogni giocatore chiamato ti dice **VAI fino a N**, **FAI SALIRE fino a N** o **LASCIA**, spiegando sempre il perché.

## Come si apre
Apri `AssistenteAsta.html` con Chrome, Edge o Safari, sul PC o sul telefono. Funziona anche senza internet e tutti i dati restano solo nel tuo browser.

Consiglio: tieni l'assistente sul PC o sul tablet e Fantalab sul telefono, così non devi passare da un'app all'altra mentre scorre il timer.

## Preparazione (giorni prima)
1. **Impostazioni** → aggiungi i partecipanti con i crediti avanzati e segna quale squadra sei tu ("Sono io").
2. **Listone** → carica il listone quotazioni di Fantacalcio.it (Excel con le colonne R, Nome, Squadra, Qt.A, FVM). Segna gli **Obiettivi** (+15% di valore) e i giocatori da **Evitare**. Se vuoi, imposta un tuo prezzo massimo.
3. **Svincoli** → inserisci le rose di tutti: un giocatore alla volta, oppure con "Incolla rosa intera" (`Nome;prezzo` su ogni riga). Per la tua squadra spunta chi svincolare e guarda come cambiano budget e posti liberi.
4. **Impostazioni → Esporta backup.** Fallo anche durante l'asta, ogni tanto.

## Durante l'asta
- Scrivi 2-3 lettere del giocatore chiamato e premi **Invio**: appare il verdetto.
- A fine chiamata inserisci il **prezzo finale** e tocca la squadra che se l'è aggiudicato.
- Se un rivale spende più di quanto risultava avere, o compra in un reparto che era pieno, l'app chiede **"Ha svincolato?"**: spunta chi ha svincolato, oppure scrivi il budget che vedi su Fantalab.
- **Lega** → se Fantalab mostra i crediti di qualcuno, scrivili in "Budget da Fantalab": da quel momento quel budget è certo e non più stimato.
- **Esc** pulisce la ricerca, **Ctrl+Z** o "Annulla ultimo" annulla l'ultima operazione.

## Come ragiona
- **Valore**: i crediti che la lega può ancora spendere vengono divisi tra i ruoli, in base ai posti da riempire e a quanto costa di solito quel ruolo. Dentro ogni ruolo si dividono in proporzione all'FVM dei giocatori liberi. Se in un ruolo restano pochi giocatori buoni, il loro valore sale.
- **Il tuo tetto**: non puoi mai spendere tanto da restare senza crediti per completare la rosa (minimo 1 credito per ogni posto ancora vuoto).
- **Rivali**: per ogni squadra a cui manca quel ruolo, l'app calcola quanto può offrire al massimo. Il simbolo ⚠ vuol dire che i suoi svincoli non sono ancora noti, quindi il budget mostrato è il minimo sicuro.

## Per sviluppatori
`npm install`, `npm test` (logica), `npm run test:e2e` (browser), `npm run build` → `dist/index.html`.
