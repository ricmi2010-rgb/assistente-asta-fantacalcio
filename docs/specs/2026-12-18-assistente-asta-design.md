# Assistente Asta Fantacalcio — Design

Data: 2026-12-18

## Perché
Vincere la lega. Il vantaggio non viene dal conoscere i giocatori (lo fanno tutti) ma dal
gestire il budget meglio degli altri: sapere in ogni istante quanto vale un giocatore *per me*,
quanto possono spendere gli avversari che ne hanno bisogno, e quando conviene rilanciare,
lasciare o far salire il prezzo a un rivale.

Primo uso reale: **asta di riparazione di gennaio 2027**. Secondo: **asta principale di agosto 2027**.

## Regole della lega (input)
- Formato **Classic**. Rosa standard 3 P / 8 D / 8 C / 6 A (configurabile).
- **500 crediti** all'asta principale.
- Numero partecipanti variabile ogni anno → si imposta a inizio asta.
- Riparazione: budget = crediti avanzati + metà del prezzo pagato per ogni svincolato + 50.
  Vale anche per i giocatori ceduti all'estero (nessun rimborso pieno).
- Gli svincoli degli avversari **non sono noti prima dell'asta**: si scoprono durante.
- Rilanci a voce/timer su **Fantalab**: l'assistente non gestisce l'asta, la affianca.
- Bonus/malus: standard (gol +3, assist +1, niente modificatore difesa) — modificabili.

## Obiettivi
1. **Simulatore svincoli** (pre-riparazione): scelgo chi svincolare, vedo subito budget
   risultante e buchi per ruolo.
2. **Stato della lega**: rose, crediti e slot liberi per ruolo di ogni partecipante.
3. **Consiglio in tempo reale**: digito 2–3 lettere del giocatore chiamato → in meno di un
   secondo vedo verdetto (VAI fino a N / LASCIA / FAI SALIRE fino a N) e il perché in una riga.
4. **Registro aggiudicazioni**: a ogni giocatore assegnato inserisco squadra + prezzo
   (2 tocchi), lo stato di tutti si aggiorna. Annulla sempre disponibile.
5. Funziona anche per l'asta di agosto (rose vuote, 500 crediti a testa).

## Non-obiettivi
- Consigli di formazione settimanale (fase successiva, eventualmente).
- Prendere dati da siti in automatico (scraping).
- Sincronizzazione tra dispositivi, account, server.
- Mantra.

## Anti-obiettivi (fallimento anche se "funziona")
- Lento o scomodo sotto timer: se serve più di ~3 secondi per avere il verdetto, è inutile.
- Verdetti senza spiegazione: devo poter capire e contraddire il consiglio.
- Perdere i dati a metà asta (refresh, batteria, chiusura tab).

## Vincoli
- Pronto e collaudato prima della riparazione (metà gennaio 2027): ~3–4 settimane.
- Uso tipico: assistente su PC/tablet, Fantalab sul telefono. Deve comunque essere usabile su telefono.
- Gratis, nessun server.

## Approcci considerati
- **A. Pagina web che gira nel browser — SCELTA.** Un file, offline, dati salvati nel
  browser, listone importato da file. Veloce da costruire, rapida sotto timer, costo zero.
  Limite: dati su un solo dispositivo (si supera con export/import di backup).
- B. Foglio Google con formule: rapido da fare, troppo lento da usare dal vivo.
- C. App con server e account: sincronizzazione e condivisione, ma settimane e costi in più;
  non pronta per gennaio.

## Come funziona

### Dati
- **Listone**: import da CSV/Excel (es. il listone quotazioni scaricabile da Fantacalcio.it:
  Nome, Squadra, Ruolo, Quotazione, FVM). Mappatura colonne tollerante.
- **Rose della lega**: inserimento manuale guidato (ricerca giocatore + prezzo) oppure
  incolla tabella testuale, se Fantalab ne permette la copia.
- **Le mie valutazioni**: per ogni giocatore posso impostare un'etichetta
  (Obiettivo / Neutro / Evita) e, se voglio, un mio prezzo massimo che sovrascrive il calcolo.
- Tutto salvato in automatico nel browser a ogni modifica; pulsante esporta/importa backup.

