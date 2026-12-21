# Palestra

Web app personale: scheda di allenamento interattiva, dieta che cambia nei giorni di allenamento e lista della spesa generata dai pasti. Funziona offline e si installa sulla schermata Home dell'iPhone.

## Pubblicare su GitHub Pages

1. Crea un repository su GitHub (per esempio `palestra`).
2. Carica **il contenuto** di questa cartella nella radice del repository (index.html, app.js, charts.js, data.js, style.css, sw.js, manifest.webmanifest, cartella icons).
3. Vai in Settings, poi Pages. In "Build and deployment" scegli "Deploy from a branch", branch `main`, cartella `/ (root)`, e salva.
4. Dopo un minuto l'app è su `https://TUO-UTENTE.github.io/palestra/`.
5. Sull'iPhone apri il link in Safari, tocca Condividi, poi "Aggiungi alla schermata Home".

## Come funziona

- **Oggi**: due bottoni, Allenamento e Dieta. Allenamento apre il giorno di scheda (propone il successivo in rotazione) con kg e ripetizioni per ogni serie: tocca il disco per segnare la serie fatta e parte il timer di recupero. Negli esercizi con alternative (Pectoral machine / Croci, Dorsali / Lat machine, Spalle Multipower / Panca al rack) scegli quale hai fatto e vedi i suoi pesi. Dieta apre i pasti di oggi, già adattati al tipo di giorno. "Segna al volo" spunta creatina e pasti. Ogni pasto può essere segnato Saltato o Sgarro (con nota). Gli esercizi a corpo libero possono usare il peso corporeo o il peso corporeo più zavorra (si sceglie in Scheda). Alla prima apertura del giorno la app chiede se è allenamento o riposo.
- **Scheda**: modifica esercizi, varianti, serie, ripetizioni, carichi, note e gruppo muscolare.
- **Dieta**: i due piani (allenamento e riposo) con orari, grammature e macro. Dove vedi la sottolineatura tratteggiata puoi cambiare alimento o condimento.
- **Spesa**: nella riga dei giorni tocca per scegliere A (allenamento), R (riposo) o trattino (escluso). La lista somma le quantità di tutta la settimana secondo le scelte fatte in Dieta. Puoi spuntare, mettere "Ho già" e copiare la lista.
- **Storico**: Progressi (peso, esercizi, record, gruppi muscolari, volume, aderenza), Controllo (4 settimane, misure, riepilogo), Sedute (elenco) e Dati (recupero, suono, stile, anteprima stili, esportazione CSV, backup).

## Dati e backup

I dati sono salvati nel browser del telefono (non online). Se cambi telefono o cancelli i dati di Safari li perdi, quindi ogni tanto usa Storico, poi "Esporta il backup".

## Aggiornare la dieta

Dopo il controllo delle 4 settimane modifica `data.js` (grammature, alimenti, calorie, data di inizio) e ricarica il file su GitHub. L'app si aggiorna da sola al prossimo avvio con la rete.


## 1.8
Modalità serie a schermo intero, recupero con anello, recupero per esercizio (Scheda), riepilogo di fine allenamento e calendario nel Diario (Storico).


## 1.9
Benvenuto al primo avvio con tutorial e prova guidata, annulla, modifica dei giorni passati, calorie e proteine (stima), backup con foglio di condivisione, avviso di nuova versione.


## 2.0
Home con settimana, scheda a card con riordino, icone nella dieta, grafici con record e fascia programma, animazioni del recupero, tema scuro più curato, modalità orizzontale.


## 2.1
Cambio ordine degli esercizi (anche in modalità serie) e allenamento libero. Punti aperti: vedi VERSIONI.md.


## 2.2
Aspetto personalizzabile (5 stili settimana, 5 colori, densità, forme), obiettivi, riepilogo settimanale, ricerca nel Diario, cronometro, pesata, superset, condivisione schede, promemoria .ics.


## 2.3
Stili della settimana e colori come nell'anteprima; Dati riordinato in sezioni.


## 3.0
Alimentazione: dispensa, lista intelligente, scansione barcode (Open Food Facts + ZXing in `zxing.min.js`), dieta modificabile.


## 3.1
Dispensa aggiornata in automatico dalla lista della spesa (con interruttore e annulla).


## 3.2
Carrello della spesa con scansione continua (aggiorna subito quello che manca, poi la dispensa a fine spesa), gruppi di alimenti (carne bianca e pesce, carne rossa, riso), caricamento della dieta da Word, testo o file, lista personalizzata della settimana.


## 3.3
Controllo di tutti i pulsanti, periodi della lista evidenziati, "Questo mese", schede nascondibili (Dati → Schede visibili), tasto Allenamento chiaro nei giorni di riposo.


## Piano
Cosa c'è, cosa manca e la roadmap: vedi PIANO.md.
