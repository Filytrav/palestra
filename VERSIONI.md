# Versioni di Palestra

> **Nota: ad ogni aggiornamento della app, aggiornare questo file.**
> Aggiungi in cima una nuova sezione con numero di versione, data e l'elenco di cosa è stato aggiunto, cambiato o corretto. Le versioni più recenti stanno in alto.

Versione attuale: **3.3**

## Versione 3.3 (21/12/2026)

Rifinitura dell'interfaccia dopo un controllo di tutti i pulsanti (450 prove, nessun errore).

- **Corretto:** nella Lista della spesa i pulsanti del periodo (Oggi, 3 giorni, 7 giorni, Questa settimana, Questo mese) ora mostrano quello selezionato.
- **Nuovo:** periodo "Questo mese" (fino a fine mese). "Fino a domenica" si chiama ora "Questa settimana".
- **Nuovo:** Dati → *Schede visibili*: puoi nascondere Scheda, Dieta, Spesa e Dispensa dalla barra in basso. I dati restano e si raggiungono dalla Home. Oggi e Storico restano sempre.
- **Nuovo:** nella vecchia Spesa c'è un collegamento alla lista intelligente (che conosce dispensa e carrello).
- **Migliorato:** il tasto Allenamento nei giorni di riposo non è più "morto": spiega perché non parte.
- **Migliorato:** la sezione si chiama Dispensa, come la scheda in basso.
- **Migliorato:** su schermi larghi (PC) la barra in basso non si allarga più su tutto lo schermo.

---

## Versione 3.2 (21/12/2026)

Spesa al supermercato, gruppi di alimenti, caricamento della dieta e lista personalizzata. Il resto della app resta com'era.

- **Carrello della spesa**: in Alimentazione → Lista, "Scansiona prodotti" apre una scansione continua. Ogni prodotto scansionato va nel carrello e **scala subito "quello che manca"**; a fine spesa premi **"Ho finito la spesa"** e tutto passa in dispensa (si somma a quello che hai già dello stesso alimento). Prima di quel momento la dispensa non cambia.
  - Dopo ogni scansione la app dice quanto ti manca ancora di quell'alimento ("Carne bianca e pesce non grasso: ti mancano ancora 800 g").
  - Un prodotto già visto si aggiunge da solo, anche senza rete (ricordo codice, alimento e contenuto della confezione). Per un prodotto nuovo, se il nome corrisponde con sicurezza a un alimento della dieta e Open Food Facts dà il contenuto, viene aggiunto da solo; altrimenti si apre la scheda da completare e la scansione riparte.
  - Lo stesso codice letto di continuo dalla fotocamera non viene contato due volte entro 3,5 secondi; per prenderne due, ri-scansionalo dopo. Dal carrello puoi toccare un prodotto per correggerlo, toglierlo, aggiungere a mano o svuotare tutto.
- **Gruppi di alimenti**: **carne bianca e pesce non grasso** (pollo, tacchino, lonza, cosce, coniglio, merluzzo, spigola, orata, spada, tonno fresco, cernia, capone, dentice, calamari, polpo), **carne rossa e hamburger**, **riso** (basmati, integrale, normale). Nella lista contano insieme: se la dieta chiede 200 g di carne bianca o pesce e hai 300 g di pollo e 200 g di merluzzo, risulta coperto. Spuntando una riga di gruppo la app chiede quale alimento hai preso e quanto. Il dettaglio "in casa" mostra quanto hai di ciascuno.
- **Carica la dieta**: in Dieta → Modifica la dieta → "Carica la dieta". Da file **Word (.docx)**, file di testo, oppure incollando il testo. Prima mostra cosa ha capito (pasti, orari, alimenti, kcal e macro, gruppi) e la dieta cambia solo se confermi; "Annulla" la ripristina. Gli alimenti non riconosciuti diventano alimenti nuovi. Si può anche **esportare la dieta** in un file e ricaricarla (backup o altro telefono).
  - Formato atteso: un titolo per i giorni ("Giorni allenamento", "Giorni non allenamento"), i pasti con l'orario ("Colazione - ore: 09:30") e una riga per alimento con i grammi.
