# Grand Northern Hollow Hotel

Avviare con Node 24, `npm ci` e `npm start`. Il server risponde su [127.0.0.1](http://127.0.0.1:1893/). Per aggiornare le pagine eseguire `npm run build`. Riavviare il server quando cambiano i percorsi, le sale private o il catalogo. Con `npm test` si verifica il flusso di prenotazione su un database temporaneo.

## Struttura

- Eleventy 3 genera 28 pagine con `src/pages.njk`. Le dieci pagine Markdown precedenti sono confluite nei template, nei dati e nel portale. Sono invariati gli indirizzi delle sezioni originali. Il vecchio percorso del club rimanda a Members.
- `src/_includes/base.njk` contiene intestazione, navigazione, metadati e footer. `home.njk` e `ui.njk` compongono la homepage, i moduli, le anteprime, la galleria e gli appuntamenti. I quattro menu e le candidature hanno file separati.
- `src/_data/hotel.js` contiene categorie, capienze, quantità, locali, articoli ed eventi. Gli eventi accettano date ISO, title, desc e url opzionale. Le quantità determinano l’inventario iniziale. Evitare di rinumerare o eliminare categorie con prenotazioni attive.
- `src/_data/photos.js` contiene le didascalie. Le immagini pubbliche WebP hanno suffissi -640, -1100 e -1800. Gli originali rimangono in Desktop/Hotel. Le immagini delle sale sono in `private` a 640 e 1280 px. La sequenza e le didascalie sono in `private/spaces.js`. Le fotografie della piscina sono provvisoriamente Echowood Spa 1 e 3. Le suite di torpore utilizzano la serie Nocturne Chambers. I file precedenti in src/img non vengono distribuiti salvo la favicon.
- `src/css/hollow.css` centralizza palette, spazi, righe e caratteri. Avorio e pergamena per le superfici, castagno per il testo, verde per la tenuta, vinaccia per la ristorazione e petrolio per il benessere. Il bronzo evidenzia i dettagli. Cormorant Garamond per i titoli, Libre Caslon Text per la lettura e Manrope per i controlli. La griglia a dodici colonne dell’introduzione e i blocchi a due colonne passano a una colonna a 760 px. `members.css` definisce la variante notturna. File e licenze dei caratteri in src/fonts.
- La sitemap e Open Graph usano l’indirizzo locale salvo configurazione di SITE_URL. Il solo output statico non comprende il portale o le API. Non pubblicare la directory di lavoro.

## Soggiorni e accesso

`server.js` ascolta solo su loopback. `reservations.js` usa SQLite in `~/.gnh-local/hotel.sqlite` oppure GNH_DB. Il check-in può essere oggi secondo il fuso del West Virginia. Il check-out libera la stanza per il prossimo ospite. La verifica seleziona un’unità libera per tutte le notti e la conferma in una transazione. La pagina ricontrolla ogni dieci secondi e al ritorno nella finestra. Sono memorizzati i dati di gioco, le date, il riferimento e lo stato di annullamento. Usare nomi di personaggi. Il riferimento privato consente di annullare la prenotazione. Non ci sono pagamenti, email automatiche o profili personali.

Il portale è scenografico. Entra avvia la sequenza ECLISSI e rende accessibili tutte le sei sale per 24 ore. Chiunque raggiunga il sito può entrare. I dati dei soggiorni non sono consultabili dal portale. Il server non espone un elenco degli ospiti. I moduli eventi e concierge preparano bozze email. Nessun servizio esterno è stato attivato.

## Verifiche e contenuti

Prima della migrazione il progetto statico aveva moduli senza invio, immagini mancanti, menu mobile senza gestione del focus e codice di accesso nel browser. Sono stati mantenuti il menu stagionale, le candidature e le informazioni astronomiche. Le fonti editoriali sono il brief, le conversazioni “Idee arredamento hotel” e “Redesign Hotel di lusso”, i contenuti precedenti compatibili e le correzioni successive. Restano da definire tariffe, orari non documentati, profili social, date degli eventi. Non sono state inventate offerte o date.

Le fonti della carta e le scelte sui prezzi sono documentate nelle [note di cantina](CANTINA.md).

Per le carte del Kiln e della Coalbox consultare le [note del bar](BAR.md).

## El Azar e Portafoglio ufficiale

Avviare con Node 24 e `npm start`. Il collegamento nella sala El Azar apre [la cassa e i tavoli](http://127.0.0.1:1893/members/azar/tavoli/). Anche il collegamento diretto passa dal portale. Su 127.0.0.1:1893 la cassa usa il Portafoglio ufficiale di Salvation. Occorre essere già collegati a ForumCommunity nello stesso browser. Il cambio modifica il saldo di gioco ufficiale. Per le prove usare una porta diversa.

La pagina tecnica gnhaccess ritorna all’Hotel attraverso src/js/visit.html. Il Worker usa lo stesso identificativo proveniente dal browser già usato dallo shop. La verifica del gruppo e dei personaggi non garantisce l’identità di chi presenta tale ID. Il collegamento accetta l’origine locale e https://northen-hollow.netlify.app. Per cambiare dominio aggiornare insieme guest.js, pagina tecnica, server e Worker.

La cartella integration conserva la pagina tecnica, la patch rispetto al Worker precedente a El Azar e il generatore degli asset. Dopo la build dell’Hotel eseguire il generatore dalla cartella del Worker. Il Worker e D1 sono gestiti separatamente dal sito. La migrazione private/azar/wallet-d1.sql è già applicata. Il solo push del sito non pubblica il server Node.

### Demo isolata

Avviare con `PORT=1894 npm start`.

Il browser riceve un identificatore casuale in un cookie locale HttpOnly. Il conto di prova parte da 1.000 dollari virtuali e può avere più nominativi, ognuno con le proprie fiches e la propria mano. Il cambio è 1:1, con mezze unità per riscuotere anche le vincite del blackjack. Sotto una fiche complessiva senza puntate in corso si può rinnovare il credito. Uscire dal club chiude l’accesso, ma conserva il conto di prova. Cancellare i cookie o usare un browser diverso crea un altro conto. Non è un sistema di autenticazione per una pubblicazione online.

Il server usa solo il database SQLite `~/.gnh-local/azar-demo.sqlite`, distinto da quello delle prenotazioni. Non legge né aggiorna il Portafoglio di Salvation. La variabile AZAR_DB permette di usare un file di test diverso. Le operazioni usano una transazione e una revisione per conto. Se due schede inviano la stessa revisione, solo la prima operazione può essere confermata. Il registro conserva le variazioni di entrambi i saldi. I movimenti mostrano le ultime 50 operazioni.

- Roulette europea a zero singolo, con puntate multiple su numeri, chance semplici, colonne e dozzine. Le selezioni sul tappeto restano provvisorie fino a Gira.
- Blackjack contro il banco, con un mazzo rimescolato per ogni mano, naturale 3:2, banco fermo sul 17 morbido, raddoppio sulle due carte iniziali. Senza split o assicurazione. Il mazzo e la carta coperta rimangono sul server. La mano aperta si conserva anche dopo il riavvio.
- Limite di 1.000 fiches per giro o mano, raddoppio incluso. Nessun pagamento reale o trasferimento esterno.

Le regole sono in `private/azar/casino.js`, la pagina e le interazioni nei file HTML, CSS e JavaScript della stessa directory. `npm test` comprende i test del casinò e delle prenotazioni.

### El Azar e Portafoglio in locale

Su una porta di prova resta attiva la demo. AZAR_WALLET_DB indica esclusivamente un database SQLite locale di laboratorio con lo schema del Portafoglio e il trigger apply_journal. Usare un file distinto da AZAR_DB. I saldi sono in centesimi. La cassa usa il conto dell’utente e i nomi dei singoli ospiti servono solo a separare le fiches.

Il gateway deve verificare la sessione del visitatore a ogni richiesta tramite resolveViewer, sostituire tutti gli header x-azar-* con quelli prodotti da private/azar/gateway.mjs e inoltrare al server locale lo stesso corpo e la sessione hotel con origine interna. AZAR_GATEWAY_SECRET deve essere casuale, condiviso solo fra i due server e di almeno 32 caratteri. Non accettare ff_mid, ID nel profilo o dati del browser come prova della sessione.

Il gateway SQLite di laboratorio non usa il database remoto. Eseguire npm test per verificare firma, isolamento e cambio.

### Prova del flusso ForumCommunity con D1

Avviare `npm run forum-test` e aprire http://127.0.0.1:1895/forum-test. La pagina simula ff_mid 7 e due utenti fittizi su Miniflare in memoria. Riavviare per azzerare la prova. Il collegamento è limitato alla pagina dei tavoli locale. Il saldo disponibile iniziale è 100,25 dopo una trattenuta di 50.

Il componente forum.js risponde solo al frame previsto. table.js chiede il visitatore prima di ogni azione. forum-api.mjs accetta il solo suggerimento del browser esclusivamente con il binding di laboratorio su loopback. Sul Worker occorrono una sessione verificata indipendentemente da resolveViewer, l’origine effettiva dei tavoli configurata nel componente, la rotta POST dei tavoli e la migrazione wallet-d1.sql sullo stesso binding DB del Portafoglio. Nessuna migrazione automatica. Il D1 conserva la partita privata e il registro separatamente dal saldo. Ogni cambio passa dal journal esistente. Non eliminare le revisioni dal registro, che impediscono i doppi addebiti.

### Prototipo OpenID Connect non attivo

Il percorso D1 in private/azar/worker.mjs è separato dalla demo e dal gateway SQLite. routes(config, assets) riceve un gestore degli asset e i parametri origin, issuer, authorize, token, jwks, client e uidClaim. Devono provenire dalla configurazione fidata del server. Occorre la conferma della piattaforma che il campo firmato indicato da uidClaim coincide con ff_mid. Non dedurlo dal nome utente o dal solo sub. Registrare il callback HTTPS /members/azar/tavoli/callback e limitare il destinatario in forum.js all’origine effettiva dei tavoli.

Il flusso richiede un client pubblico autorizzato con PKCE S256, prompt=none, iframe consentito e sessione disponibile nel browser. Il server scambia un codice monouso per ciascuna azione e verifica il token firmato prima di consultare D1. Evitare di registrare query del callback o corpi delle richieste. Se il fornitore richiede interazione, rifiutare l’accesso. Nessun fallback sull’ID dichiarato. I test usano esclusivamente un emittente simulato e non certificano la disponibilità di OpenID Connect su ForumCommunity.

## Sito pubblico

Il deploy Netlify usa netlify.toml e le funzioni members e reception. La pagina tecnica di Salvation riconosce i prefissi gnh- per lo sviluppo e gno- per il sito pubblico. L’ingresso scenografico non protegge dati riservati.

Le prenotazioni online usano il Worker gnh-reception e il database separato gnh-reservations. La conferma assegna una camera per tutto l’intervallo, partenza esclusa. Le richieste ripetute con lo stesso identificativo restituiscono la stessa conferma. Tenere privato il riferimento di cancellazione. Il database SQLite locale non viene sincronizzato. Le modifiche a reception/worker.mjs e all’inventario richiedono anche la pubblicazione del Worker di reception.
