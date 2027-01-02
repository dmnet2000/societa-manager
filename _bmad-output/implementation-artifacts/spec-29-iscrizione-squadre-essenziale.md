---
title: 'Epic 29 essenziale: iscrizione delle squadre al Torneo'
type: 'feature'
created: '2027-01-02'
status: 'review'
covers: ['29.1 (ridotta)', '29.3 (ridotta)', '29.5 (ridotta)']
---

## Richiesta
Utente, 2027-01-02: «serve solo aprire il portale alle iscrizioni abilitandolo da amministratore, poi le squadre possono compilare il form di iscrizione», in autonomia fino a fine epica.

## Fuori perimetro
Pasti, quote, pagamenti, link personale di modifica, email al referente, rosa atlete, Turnstile (serve una chiave Cloudflare). Restano in backlog in epics.md (29.2, 29.4, 29.6-29.8).

## A. Apertura (solo ADMIN)
Nella pagina dell'Edizione (`/app/torneo/[edizioneId]`), sezione «Iscrizioni delle squadre»:
1. Campi: iscrizioni aperte sì/no, chiusura (data e ora, facoltativa), testo informativo (facoltativo, max 2000), email che riceve gli avvisi (facoltativa, validata).
2. Aperte = flag attivo E chiusura assente o futura. La data inserita è ora di Europe/Rome; attenzione all'ora legale. Una funzione pura, con `adesso` iniettato.
3. Al massimo un'Edizione con il flag attivo: garanzia nel DB (indice unico parziale) e messaggio chiaro. Aprire con una chiusura già passata è rifiutato. Serve almeno una Categoria.
4. Il DIRIGENTE vede lo stato ma non modifica; controllo nell'azione, non solo nella pagina.

## B. Modulo pubblico `/torneo/iscrizione`
1. Senza account, anche per chi non è autenticato. L'Edizione è quella con iscrizioni aperte (non per forza la «corrente»). Su `/torneo` il link «Iscrivi la tua squadra» compare solo a iscrizioni aperte.
2. Campi: società, referente (nome, email, telefono), da 1 a 6 squadre (Categoria + nome squadra), note, presa visione privacy obbligatoria. Nessun dato di atlete: una riga chiede di non scriverne nelle note.
3. Categorie piene (squadre iscritte >= numeroMassimoSquadre) o con calendario già generato: «posti esauriti» / «iscrizioni chiuse», non selezionabili. Le richieste in attesa non occupano posto.
4. Invio: la richiesta nasce IN_ATTESA. Tutta la validazione è ripetuta sul server (stato aperto, categoria di QUELLA edizione, lunghezze massime, squadre doppie nella stessa richiesta). Con un errore i dati scritti NON si perdono.
5. Conferma a schermo, chiara: la richiesta è ricevuta, non ancora confermata; l'organizzazione ricontatta il referente. Un codice breve casuale non riconducibile a dati interni.
6. Doppio invio: una chiave di idempotenza generata dal modulo, unica nel DB; due invii uguali = una richiesta e la stessa conferma.
7. Anti-abuso senza servizi esterni: campo honeypot (rifiuto senza salvare, risposta generica), tempo minimo di compilazione, massimo 5 richieste all'ora per la stessa email e massimo 300 in attesa per Edizione. Non si salva l'indirizzo IP.
8. Se c'è l'email dell'organizzazione, avviso con il solo fatto che c'è una nuova richiesta, società e numero di squadre, e dove vederla. Un errore di invio non tocca la richiesta e non mette dati personali nei log. Nessuna email all'indirizzo scritto nel modulo: non è verificato e si presterebbe a invii a terzi.
9. A iscrizioni chiuse: «Iscrizioni chiuse», senza modulo. Chiusura mentre si compila: messaggio chiaro all'invio.

