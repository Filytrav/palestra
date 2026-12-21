# Piano di Palestra

Aggiornato il 21/12/2026, versione attuale **3.2**. Si aggiorna insieme a VERSIONI.md e README.md ad ogni versione.

Legenda: ✅ fatto · 🟡 fatto in parte · ❌ non fatto · ⛔ scartato per scelta

---

## 1. Specifica Alimentazione (documento del 01/12/2026): cosa c'è e cosa manca

| Punto della specifica | Stato | Dove / note |
|---|---|---|
| 1. Sezione Alimentazione con Dieta, Dispensa, Lista, Meal prep, Scadenze | 🟡 | Dieta (scheda a parte), Dispensa, Lista e Scadenze ci sono. **Meal prep manca.** |
| 2. Dieta modificabile (pasti, orari, alimenti, quantità, alternative, note, giorno A/R) | ✅ | Dieta → Modifica la dieta. Dal 3.2 anche caricamento da Word, testo o file. |
| 2. Vista settimanale della dieta | 🟡 | La dieta è per tipo di giorno (allenamento/riposo), non per data: la settimana si imposta con A/R/escluso. Non si può cambiare un singolo pasto di un singolo giorno. |
| 2. Lista della spesa per un intervallo di date | ✅ | Lista → Periodo. |
| 3. Dispensa con tutti i campi, ricerca, filtri, esauriti e in scadenza evidenziati | ✅ | |
| 3. Dispensa = scorte reali, non dieta | ✅ | Un prodotto conta nella lista solo se collegato a un alimento. |
| 4. Aggiunta con barcode (fotocamera, da foto, a mano) + Open Food Facts + conferma | ✅ | Fotocamera con ZXing (o lettore nativo), gestiti permesso negato, fotocamera assente, codice illeggibile, prodotto non trovato, nessuna rete. |
| 4. Riconoscimento del prodotto da foto (senza codice) | ⛔ | Deciso il 01/12/2026. Senza un servizio AI a pagamento non è affidabile. Nessuna foto viene salvata. |
| 5. Lista = fabbisogno − scorte, per categoria, spunte, modifica quantità, aggiunte a mano, niente duplicati, conversioni | ✅ | Obbligatori / alternative / opzionali distinti. Dal 3.2 le tipologie (carne bianca e pesce, carne rossa, riso) contano insieme. |
| 5. Prodotto acquistato → proposta di inserirlo in dispensa con quantità e scadenza, senza duplicati senza conferma | 🟡 | Dal 3.1 di default **si aggiorna da solo** (con Annulla e interruttore): è una scelta tua, ma si discosta dalla specifica. Vedi decisione D3. |
| 6. "Ho consumato" | ✅ | |
| 6. Pasto confermato → proposta di sottrarre gli ingredienti | ❌ | Fase 3. |
| 7. Meal prep (porzioni, checklist, data, conservazione, porzioni consumate) | ❌ | Fase 3. |
| 8. Dati persistenti, backup JSON/CSV, dati separati | ✅ | localStorage, backup JSON, CSV della dispensa, esportazione della dieta. Nessuna sincronizzazione tra dispositivi. |
| 8. Foto conservate solo il necessario | ✅ | Non vengono salvate. |
| 9. Aggiungi prodotto con scelta Foto / Barcode / Manuale, pochi tocchi | 🟡 | "Foto" oggi legge solo il codice a barre da un'immagine. |
| 10. Fase 1 e Fase 2 | ✅ | 3.0, 3.1, 3.2. |
| 10. Fase 3: calendario pasti, meal prep, consumo porzioni, scadenze e promemoria | ❌ | Vedi sezione 3. |
| 11. Criteri della prima versione | ✅ | Tutti soddisfatti dalla 3.0. |

Oltre la specifica, già fatti: carrello di spesa con scansione continua (3.2), aggiornamento automatico della dispensa dalla lista (3.1), gruppi di alimenti (3.2), lista personalizzata e "solo la mia lista" (3.2).

---

## 2. Piano originale della app (allenamento e dieta): cosa c'è oggi

Tutto quello che hai chiesto dalla 1.0 alla 2.3 è fatto: scheda interattiva con serie, ripetizioni e kg; dieta legata al giorno di allenamento; lista della spesa; varianti degli esercizi; Progressi e grafici; gruppi muscolari; controllo delle 4 settimane; sgarro e saltato; corpo libero; note; promemoria di backup; media mobile del peso; serie a schermo intero, recupero ad anello, riepilogo, calendario; aspetto personalizzabile (5 stili, colori, densità, forme); obiettivi; riepilogo settimanale; ricerca nel Diario; cronometro; pesata; superset; condivisione schede; promemoria .ics; Dati ordinato in sezioni.

Scartati da te (non rifare senza che tu lo chieda): foto dei progressi, import Apple Salute, carico suggerito, foto del prodotto.

Ancora aperto: **import di corse, camminate e altri sport (Strava, Apple Fitness)**. Vedi VERSIONI.md → Punti aperti.

---

## 3. Cosa manca e come farlo