- **Lista personalizzata**: in fondo alla Lista aggiungi alimenti e grammi in più al periodo scelto, oppure attiva "Usa solo la mia lista" per ignorare la dieta.
- Migliorata la lettura dei dati da Open Food Facts (contenuto dalla confezione anche quando manca l'unità) e il riconoscimento dei nomi (olio, verdure, pollo, riso basmati…).

Limiti
- Non provata su un iPhone vero (fotocamera, scansione dal vivo): provata con una fotocamera simulata e il codice a barre di prova.
- La lettura del .docx usa funzioni recenti del browser (Safari 16.4 o più nuovo); se non va, usa "Incolla il testo".
- Il riconoscimento dei prodotti scansionati può sbagliare alimento: controlla il carrello. Prodotti senza contenuto noto (es. bottiglie in ml senza peso) aprono la scheda.

---

## Versione 3.1 (01/12/2026)

- **Dispensa aggiornata in automatico dalla lista**: spuntando un articolo, viene aggiunto alla dispensa con la quantità da comprare (si somma alla scorta già collegata allo stesso alimento, o ne crea una nuova). Con "Ho già" la scorta viene portata a quanto serve per il periodo. Togliendo la spunta, o con "Rimetti in lista", la dispensa torna com'era; c'è anche "Annulla" nel messaggio.
- In fondo alla Lista c'è l'interruttore "Aggiorna la dispensa in automatico": se lo spegni torna la conferma di prima, con quantità e scadenza.
- Limite: in automatico la scadenza non c'è e le quantità sono quelle calcolate dalla lista (con "Ho già" è quanto serve, non quanto hai davvero): le correggi toccando il prodotto in Dispensa.

---

## Versione 3.0 (01/12/2026)

Nuova sezione **Alimentazione** (scheda "Dispensa" nel menu in basso). Dieta, Spesa e tutto il resto restano come prima.

- **Dispensa**: prodotti con nome, marca, quantità, unità (g, kg, ml, L, pezzi, confezioni), categoria, scadenza, posizione, note e codice a barre. Ricerca, filtri (in scadenza, esauriti, categoria), "Consumato" per sottrarre una quantità o segnare finito. Le scorte restano dopo la chiusura dell'app e sono nel backup.
- **Lista intelligente**: scegli il periodo (da / a, oppure Oggi, 3 giorni, 7 giorni, fino a domenica). Per ogni alimento della dieta mostra quanto serve, quanto hai in dispensa e quanto comprare (serve − in casa), per categoria. Spunta gli acquisti, cambia le quantità, aggiungi articoli a mano senza duplicati, copia la lista.
  - Un prodotto conta solo se lo colleghi a un alimento della dieta.
  - Conversioni automatiche tra g e kg, ml e L. Per pezzi, confezioni o litri indica il peso di 1 unità in grammi, altrimenti non si convertono e te lo segnalo.
  - Le alternative (carne, riso…) usano la scelta fatta in Dieta; i condimenti sono segnati come opzionali.
- **Acquisti**: quando spunti un articolo, l'app chiede quanto ne hai preso e la scadenza e lo mette in dispensa solo dopo la tua conferma; si può sommare a uno già presente o "Solo spunta".
- **Scansione del codice a barre**: Aggiungi prodotto → Scansiona. Legge il codice con la fotocamera, oppure da una foto, oppure lo scrivi a mano. Cerca il prodotto su Open Food Facts (gratuito, serve la connessione), mostra sempre una schermata di conferma e chiede quante confezioni hai (confezioni × contenuto). Se il prodotto non si trova o manca la rete, compili a mano con il codice già inserito. Se il codice è già in dispensa, avvisa e somma solo se confermi. Gestiti permesso negato, fotocamera assente e codice illeggibile.
- **Dieta modificabile**: in Dieta c'è "Modifica la dieta": pasti, orari, alimenti, quantità, alternative, note, giorni di allenamento/riposo, nuovi alimenti. Gli obiettivi di calorie e macro del piano non cambiano; gli alimenti nuovi non hanno valori nutrizionali. Si può ripristinare la dieta originale.
- **Scadenze**: elenco per urgenza.
- Esporta in Excel: nuovo CSV della dispensa.

Dipendenze e limiti
- Il lettore di codici è una libreria locale (`zxing.min.js`, ZXing, Apache-2.0): va caricata sul GitHub insieme agli altri file.
- Open Food Facts: gratuito, senza chiave; non ha tutti i prodotti.
- Foto del prodotto e riconoscimento automatico: non fatti (decisione del 01/12/2026). Meal prep, calendario pasti e sottrazione degli ingredienti dopo un pasto: fase 3, non ancora fatti.
- Sul telefono la fotocamera serve il permesso del browser. Non provata su un iPhone vero.

---

## Versione 2.3 (16/11/2026)

Correzione
- **Stili come nell'anteprima**: nella 2.2 gli stili della settimana e i colori erano diversi da quelli mostrati nell'anteprima. Ora sono gli stessi: anelli concentrici con legenda (allenamenti, pasti, proteine), mese a calendario con "Apri", barre del volume con il totale della settimana, minimale con la frase del giorno; colori Azzurro, Notte, Oceano, Forest, Sport; forme e densità come in anteprima (con "piatte" i riquadri Allenamento e Dieta sono colorati senza bordo).
- Lo stile "Mese" occupa più spazio: la Home può scorrere.

Cambiato
- **Dati riordinato in sezioni**: Aspetto, Allenamento (recupero e suono), Obiettivi e pesata, Promemoria, Esporta in Excel, Backup e dati, Informazioni. Ogni voce mostra un riassunto e si apre in una pagina con la freccia per tornare indietro.
- Tolto il tasto "Anteprima stili": le scelte si vedono subito sull'app.

---

## Versione 2.2 (15/11/2026)

Aspetto (Dati → Aspetto)
- **5 stili della settimana in Home**: pallini (come prima), barre del volume giornaliero, ultime 4 settimane, anelli (sedute, pasti, proteine), minimale.
- **Colori**: due nuovi, Oceano e Foresta, oltre ad Apple-like, Scuro e Sport.
- **Densità** comoda o compatta e **forma delle card** tonde, quadrate o piatte.

Funzioni nuove
- **Obiettivi**: sedute a settimana e proteine al giorno (stima), mostrati nella settimana; conta anche le settimane di fila in cui raggiungi l'obiettivo.
- **Riepilogo settimanale** in cima al Diario (sedute, serie, volume, pasti, creatina, peso) con navigazione tra le settimane e una nota per settimana.
- **Cerca nel Diario**: esercizi, note, sgarri, nome dell'allenamento, date.
- **Cronometro** libero e conto alla rovescia (con suono) dal tasto "Cronometro" in "Segna al volo".
- **Pesata settimanale**: scegli il giorno; se non hai pesi negli ultimi 6 giorni compare "Pesata" in Home.
- **Superset**: in Scheda, dentro l'esercizio, "Superset con il successivo". In modalità serie le serie si alternano e il recupero parte solo a fine giro.
- **Condividi una scheda**: file o codice "PAL1:"; **Importa una scheda** da file o codice (i dati vengono ripuliti e si crea una scheda nuova).
- **Promemoria nel Calendario**: file .ics con eventi settimanali e avviso (allenamento, pesata, creatina, pasti). Le notifiche vere non sono possibili da una web app su iPhone.

Non incluso: import da Strava / Apple Fitness (resta nei punti aperti).

---

## Versione 2.1.1 (15/11/2026)

Correzione
- **Settimana nella Home**: sugli schermi bassi (Safari con la barra dell'indirizzo, iPhone piccoli) la riga della settimana spariva del tutto, per cui sembrava non funzionare. Ora si vede sempre; sugli schermi bassi diventa più compatta e nasconde solo la riga con peso, giorni di fila e sedute. La Home continua a entrare senza scorrere. Toccando un giorno si apre il Diario su quel giorno.

---

## Punti aperti

Idee valutate e non ancora fatte. Quando decidiamo, si tolgono da qui. Il piano completo, con la roadmap, è in PIANO.md.

- **Import di corse, camminate e altri sport (Strava, Apple Fitness)** — da decidere (13/11/2026).
  - Un collegamento automatico non è possibile: Strava richiede un accesso con un segreto che su un sito statico (GitHub Pages) non si può nascondere, e l'app Salute di Apple non è raggiungibile dal browser.
  - Strada fattibile, a mano: importare `activities.csv` dall'archivio dati di Strava e i file GPX o TCX; importare `export.xml` da Apple Salute (letto a pezzi, può essere lento se il file è molto grande); in alternativa un Comando Rapido di iPhone che esporta solo gli allenamenti.
  - Le attività si vedrebbero nel Diario, nel calendario e nei giorni di fila (tipo, durata, distanza, calorie), senza doppioni, con anche l'inserimento a mano. Serve un nuovo tipo di dato: lavoro medio-grande.
  - Da decidere: se usi Strava, Apple Watch o tutti e due, e quali sport registrare.

---

## Versione 2.1 (13/11/2026)

Novità
- **Cambia ordine degli esercizi anche nella modalità serie**: il link "Ordine" (nella serie e nel recupero) e il pulsante "Cambia ordine degli esercizi" nella lista aprono un elenco con le frecce su e giù e "In fondo" (utile quando la macchina è occupata). L'ordine vale per l'allenamento di oggi; "Salva questo ordine nella Scheda" lo rende fisso. Il prossimo esercizio è sempre il primo con serie ancora da fare.
- **Allenamento libero**: nella schermata Allenamento, il pulsante "+ Libero" accanto ai giorni di scheda avvia una seduta vuota. Scegli gli esercizi cercandoli tra quelli già usati (ritrovi i carichi dell'ultima volta, i record e i grafici) oppure crei un esercizio nuovo con il suo gruppo muscolare. Si usa come un allenamento normale: modalità serie, riepilogo, Diario. "Salva come scheda" lo trasforma in una nuova scheda. Nel Diario compare come "Allenamento libero".

---

## Versione 2.0 (22/10/2026)

Grafica e dettagli
- **Home più viva**: la settimana in una riga (fatto, previsto, non fatto, riposo; toccando un giorno si apre nel Diario) e sotto il peso di oggi, i giorni di fila con attività e le sedute della settimana. Sugli schermi bassi la riga della settimana si nasconde per non far scorrere la home.
- **Stato vuoto**: se la scheda non ha esercizi, la home propone "Crea la scheda" con un'illustrazione.
- **Grafici**: fascia colorata "Programma" nel grafico del peso e anello dorato "Record" sul valore più alto di un esercizio.
- **Recupero**: l'anello diventa ambra negli ultimi 10 secondi e verde a fine recupero; la serie appena fatta compare con una piccola animazione (si ferma con "Riduci movimento").
- **Scheda**: gli esercizi sono card compatte che si aprono con un tocco, con le frecce per spostarli su e giù.
- **Dieta**: un'icona per ogni alimento e i pasti già fatti più sbiaditi.
- **Avviso "Annulla"** più piccolo e sopra la barra in basso.
- **Tipografia**: titoli più grandi e numeri a larghezza fissa, così non ballano mentre cambiano.
- **Tema scuro**: pallini del calendario più luminosi; tema Sport con il suo colore sui giorni fatti.
- **Orizzontale**: la modalità serie e il recupero sono più compatti con il telefono girato.
- **Avvio**: logo mentre l'app si carica e colore della barra del browser che segue chiaro e scuro.

---

## Versione 1.9.1 (22/10/2026)

Correzione: su iPhone, in Safari e nell'app sulla Home, le nuove versioni potevano non comparire per ore.
- L'app ora chiede sempre al sito se i file sono cambiati, invece di usare la copia tenuta dal telefono.
- Nuovo pulsante **Controlla aggiornamenti** in Storico, Dati: cancella la copia salvata e ricarica l'app. I tuoi dati non si toccano.

---

## Versione 1.9 (22/10/2026)

Novità
- **Schermata di benvenuto** al primo avvio (solo se l'app non ha ancora dati): "Sono nuovo" (tutorial in 4 passi: peso e altezza, giorni di allenamento, scheda vuota o di esempio, modalità serie, dieta e Diario), "Ho già usato l'app" (importa il backup) oppure "Salta" (parti da zero, senza dati né esempi). Dal tutorial si può fare una **prova guidata** con dati di esempio che non finiscono nello storico. Il tutorial si rivede da Storico, Dati.
- **Annulla**: dopo aver eliminato un esercizio, una variante o una serie, o dopo un import o un ripristino, compare "Annulla" per 6 secondi. Eliminare un esercizio non chiede più conferma.
- **Modifica dei giorni passati**: nel Diario, toccando un giorno, "Modifica la seduta" permette di correggere peso, zavorra e ripetizioni, aggiungere o togliere serie, o eliminare la seduta. I pasti di un giorno passato si correggono toccandoli (non fatto, fatto, saltato, sgarro).
- **Calorie e proteine**: nella Dieta e nel dettaglio del giorno, quante ne hai mangiate rispetto al totale previsto. È una stima: il totale del giorno viene diviso tra i pasti usando valori medi degli alimenti.
- **Backup più comodo**: su iPhone "Esporta il backup" apre il foglio di condivisione, da cui puoi salvare in File o iCloud Drive.
- **Avviso di nuova versione**: quando i file su GitHub cambiano, in alto compare "Nuova versione disponibile, Aggiorna".
- **Spazio usato** in Dati, con avviso se i dati diventano molti.

Cambiato
- Scheda vuota: Oggi spiega come aggiungere gli esercizi; il peso corporeo può non esserci.
- Contrasto più forte se l'iPhone ha "Aumenta contrasto" e contorno ben visibile sui pulsanti con la tastiera.
- Controllati i tempi con 500 giorni di storico (circa 900 KB di dati): le schermate si aprono in pochi millisecondi, e l'app funziona anche senza rete.

---

## Versione 1.8 (21/10/2026)

Novità
- **Modalità serie** a schermo intero: un solo esercizio alla volta, peso e ripetizioni con grandi pulsanti − e +, già precompilati dall'ultima volta, nota sull'esercizio e pulsante "Serie fatta". Si apre dal pulsante "Modalità serie" nell'allenamento.
- **Recupero a schermo intero** con anello che si svuota, +15 s, "Salta il recupero" e anteprima della serie successiva. Il suono finale resta.
- **Recupero diverso per ogni esercizio** (ad esempio 1 min 30 s): si imposta in Scheda; gli esercizi senza impostazione usano il recupero generale (ora da 30 s a 5 min).
- **Riepilogo di fine allenamento**: durata, serie, volume, confronto con la volta scorsa, nuovi record, come è andata (leggero, giusto, pesante) e nota.
- **Calendario del mese** nello Storico: la scheda "Sedute" diventa "Diario", con giorni di allenamento fatti o previsti, pallini per i pasti (seguiti, sgarro, saltato, incompleti) e dettaglio del giorno toccato.

Cambiato
- Il promemoria del backup è ora una finestra (come la domanda sul tipo di giorno) e non occupa più spazio nella home.

---

## Versione 1.7.1 (15/10/2026)

Correzione della 1.7: il peso corporeo e la linea di tendenza erano poco visibili.

- Addominali ora parte a "Peso corporeo": nella schermata Allenamento si vede il peso corporeo (l'ultimo registrato) e nelle serie non c'è più il campo kg. Si cambia in Scheda, voce "Carico" (Pesi, Peso corporeo, Peso corporeo + zavorra). Chi aveva già scelto un carico diverso lo conserva.
- La linea di tendenza del peso (tratteggiata) compare dal secondo peso registrato, non più dal terzo. Se hai un solo peso, sotto il grafico c'è scritto quando compare. Se ti pesi una volta a settimana la linea tratteggiata coincide quasi con quella piena: la differenza si vede con più pesate nella stessa settimana.
- Cache del service worker: palestra-v1.7.1.

---

## Versione 1.7 (15/10/2026)

Pasti saltati e sgarri, esercizi a corpo libero con zavorra, note, promemoria del backup, tendenza del peso e domanda sul giorno all'apertura. I dati della 1.6 si conservano.

### Dieta
- Ogni pasto ha due tasti, "Saltato" e "Sgarro". Lo sgarro conta come mangiato ma fuori piano e ha una nota facoltativa ("tiramisù"). Il saltato conta come non mangiato.
- Spuntare un pasto saltato toglie il "Saltato"; togliere la spunta a uno sgarro toglie lo sgarro.
- Nella home il pasto saltato non compare più come "prossimo" e il suo tasto cambia colore (rosso per saltato, giallo per sgarro).
- Aderenza: i pasti "seguiti" sono quelli mangiati senza sgarri, rispetto a quelli previsti. Saltati e sgarri sono contati a parte.
- Controllo: la riga "Fuori piano" nelle settimane, e nel riepilogo copiabile le righe "Pasti: ..., 1 sgarro, 1 saltato" e l'elenco "Sgarri" con data, pasto e nota.
- CSV dei pasti: valori Sì, No, Saltato, Sgarro e una colonna con le note sugli sgarri.

### Allenamento
- Esercizi a corpo libero: in Scheda, per ogni esercizio, "Carico" può essere Pesi, Peso corporeo oppure Peso corporeo + zavorra.
- Peso corporeo: il peso è l'ultimo che hai registrato fino a quel giorno e resta salvato nella serie, quindi gli allenamenti passati non cambiano se il peso sale. Con "+ zavorra" scrivi solo i chili aggiunti.
- Record, volumi, grafici ed esportazione usano il carico totale (corpo + zavorra). Il CSV delle serie ha la nuova colonna "Zavorra (kg)".
- Nota per esercizio: sotto le serie di ogni esercizio un campo di testo. La volta dopo, sopra le serie, compare l'ultima nota. Le note si vedono anche in Storico, Sedute, e nel CSV delle serie.

### Home e dati
- Domanda del giorno: alla prima apertura di ogni giorno una finestra chiede se oggi è allenamento o riposo, con il tipo previsto dalla settimana evidenziato. "Decido dopo" o Esc la chiudono. Non ricompare lo stesso giorno.
- Promemoria del backup: se non salvi un backup da 7 giorni (o non lo hai mai fatto e usi la app da 7 giorni) compare un avviso nella home, con "Salva il backup" e "Più tardi" (nasconde per 3 giorni). In Storico, Dati si vede la data dell'ultimo backup.
- Tendenza del peso: sul grafico una linea tratteggiata con la media degli ultimi 7 giorni, e sotto la variazione rispetto a una settimana prima. Compare dal terzo peso registrato.

### Non fatto
- Scorta in casa nella spesa: c'era già ("Ho già" nella lista, e le spunte "Preso").

### Tecnico
- Nuovi campi nei giorni salvati (flags, slip, exnote) e nell'esercizio (bw), migrazione automatica. Impostazioni: lastBackup, backupSnooze, dayAsked. Cache palestra-v1.7.

---

## Versione 1.6 (15/10/2026)

Controllo delle 4 settimane, aderenza, record personali, esportazione in Excel, anteprima degli stili e suono di fine recupero. I dati della 1.5 si conservano.

### Suono di fine recupero
- Quando il timer arriva a zero la app suona tre note brevi (oltre alla vibrazione, che su iPhone non funziona).
- In Storico, Dati: interruttore "Suono a fine recupero" e tasto "Prova il suono".
- Il browser abilita l'audio solo dopo un tuo tocco: basta aver toccato la app una volta. Su iPhone il tasto silenzioso e il volume contano.

### Storico
- Quattro sezioni: Progressi, Controllo, Sedute (l'ex "Allenamenti") e Dati.

### Controllo delle settimane
- Il programma parte il 9/10/2026 e dura 4 settimane: il controllo è il 6/11/2026. In alto i giorni trascorsi e quanti ne mancano.
- Peso con grafico, sedute fatte e pasti spuntati, tabella settimana per settimana, creatina.
- Misure (petto, vita, fianchi, braccio, coscia) con data, tabella inizio, ora e variazione, e possibilità di eliminarle.
- Riepilogo per il controllo, pronto da copiare.

### Progressi
- Record personali per gruppo muscolare: il miglior set di ogni esercizio (prima il peso, poi le ripetizioni), con l'etichetta "Nuovo" negli ultimi 7 giorni.
- Aderenza: barre per settimana, Allenamenti oppure Pasti. Si conta dal primo giorno registrato; i pasti solo nei giorni già conclusi.

### Dati
- Esporta in Excel: file CSV (punto e virgola, decimali con la virgola) per serie e allenamenti, peso e misure, pasti e creatina.
- Anteprima stili: Apple-like, Scuro e Sport, con "Usa questo stile".

### Tecnico
- Nuovo campo misure nei dati salvati, migrazione automatica. Cache del service worker palestra-v1.6.
- Il backup JSON include misure e impostazione del suono.

---

## Versione 1.5 (14/10/2026)

Home a due bottoni, selettore degli esercizi con varianti, sezione Progressi con grafici e gruppi muscolari. I dati salvati nelle versioni 1.0 e 1.1 si conservano: la app li aggiorna da sola al primo avvio.

### Home
- Schermata iniziale con due bottoni grandi, Allenamento e Dieta, separati e senza scorrimento: restano interi anche sugli schermi piccoli.
- Ogni bottone mostra l'avanzamento di oggi (serie fatte su totali, pasti fatti su totali) e porta alla sua schermata, con freccia per tornare indietro. Funziona anche il gesto o il tasto indietro del telefono.
- Layout e stile uguali all'anteprima della 1.1 (stile Apple-like di partenza, Scuro e Sport restano disponibili).
- "Segna al volo" resta sotto i bottoni: Creatina e i pasti del giorno.
- Il timer di recupero compare solo nella schermata Allenamento, così non copre home e grafici.
- Se oggi è riposo il bottone Allenamento è spento; per allenarti comunque tocca Allenamento nel selettore in alto.

### Allenamento: selettore degli esercizi
- Gli esercizi con più alternative hanno un selettore a due voci, con il peso di ciascuna: Pectoral machine / Croci, Dorsali / Lat machine presa larga, Spalle Multipower / Panca al rack.
- Ogni variante ha i suoi pesi, il suo "ultima volta", il suo massimo e il suo storico. Le serie già registrate di Pectoral machine, Dorsali e Spalle Multipower sono state assegnate alla prima variante.
- Il peso che compare in ogni serie parte dall'ultimo usato con quell'esercizio.
- In Scheda si possono aggiungere ed eliminare varianti e dare a ciascuna serie, ripetizioni e kg.
- In Scheda ogni esercizio ha il suo gruppo muscolare (Petto, Dorso, Spalle, Bicipiti, Tricipiti, Gambe, Addome, Altro).

### Storico: Progressi
- Lo Storico ha tre sezioni: Progressi, Allenamenti, Dati.
- Filtro per periodo: 7 giorni, 30 giorni, sempre. In alto: allenamenti, serie e volume del periodo.
- Peso corporeo: grafico dell'andamento e inserimento del peso di oggi.
- Esercizio: scegli l'esercizio (anche ogni singola variante) e guarda l'andamento di carico massimo, 1RM stimato, volume, ripetizioni o serie, con Migliore, Ultimo e Variazione.
- Gruppi muscolari: grafico a barre dei gruppi allenati, per numero di serie o per volume.
- Volume per allenamento: andamento dei chili sollevati seduta dopo seduta.
- Toccando un punto o una barra si vede il dettaglio, e "Mostra i dati" apre la tabella dei valori.
- Allenamenti: elenco delle sedute, con il dettaglio di ogni esercizio.
- Dati: tempo di recupero, stile della app, esporta e importa il backup, ripristina i dati di base.

### Dati di base dal tuo backup del 13/10/2026
- Scheda aggiornata: Pectoral machine / Croci 4 serie da 10, Row presa bassa 4 serie da 10, Pressa 4 serie da 10 a 80 kg.
- Allenamenti di martedì, giovedì e sabato; recupero di 1 minuto.
- Allenamento del 13/10 con carichi e ripetizioni reali, pasti di quel giorno, peso di partenza 68,5 kg.
- Compaiono quando la app parte senza dati, oppure con "Ripristina i dati di base".

### Tecnico
- Nuovo file `charts.js` (grafici in SVG, senza librerie). File della app: `index.html`, `style.css`, `data.js`, `charts.js`, `app.js`, `sw.js`, `manifest.webmanifest`, cartella `icons`.
- Stessa chiave di salvataggio delle versioni precedenti (nessuna perdita di dati); i pasti segnati in due modi nella 1.1 sono stati uniti.
- Copia offline aggiornata alla 1.5.
- Provata con test automatici nel browser (Chromium) su schermi da 320 a 430 pixel di larghezza, con il file di backup caricato.

---

## Versione 1.1 (13/10/2026)

Ricostruita dal backup. Nuova home "Oggi" e tre stili.

- Home Oggi con scelta Allenamento o Riposo, scheda del giorno con riepilogo (giorno, serie fatte, prossima serie) e pasti con spunta.
- "Segna al volo": Creatina, Colazione, Pranzo e Cena.
- Tre stili selezionabili: Apple-like, Scuro e Sport.
- Anteprima della home (`preview-home.html`) usata per scegliere il layout.

---

## Versione 1.0 (13/10/2026)

Prima versione. Web app statica per GitHub Pages, installabile sulla schermata Home dell'iPhone e utilizzabile anche offline.

### Oggi
- Scelta del tipo di giorno: Allenamento o Riposo.
- In allenamento: giorno di scheda proposto in rotazione (dopo il Giorno 1 il Giorno 2, e così via), cambiabile con un tocco.
- Per ogni esercizio: kg e ripetizioni per ogni serie, già precompilati con i valori della scheda.
- Disco di completamento serie, con timer di recupero (predefinito 1 minuto e 30) con +15 secondi e salta.
- Indicazione dell'ultima volta (carichi e ripetizioni dell'allenamento precedente).
- Avviso "Nuovo massimo" quando superi il carico massimo degli allenamenti precedenti.
- Aggiungi o togli serie, note dell'allenamento, progresso "X di Y serie".
- Schermo che resta acceso durante l'allenamento.
- Pasti del giorno già adattati al tipo di giorno, con spunta "Mangiato" e macro della giornata.

### Scheda
- Tre giorni di allenamento caricati dalla nota: Giorno 1, Giorno 2, Giorno 3.
- Modifica di nome, serie, ripetizioni, kg e nota di ogni esercizio, più aggiunta e eliminazione di esercizi.
- Esercizi senza valori (Pressa, Leg curl, Schiena) segnati "da definire"; Addominali a corpo libero.
- Interpretazioni da verificare: Alzate laterali e Row presa larga come 5 serie da 12; Spalle a 14 kg con nota "14/12".

### Dieta
- Due piani dal documento del 09/10/2026: giorni di allenamento (2200 kcal) e giorni non allenamento (2250 kcal), con orari, grammature e macro.
- Scelta dell'alimento dove la dieta prevede alternative (carni bianche e pesce, riso basmati o integrale, carne rossa o hamburger) e del condimento del riso.
- Promemoria del controllo dopo 4 settimane (6 novembre 2026).

### Spesa
- Selezione per ogni giorno della settimana: A allenamento, R riposo, trattino escluso (predefinito lunedì, mercoledì e venerdì in allenamento).
- Lista calcolata dai pasti dei giorni scelti, con quantità sommate e raggruppate per categoria.
- Segue le scelte fatte in Dieta (tipo di carne o pesce, riso, condimento con tonno, salsa o piselli).
- Spunta "preso", "Ho già" con sezione Già in casa, copia della lista, azzera le spunte.

### Storico
- Peso corporeo con grafico (peso di partenza 68,5 kg dal 09/10/2026).
- Grafico e ultime sedute per ogni esercizio.
- Elenco degli ultimi allenamenti con serie fatte e kg sollevati.
- Impostazione del tempo di recupero.
- Esporta, importa e cancella i dati (i dati sono salvati solo sul telefono).

### Tecnico
- File: `index.html`, `style.css`, `data.js` (dieta e scheda di partenza), `app.js`, `sw.js`, `manifest.webmanifest`, cartella `icons`.
- Nessun server e nessuna dipendenza: solo i caratteri Barlow caricati da Google Fonts, con alternative locali se offline.