## C. Richieste (`/app/torneo/[edizioneId]/iscrizioni`, ADMIN e DIRIGENTE)
1. Elenco: società, referente, email, telefono, note, data, squadre con stato. Filtro per stato. Link dalla pagina dell'Edizione con il numero di richieste in attesa.
2. Per ogni squadra in attesa: scegliere il girone e «Conferma» crea la SquadraTorneo (nome, referente, contatto), collegata; oppure «Rifiuta» (con conferma in pagina).
3. La conferma rispetta le stesse regole di creaSquadraTorneoAction (posti, calendario non generato) ed è una transazione con blocco della riga della Categoria: due conferme insieme non creano due squadre né superano i posti.
4. Cancellare poi la SquadraTorneo non deve rompersi né cancellare la richiesta (FK SET NULL): la riga lo dice e si può confermare di nuovo.
5. «Elimina richiesta», solo ADMIN, con conferma in pagina: toglie i dati del referente; le squadre già create restano.
6. L'eliminazione dell'Edizione o di una Categoria con richieste dà un messaggio chiaro, come le altre guardie.

## Dati
Migrazione unica, additiva. Campi nuovi su `edizioni_torneo`; tabelle `iscrizioni_torneo` e `squadre_iscrizione_torneo`. RLS attiva senza policy e `REVOKE ALL ... FROM anon, authenticated`, come assegnazioni_tablet. Nessuna migrazione applicata da Claude in produzione. I DB esistenti restano validi.

## D. Difetto trovato il 2026-12-29: `public/sw.js`
Le navigazioni con redirect (pagina interna senza accesso -> `/accedi`) arrivano al service worker come `opaqueredirect`, con `ok` falso: viene servita la pagina offline o un errore. Le risposte di tipo redirect vanno restituite com'erano. Incrementare CACHE_NAME. Test.

## Trasversali
Guida in-app aggiornata; stile di `/torneo` e touch target 44px; `{ error: { code, message } }`; niente dati personali nei log; test Vitest sulle regole.

## Review Triage Log

### Pass 1 (2027-01-02, Opus): 0 high, 3 medium, 6 low

| # | Finding | Route |
|---|---|---|
| M1 | invii paralleli occupano le connessioni del pooler in attesa del blocco | patch: controlli prima della transazione, `lock_timeout`; rate limit Cloudflare consigliato all'utente |
| M2 | uno script riempie il tetto e consuma la quota email | patch: tetto agli avvisi, eliminazione multipla per l'Admin |
| M3 | transazioni interattive mai provate su Workers | timeout espliciti; prova sull'anteprima prima del rilascio |
| L1 | la conferma aspetta l'SMTP | patch con `after()` |
| L2 | `creaRichiesta` senza test | patch |
| L3 | corsa fra conferma e azioni manuali | patch: stesso blocco |
| L4 | log senza codice d'errore | patch |
| L5 | percorso senza dominio nell'avviso | patch: si toglie |
| L6 | informativa incompleta | patch: testo modificabile dall'Admin; il contenuto spetta alla società |

## Hitl Log
- 2027-01-02: decisioni prese da Claude in autonomia: conferma manuale, nessuna quota né pasti, niente email al referente, honeypot al posto di Turnstile, apertura solo ADMIN.

## Esito delle prove (2027-01-02)
- **Postgres di prova (Supabase), 8 prove su 8:** apertura e chiusura, una sola Edizione aperta, doppio invio contemporaneo, limite per email con 8 invii insieme, conferme contemporanee (niente doppioni, posti rispettati), rifiuto, eliminazione, rinuncia dopo 2 secondi se il blocco è occupato, tabelle negate ad anon.
- **Browser, sito locale sul DB di prova:** modulo a 1280 e 390 px, dati conservati dopo un errore, categorie piene non selezionabili, schermate ADMIN e DIRIGENTE con un accesso finto presente solo nella copia locale e poi tolto.
- **Anteprima Cloudflare:** modulo completo da computer e telefono; 4 invii identici insieme = una richiesta con lo stesso codice (M3 verificato per l'invio); service worker attivo e redirect ad `/accedi` corretto.
- **Non provato su Cloudflare:** apertura, conferma e rifiuto (serve un accesso Admin). Usano la stessa transazione dell'invio. Non provato: l'arrivo dell'email di avviso.
- Ritocchi dopo la prova: spazio mancante nella conferma, spazi vuoti nel modulo di apertura, allineamento di «Rifiuta».