### Motore di valutazione
1. **Valore base** = FVM del listone riscalato sul budget totale della lega
   (crediti totali in gioco / crediti di riferimento dell'FVM). Fattore modificabile.
2. **Correzione scarsità** (pesa di più in riparazione): per ruolo, confronto quanti slot
   devono ancora riempire tutti vs quanti giocatori "decenti" restano liberi. Più è scarso,
   più sale il valore.
3. **Correzione personale**: Obiettivo +15%, Evita = non consigliare mai VAI. Prezzo manuale
   vince su tutto.
4. **Mio tetto reale** = min(valore corretto, mio budget − (miei slot vuoti − 1) × 1).
   Non posso mai restare senza crediti per completare la rosa.
5. **Tetto rivali** = per ogni avversario che ha slot liberi in quel ruolo:
   budget − (suoi slot vuoti − 1). Il massimo tra questi è quanto *può* arrivare la concorrenza.

### Budget avversari incerti (riparazione)
Poiché gli svincoli altrui si scoprono solo in asta, ogni avversario ha uno stato:
- **Certo**: budget confermato (svincoli segnati, oppure budget letto su Fantalab e
  scritto a mano — campo "budget manuale" sempre disponibile, è la via più rapida).
- **Stimato**: budget = crediti avanzati + 50 (minimo sicuro), mostrato con "≥" e un'icona ⚠.
  Accanto, il budget massimo possibile se svincolasse i suoi giocatori più costosi
  del ruolo in cui gli mancherebbe qualcuno (indicativo).
- Gli slot liberi di un avversario stimato sono anch'essi incerti: un ruolo pieno può
  liberarsi. L'app lo segnala ("potrebbe svincolare un D") invece di escluderlo.
- **Rilevamento automatico**: se registro un'aggiudicazione a un avversario che supera il
  suo budget noto, o in un ruolo che risultava pieno, l'app chiede "Ha svincolato? Chi?"
  e aggiorna lo stato.
- Il verdetto, quando dipende da un rivale stimato, lo dice: "VAI fino a 34 — ⚠ Luca
  potrebbe avere di più".

### Verdetto
- **VAI fino a N**: ho bisogno del ruolo, il giocatore vale e N ≤ mio tetto. Se il tetto
  rivali è sotto il mio, lo indico ("nessuno può superare X").
- **LASCIA**: non mi serve il ruolo, oppure il prezzo ha superato il mio tetto, oppure Evita.
- **FAI SALIRE fino a N**: un rivale ne ha bisogno e ha budget, e io sarei comunque contento
  di prenderlo a N (ho lo slot e N ≤ valore). Mai suggerito se non ho lo slot libero.
- Sotto il verdetto: una riga di spiegazione + chi tra i rivali ne ha bisogno e quanto può spendere.

### Schermate
1. **Impostazioni lega**: partecipanti (nomi), crediti, composizione rosa, tipo asta
   (principale / riparazione), arrotondamento della metà svincolati.
2. **Svincoli** (solo riparazione): la mia rosa con prezzo pagato; spunto chi svincolare →
   budget e buchi aggiornati in tempo reale. Le stesse spunte si possono fare per gli
   avversari (quando si conoscono i loro svincoli).
3. **Asta dal vivo** (schermata principale): casella di ricerca sempre in focus, verdetto
   grande e colorato, sotto il pannello "rivali interessati"; tasto "Assegna" → scegli
   squadra + prezzo. Barra in alto con il mio budget e i miei slot per ruolo.
4. **Lega**: tabella partecipanti con crediti, slot per ruolo, tetto massimo di spesa.
5. **Listone**: elenco filtrabile per ruolo/disponibilità, dove imposto etichette e prezzi miei.

Bozza schermata asta:
```
[ Mio budget 87 | P 0/3  D 6/8  C 8/8  A 5/6 ]
Cerca: [ bas_            ]
-------------------------------------------
 BASTONI  (D, Inter)     valore 31
   VAI fino a 34
   Ti mancano 2 D. Rivali: Luca (max 41), Marco (max 22)
-------------------------------------------
[ Assegna ]   [ Annulla ultimo ]
```

## Lasciato a chi costruisce
- Libreria per leggere Excel (incorporata, la pagina deve funzionare offline).
- Layout e stile, purché la schermata asta sia leggibile a colpo d'occhio e utilizzabile
  da tastiera su PC (cerca → Invio → assegna).
- Formula esatta della scarsità, purché sia spiegabile in una riga.
- Test automatici sul motore di valutazione (budget, tetti, verdetti).

## Scelte fatte da me (da confermare)
- Rosa 3/8/8/6 (confermata). Offerta minima 1 credito (presunta).
- Metà svincolati arrotondata per difetto (modificabile).
- FVM come base di valore, perché è già un prezzo d'asta e non una media voto.
- +15% per Obiettivo.