Dimensione: S piccolo, M medio, L grande.

### A. Primo avvio per chiunque (M) → 3.3
Oggi: il benvenuto esiste (peso, altezza, giorni di allenamento, scheda vuota o di esempio), ma **la dieta e gli alimenti restano i tuoi** (DIET0 e `data.js`), con calorie e macro del tuo piano e "4 settimane" dal 09/10/2026. Un'altra persona vedrebbe la tua dieta.
Come:
- Nuovo passo "Dieta" nel benvenuto: (1) parti vuota, (2) carica un file o incolla il testo (già fatto in 3.2), (3) dieta di esempio.
- Con "parti vuota": `S.dietCustom` con pasti vuoti, data di inizio = oggi, peso iniziale = quello inserito, calorie e macro vuote.
- Campi modificabili per calorie, proteine, carboidrati e grassi del piano (oggi si leggono solo dall'import).
- Verificare ogni schermata che assume almeno un pasto (Dieta, Oggi, controllo 4 settimane, stime nutrizionali, lista): serve uno stato vuoto con il pulsante "Carica la dieta".
- Test: avvio con "Salta" e con "Dieta vuota": nessun dato tuo, nessun errore.
Rischio: codice che legge `D.diet.rest.meals[0]` o simili. Si trova con una ricerca e un test.

### B. Valori nutrizionali per ogni alimento (M) → 3.3
Oggi: calorie e proteine (stima) usano la tabella `NUTR`, solo per i 30 alimenti di base. Gli alimenti nuovi (anche quelli importati) contano **zero**.
Come: campi kcal e proteine per 100 g nella scheda dell'alimento; lettura da Open Food Facts alla scansione (`nutriments`: energia e proteine per 100 g); a fine import dieta proposta di completare i valori mancanti. Carboidrati e grassi solo se ti servono.

### C. Dati al sicuro e più telefoni (S → L) → 3.3 e poi 4.0
Oggi: i dati stanno nel telefono; backup a mano (promemoria dopo 7 giorni). Se cancelli i dati di Safari o cambi telefono, senza backup perdi tutto.
Livelli:
1. **Subito (S):** richiesta di archiviazione persistente (`navigator.storage.persist()`, se il browser la concede), promemoria che avvisa se l'app non è sulla schermata Home (le app salvate nella Home non vengono pulite da Safari come le schede del browser), pulsante unico "Salva su File" con nome automatico, controllo che l'ultimo backup sia leggibile.
2. **Spostare i dati (S):** già possibile con file di backup. Aggiungere la verifica prima di ripristinare (anteprima: quanti giorni, scorte, ecc.).
3. **Sincronizzazione vera (L, solo se serve):** richiede un servizio esterno. Opzioni:
   - *Google Drive (cartella privata dell'app)*: accesso con il tuo account, nessun server tuo, gratuito; serve creare un progetto Google Cloud (una volta) e gestire l'accesso da un sito statico.
   - *Supabase o Firebase (livello gratuito)*: account utente, dati su un loro server, più semplice da usare in più dispositivi, ma i dati escono dal telefono; per altre persone serve gestire privacy e limiti.
   - *Token GitHub personale*: sconsigliato, il token starebbe nel telefono.
   Da decidere solo se la app resta personale o la dai ad altri (D1, D2).

### D. Meno cose in vista (S) → 3.3
Impostazione "Cosa mostrare" (Alimentazione, Calendario, Cronometro…) per nascondere le schede non usate; il menu in basso si adatta; ricerca globale. Per i nuovi utenti, Alimentazione parte attiva ma spiegata con un breve suggerimento.

### E. Alla fine della spesa: scadenze (S) → 3.3
"Ho finito la spesa" oggi mette tutto in dispensa senza scadenza. Aggiungere un passo facoltativo "Scadenze": elenco dei prodotti freschi (carne, pesce, uova, frutta, pane) con data da inserire in un tocco o "Salta".

### F. Fase 3: routine (L) → 3.4 e 3.5
1. **Consumo da pasto confermato (M).** Quando spunti un pasto fatto, foglio "Scalo dalla dispensa?" con gli ingredienti previsti e le quantità modificabili. Per le tipologie chiede quale alimento hai mangiato. Prima si consumano le scorte con la scadenza più vicina. Si applica solo dopo la tua conferma; sgarro e saltato non propongono niente; togliendo la spunta si può annullare. Dati: per ogni pasto del giorno si ricorda cosa è stato sottratto.
2. **Meal prep (L).** Nuova voce "Meal prep" in Alimentazione. Scegli uno o più pasti e il numero di porzioni; la app calcola gli ingredienti totali (grammi × porzioni), li confronta con la dispensa e aggiunge alla lista solo quello che manca. Poi: checklist di preparazione, "Ho preparato" (porzioni, data, conservazione: frigo, freezer, ambiente, con scadenza suggerita modificabile), contatore delle porzioni mangiate, scadenza visibile in Scadenze. Gli ingredienti si scalano dalla dispensa solo dopo conferma. Con una porzione pronta, spuntando il pasto la app propone di usarla invece di scalare gli ingredienti. Mai presumere che sia stato preparato o mangiato.
3. **Calendario dei pasti (M).** Vista settimana con i pasti dei 7 giorni e possibilità di cambiare un pasto di un giorno ("mangio fuori", sostituisco un alimento). La lista della spesa usa queste modifiche. Dati: `S.mealPlan[data]`.
4. **Promemoria di scadenza (S).** Da una web app su iPhone non si possono mandare notifiche senza un server. Alternative: banner "2 prodotti in scadenza" all'apertura e in Home, più file .ics con avviso per le scadenze (come già per allenamento e pesata).

### G. Foto di scadenza o etichetta (L, bassa priorità)
Riconoscere la data di scadenza da una foto è possibile con un lettore di testo sul telefono (libreria di diversi MB, funziona offline), ma l'affidabilità sui timbri è media: si propone sempre la data da confermare. Da fare solo se ti serve davvero.

### H. Import sport da Strava e Apple Fitness (L) → 3.6, da decidere
Strada fattibile solo da file (CSV di Strava, GPX/TCX, esportazione di Apple Salute). Serve un nuovo tipo di dato nel Diario e nel calendario. Vedi VERSIONI.md → Punti aperti. Mi serve sapere cosa usi (D4).

### I. Qualità e manutenzione (M) → 3.3
- Mettere nel repository i test automatici (oggi sono solo nella mia sessione e li devo riscrivere). Un controllo automatico su GitHub a ogni caricamento (se l'accesso lo permette) ti mostrerebbe un segno verde o rosso senza usare il terminale.
- Tag e descrizione per ogni versione su GitHub (rimasto da fare, ora che ho l'accesso).
- `app.js` è un unico file di circa 3900 righe: va bene finché lo modifico io, ma spezzarlo in più file ne facilita la manutenzione. Solo se diventa un problema.

### J. Per altre persone: lingua, unità, accessibilità (L) → 4.0
- Lingua: tutti i testi sono scritti in italiano dentro il codice. Per l'inglese serve spostarli in un dizionario (lavoro lungo, poco rischioso). Unità: libbre e once.
- Accessibilità: già presenti etichette per VoiceOver e "Riduci movimento". Da fare: controllo automatico dei contrasti nei 5 temi, testo ingrandibile, ordine di lettura delle schede, prova con VoiceOver.

---

## 4. Roadmap (aggiornata il 21/12/2026)

| Versione | Contenuto |
|---|---|
| **3.3** (fatta) | Controllo interfaccia, periodi evidenziati, schede nascondibili, collegamento alla lista intelligente |
| **3.4** | Primo avvio per chiunque (dieta vuota), valori nutrizionali per alimenti personalizzati, scadenze suggerite per categoria e passo "scadenze" a fine spesa, backup migliorato |
| **3.5** | Sincronizzazione tra dispositivi (Firebase Auth + Firestore, piano gratuito) e modalità PC (barra laterale, colonne larghe). Guida per creare il progetto Firebase |
| **3.6** | Fase 3: consumo da pasto, meal prep, calendario dei pasti, promemoria di scadenza |
| **3.7** | Import sport: Strava (CSV/GPX) per le corse, Apple Salute (export.xml) per gli altri allenamenti; poi automazione (Cloudflare Worker / Comandi) |
| **4.0** | Lingue, unità, accessibilità, se la app esce dall'uso personale |

---

## 5. Decisioni (prese il 21/12/2026)

- **D1.** La app resta tua; forse la proverà qualche amico. Account separati per utente nella sincronizzazione.
- **D2.** Sì, più dispositivi, anche PC con schermo grande per guardare i dati → sincronizzazione + modalità PC.
- **D3.** Aggiornamento automatico della dispensa dalla lista: confermato (con interruttore e annulla).
- **D4.** Strava e Apple Watch: corse da Strava, tutti gli altri allenamenti da Apple Watch.
- **D5.** La scadenza non si legge dal codice a barre (EAN/UPC identifica solo il prodotto, non il lotto). Si useranno durate suggerite per categoria dalla data d'acquisto, modificabili. Foto/OCR della data: bassa priorità.
- **D6.** Schede nascondibili: sì (fatto in 3.3).

### Trovato nella revisione dell'interfaccia
- Esistono due liste della spesa (Spesa semplice e Dispensa → Lista intelligente): da unire. In 3.3 c'è solo un collegamento.
- La scheda "Dispensa" in basso apriva "Alimentazione": ora si chiama Dispensa.

---

## 6. Limiti noti

- Non provata su un iPhone vero: fotocamera dal vivo, lettura del Word e promemoria .ics. I test sono con un browser simulato.
- Open Food Facts non ha tutti i prodotti e serve la connessione; il riconoscimento dell'alimento dal nome può sbagliare, per questo il carrello si può correggere.
- Le notifiche vere da una web app su iPhone non sono possibili senza un server.
- La lettura dei file Word usa funzioni di Safari 16.4 o successivo.
