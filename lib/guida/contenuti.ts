import type { Ruolo } from "@prisma/client";

export type ContenutoGuida = {
  rotta: string;
  titolo: string;
  ruoliAmmessi: Ruolo[];
  corpo: string[];
};

// Story 17.1 (Epic 17, Guida in-app e help contestuale): contenuto scritto
// in codice (no Markdown/CMS, decisione di analisi - nessuna nuova
// dipendenza, coerente con NFR6). "rotta" usa lo stesso valore di "prefix"
// in PROTECTED_ROUTES (lib/auth/route-guard.ts) - chiave di collegamento
// tra una pagina reale e il suo contenuto guida, non una mappa duplicata.
// "ruoliAmmessi" mirror di PROTECTED_ROUTES per la stessa rotta - se la
// rotta cambia i Ruoli ammessi, va aggiornato anche qui (nessuna singola
// fonte di verita' automatica, verificato non esserci un modo semplice di
// derivarlo senza importare route-guard.ts e complicare l'accoppiamento).
//
// Pilota su due rotte reali per validare entrambi gli scoping:
// - "/app/sponsor": tutti i Ruoli (Story 16.2; Story 19.3 aggiunge SITE_MANAGER, settimo Ruolo).
// - "/app/palestre": solo ADMIN/DIRIGENTE (Story 2.1).
// Frase comune alle pagine le cui tabelle usano TabellaOrdinabile
// (app/TabellaOrdinabile.tsx) - una sola fonte, mai copie da allineare.
const FRASE_ORDINAMENTO_TABELLE =
  "Puoi ordinare le tabelle di questa pagina cliccando sull'intestazione di una colonna: il primo clic ordina in modo crescente, il clic successivo sulla stessa colonna inverte la direzione (una freccia indica la colonna e la direzione). Le celle vuote restano sempre in fondo; ricaricando la pagina torna l'ordine iniziale.";

export const CONTENUTI_GUIDA: ContenutoGuida[] = [
  {
    rotta: "/app/sponsor",
    titolo: "Sponsor",
    // Story 19.3 (Epic 19, Ruolo Site Manager): SITE_MANAGER aggiunto -
    // mirror di ruoliAmmessi per /app/sponsor in route-guard.ts.
    ruoliAmmessi: [
      "ALLENATORE",
      "ATLETA",
      "GENITORE",
      "SEGRETERIA",
      "DIRIGENTE",
      "ADMIN",
      "SITE_MANAGER",
      "DIRETTORE_TECNICO",
    ],
    corpo: [
      "In questa sezione trovi i Banner pubblicitari e le Convenzioni attive della società, con immagine e descrizione.",
      "Per le Convenzioni puoi generare un voucher con il tuo Nome e Cognome, che certifica che fai parte della società e hai diritto alla scontistica indicata - il voucher viene mostrato a schermo, non salvato.",
      "Se sei Admin, Dirigente o Site manager, in fondo alla pagina trovi anche il pannello di gestione per creare, modificare, attivare o disattivare gli Sponsor.",
      "I Banner pubblicitari attivi (non le Convenzioni) compaiono anche in una striscia fissa in fondo a ogni pagina del sito pubblico, sempre visibile, con rotazione automatica tra più Sponsor - attivare o disattivare un Banner qui aggiorna anche quella striscia.",
    ],
  },
  {
    rotta: "/app/palestre",
    titolo: "Palestre",
    ruoliAmmessi: ["ADMIN", "DIRIGENTE"],
    corpo: [
      "Qui gestisci l'elenco delle Palestre della società e i Campi al loro interno.",
      "Puoi creare una nuova Palestra (nome, indirizzo, posizione da un link Google Maps) e aggiungere Campi a una Palestra esistente.",
      "Palestre e Campi creati qui sono poi selezionabili quando si crea uno Slot (orario) in /app/orari.",
    ],
  },
  // Story 17.2: estensione a tutte le rotte rimanenti, gruppo per gruppo
  // seguendo lo stesso ordine di lib/auth/route-guard.ts (Atleti).
  {
    rotta: "/app/import-atlete",
    titolo: "Import atlete",
    ruoliAmmessi: ["ADMIN", "DIRIGENTE"],
    corpo: [
      "Da qui importi l'archivio delle Atlete a partire da un file Excel esportato dal portale federale.",
      "L'import crea le Atlete non ancora presenti, aggiorna quelle già esistenti e riporta automaticamente le Under 13 alla stagione corrente.",
      "Al termine vedi un riepilogo con quante righe sono state create, aggiornate o scartate (con il motivo dello scarto per ciascuna).",
      "Un'Atleta rimossa dalla società (da /app/conferma-iscrizioni) non viene mai aggiornata da un nuovo import, anche se il suo codice fiscale compare ancora nel file federale - il riepilogo la conta a parte in \"Atlete rimosse riconosciute\". Per tornare a importarla, ripristinala prima dalla sezione \"Atlete rimosse\" di /app/conferma-iscrizioni.",
    ],
  },
  {
    rotta: "/app/conferma-iscrizioni",
    titolo: "Conferma iscrizioni",
    ruoliAmmessi: ["ADMIN", "DIRIGENTE", "SEGRETERIA"],
    corpo: [
      "Qui vedi lo stato di iscrizione di ogni Atleta per la stagione corrente.",
      "Per trovare un'Atleta usa il campo \"Cerca\" sopra l'elenco: puoi scrivere il cognome, il nome o il codice fiscale (anche solo una parte). Se scrivi più parole, l'Atleta deve contenerle tutte.",
      "L'elenco parte ordinato per Nome. Per cambiare ordine clicca sulle intestazioni \"Nome\", \"Gruppo\" o \"Stato Iscrizione\": il primo clic su una nuova colonna ordina in modo crescente, il clic successivo sulla stessa colonna inverte la direzione (una freccia indica la colonna e la direzione). Ordinando per Gruppo le Atlete senza Gruppo restano sempre in fondo; ordinando per Stato in modo crescente le Atlete \"Non iscritta\" compaiono per prime. Dopo una conferma o un'esclusione l'elenco si aggiorna da solo e la riga si sposta al suo nuovo posto, mantenendo l'ordinamento scelto. L'ordinamento si combina con la ricerca; ricaricando la pagina l'elenco torna ordinato per Nome.",
      "Solo la Segreteria può confermare o escludere un'iscrizione - Admin e Dirigente vedono l'elenco in sola lettura.",
      "Un'Atleta senza iscrizione confermata non compare come iscritta nelle altre sezioni dell'app (es. Conferma tesseramenti).",
      "Accanto a ogni Atleta iscritta compare la data della conferma (\"Iscritta il ...\"): è il giorno in cui la Segreteria ha premuto \"Conferma\". Se un'iscrizione esclusa viene riconfermata, la data diventa quella della nuova conferma.",
      "Se sei Admin ricevi una mail ogni volta che la Segreteria conferma una nuova iscrizione, con nome dell'Atleta, Gruppo, data della conferma e un link a questa pagina - utile per sapere chi tesserare o aggiungere a un Gruppo.",
      "La colonna \"Gruppo\" mostra a quale Gruppo (o Gruppi) l'Atleta è già assegnata per la stagione corrente - mostra un trattino (–) finché non viene assegnata da /app/gruppi.",
      "\"Escludi\" e \"Rimuovi dalla società\" non sono la stessa cosa: \"Escludi\" toglie l'iscrizione solo per la stagione corrente, l'Atleta resta nell'anagrafica e puoi riconfermarla in seguito. \"Rimuovi dalla società\" (Segreteria, Admin o Dirigente) è definitiva - l'Atleta sparisce da tutti gli elenchi operativi e dal sito pubblico finché non la ripristini dalla sezione \"Atlete rimosse\" in fondo a questa pagina, mantenendo comunque tutto lo storico (presenze, certificati, tesseramenti).",
      "Con \"Esporta Excel\" scarichi un file Excel con tutte le Atlete della stagione (escluse quelle rimosse), in ordine di nome: codice fiscale, data di nascita, categoria, Gruppo, se è iscritta e la data dell'iscrizione, email e cellulare. La ricerca e l'ordinamento a schermo non cambiano il file. Il file contiene dati personali, anche di minori: conservalo con cura e non inoltrarlo a chi non ne ha bisogno.",
    ],
  },
  {
    rotta: "/app/conferma-certificati",
    titolo: "Conferma certificati",
    ruoliAmmessi: ["ADMIN", "DIRIGENTE", "SEGRETERIA"],
    corpo: [
      "Qui confermi i Certificati Medici caricati dalle famiglie o dalle Atlete, inserendo le date di validità.",
      "Per trovare un'Atleta usa il campo \"Cerca\" sopra le sezioni: puoi scrivere il cognome, il nome o il codice fiscale (anche solo una parte). La ricerca filtra sia \"Da confermare\" sia \"Confermati\"; se scrivi più parole, l'Atleta deve contenerle tutte.",
      "La sezione \"Da confermare\" mostra chi ha un Certificato in attesa (o nessun Certificato caricato); \"Confermati\" mostra chi è già a posto, con lo stato di scadenza in evidenza.",
      "Admin e Dirigente possono anche modificare un Certificato già confermato, se serve correggere una data.",
      "Quando alleghi o sostituisci una scansione, i file pesanti vengono ottimizzati automaticamente sul tuo dispositivo prima dell'invio: i PDF oltre 1MB vengono ricompressi (il testo del PDF ricompresso non resta selezionabile) e le foto pesanti o molto grandi vengono ridimensionate e salvate in JPG. I PDF firmati digitalmente vengono inviati così come sono, per non invalidare la firma. Se l'ottimizzazione non riesce viene inviato il file originale.",
      "Sotto il nome di ogni Atleta, sia in \"Da confermare\" sia in \"Confermati\", vedi dove è tesserata nella stagione corrente (es. \"Tesserata · FIPAV, CSI\") oppure \"Non tesserata\". È solo un'informazione: i tesseramenti li gestiscono Admin e Dirigente da Conferma tesseramenti.",
      "Se sei Admin ricevi una mail ogni volta che viene caricato un nuovo Certificato, con nome dell'Atleta, Gruppo, data/ora del caricamento e un link a questa pagina - il file non è allegato, per vederlo devi accedere all'app. Se il tuo indirizzo coincide con l'email della Segreteria ricevi una sola mail, quella della Segreteria.",
      "Con \"Esporta Excel\" scarichi un file Excel con tutte le Atlete della stagione (escluse quelle rimosse), in ordine di nome: codice fiscale, data di nascita, Gruppo, stato del Certificato (Da confermare, In regola, In scadenza, Scaduto, Senza certificato), date di validità e se il file è stato caricato. La ricerca a schermo non filtra il file. Il file contiene dati personali, anche di minori: conservalo con cura e non inoltrarlo a chi non ne ha bisogno.",
    ],
  },
  {
    rotta: "/app/conferma-tesseramenti",
    titolo: "Conferma tesseramenti",
    ruoliAmmessi: ["ADMIN", "DIRIGENTE"],
    corpo: [
      "Qui gestisci i Tesseramenti delle Atlete per la stagione corrente - solo Admin e Dirigente, la Segreteria non ha accesso a questa pagina.",
      "La tabella ha una colonna per ogni federazione (configurabili dalla pagina Federazioni): una casella spuntata significa che l'Atleta è tesserata con quella federazione. Un'Atleta può essere tesserata con più federazioni contemporaneamente.",
      "Spunta o togli le caselle di quante Atlete vuoi e premi \"Salva\" una sola volta: puoi confermare nuovi tesseramenti, aggiungere una federazione, toglierla o sostituirla con un'altra. Vengono salvate solo le righe che hai modificato.",
      "L'elenco parte ordinato per Nome. Per cambiare ordine clicca sulle intestazioni \"Nome\", \"Stato Iscrizione\" o su quella di una federazione: il primo clic ordina in modo crescente, il clic successivo sulla stessa colonna inverte la direzione (una freccia indica la colonna e la direzione). Ordinando per una federazione in modo crescente compaiono per prime le Atlete non ancora tesserate con quella federazione; ordinando per Stato in modo crescente compaiono per prime le Atlete \"Non iscritta\". L'ordine per federazione segue i tesseramenti salvati: spuntare una casella non sposta la riga, che si sposta dopo \"Salva\". Ricaricando la pagina l'elenco torna ordinato per Nome.",
      "Se togli tutte le federazioni a un'Atleta, prima di salvare ti viene chiesta una conferma con l'elenco delle Atlete che risulteranno \"Non tesserate\".",
      "Una federazione disattivata compare solo se qualche Atleta vi è ancora tesserata in questa stagione: puoi togliere la casella, ma non aggiungerla a nuove Atlete.",
      "Le modifiche riguardano solo la stagione corrente: i tesseramenti delle stagioni passate non vengono toccati.",
      "Il Tesseramento è indipendente dall'Iscrizione: puoi tesserare anche un'Atleta non ancora iscritta.",
      "Con \"Esporta Excel\" scarichi un file Excel con tutte le Atlete della stagione (escluse quelle rimosse), in ordine di nome: codice fiscale, data di nascita, Gruppo, se è iscritta, se è tesserata e una colonna per ogni federazione della tabella, con \"Sì\" dove l'Atleta è tesserata. Il file riporta i tesseramenti salvati: le caselle spuntate e non ancora salvate non ci sono, e l'ordinamento a schermo non cambia il file. Il file contiene dati personali, anche di minori: conservalo con cura e non inoltrarlo a chi non ne ha bisogno.",
    ],
  },
  {
    rotta: "/app/federazioni",
    titolo: "Federazioni",
    ruoliAmmessi: ["ADMIN", "DIRIGENTE"],
    corpo: [
      "Qui gestisci l'elenco delle federazioni (es. FIPAV, CSI, UISP) con cui le Atlete possono essere tesserate - solo Admin e Dirigente.",
      "Per aggiungere una federazione indica il nome (obbligatorio, non può ripetere quello di un'altra federazione, anche con maiuscole diverse) e, se vuoi, una sigla breve.",
      "Con le frecce ↑ e ↓ cambi l'ordine in cui le federazioni vengono mostrate.",
      "\"Disattiva\" toglie una federazione da quelle selezionabili senza cancellare nulla: puoi riattivarla in qualsiasi momento.",
      "\"Elimina\" cancella definitivamente una federazione e chiede conferma prima di procedere. Una federazione già usata in un tesseramento non può essere eliminata: in quel caso disattivala.",
    ],
  },
  {
    rotta: "/app/export-dati",
    titolo: "Export dati",
    ruoliAmmessi: ["ADMIN"],
    corpo: [
      "Qui scarichi in Excel i dati delle Atlete della stagione corrente - solo l'Admin vede questa pagina.",
      "\"Export completo\" crea un unico file con una riga per ogni Atleta (escluse quelle rimosse), in ordine di nome: anagrafica (codice fiscale, sesso, data e luogo di nascita, indirizzo, email, cellulare, categoria, matricola), Gruppo, stato e scadenza del Certificato medico, iscrizione con la data, tesseramento con le sigle delle federazioni.",
      "Stato del Certificato, iscrizione e tesseramento sono calcolati esattamente come negli export delle pagine Conferma certificati, Conferma iscrizioni e Conferma tesseramenti, che trovi anche qui sotto \"Export per sezione\".",
      "I file contengono dati personali, anche di minori: conservali con cura e non inoltrarli a chi non ne ha bisogno.",
    ],
  },
  // Orari/Palestre.
  {
    rotta: "/app/orari",
    titolo: "Orari (vista per Palestra/Gruppo)",
    ruoliAmmessi: ["SEGRETERIA"],
    corpo: [
      "Qui vedi gli Slot (giorno, orario, campo) della stagione corrente divisi in una sezione per ciascun Gruppo, filtrabili per Palestra o per un singolo Gruppo.",
      "Un Gruppo senza Slot nel filtro attuale compare comunque, con un messaggio esplicito - così vedi subito quali Gruppi non hanno ancora orari assegnati.",
      "Questa vista è pensata per la Segreteria: sola lettura, nessuna creazione o modifica di Slot da qui.",
      FRASE_ORDINAMENTO_TABELLE,
    ],
  },
  {
    rotta: "/app/slot",
    titolo: "Orari (gestione Slot)",
    ruoliAmmessi: ["ADMIN", "DIRIGENTE"],
    corpo: [
      "Qui crei e modifichi gli Slot settimanali: giorno, orario, Campo e Gruppo a cui è assegnato.",
      "Uno Slot creato qui resta fisso per l'intera stagione (Anno Agonistico) - per cambiarlo in corso di stagione, modificalo direttamente dalla riga corrispondente.",
      "Gli Slot creati qui sono quelli che compaiono poi in \"Il mio orario\" per Allenatori e Atlete, e nella vista Segreteria (/app/orari).",
      FRASE_ORDINAMENTO_TABELLE,
    ],
  },
  // Gruppi/Allenatori.
  {
    rotta: "/app/gruppi",
    titolo: "Gruppi",
    // Story 2.10: SEGRETERIA aggiunta - vede questa stessa pagina in sola
    // lettura, mirror di ruoliAmmessi per /app/gruppi in route-guard.ts.
    ruoliAmmessi: ["ADMIN", "DIRIGENTE", "SEGRETERIA"],
    corpo: [
      "Qui crei i Gruppi della stagione e assegni le Atlete a ciascuno di essi.",
      "Puoi correggere nome e categoria di un Gruppo già creato con \"Modifica\", accanto alla categoria di ogni riga - non serve cancellare e ricreare il Gruppo per sistemare un errore di inserimento.",
      "Puoi scegliere l'ordine di visualizzazione dei Gruppi con le frecce ↑ e ↓ accanto al nome di ogni riga (Admin e Dirigente). È lo stesso ordine usato in \"Ordine squadre\", quindi vale anche per la pagina pubblica delle squadre e per le classifiche. Se invece ordini l'elenco cliccando su Nome o Categoria, il browser ricorda la tua scelta alla visita successiva (solo per te, su quel dispositivo).",
      "Ogni riga mostra anche gli Allenatori assegnati e lo stato di Iscrizione/Tesseramento/Certificato Medico delle Atlete del Gruppo (per il Tesseramento anche le sigle delle federazioni, es. \"Tesserata · FIPAV, CSI\"), con un badge se un Certificato è in scadenza.",
      "Per ogni Atleta puoi impostare un Numero di maglia (facoltativo, specifico di questa stagione) - due Atlete dello stesso Gruppo possono avere lo stesso Numero, nessun controllo lo impedisce.",
      // Story 9.45: nuova capacita' - pulsante "Modifica" accanto al nome di
      // ogni Atleta, mirror dello stile della riga sopra sul Gruppo. Solo
      // Admin e Segreteria (mai Dirigente/Allenatore): correggere Nome/Data
      // di nascita/Codice Fiscale/Email/Cellulare e' materia amministrativa,
      // non di conduzione tecnica del Gruppo.
      "Puoi correggere Nome, Data di nascita, Codice Fiscale, Email, Cellulare e Cittadinanza di un'Atleta già censita con \"Modifica\", accanto al suo nome - i dati esclusivi dell'import federale (luogo di nascita, indirizzo, categoria, matricola...) non sono modificabili da qui. Disponibile solo per Admin e Segreteria.",
      // Story 27.1: Genitori/Tutori richiesti dal modulo di iscrizione.
      "Per un'Atleta minorenne trovi anche \"Genitori\", accanto a \"Modifica\": indichi fino a 2 Genitori/Tutori (Cognome e Nome e Codice Fiscale obbligatori, poi luogo e data di nascita, residenza, email e telefono), scegli al massimo uno dei due come intestatario della ricevuta e, se il Genitore ha già un account collegato all'Atleta, puoi associarlo. Lascia vuoto Cognome e Nome per togliere un Genitore/Tutore. Per un'Atleta maggiorenne il pulsante compare solo se ha ancora Genitori/Tutori salvati (ad esempio perché ha compiuto 18 anni dopo l'inserimento): in quel caso puoi vederli e rimuoverli, ma non modificarli. Disponibile solo per Admin e Segreteria.",
      "I Gruppi creati qui sono poi selezionabili quando si crea uno Slot (orario) in /app/slot.",
      // Story 9.45 (review fix): questa riga era diventata falsa per
      // Segreteria - da questa storia può correggere i dati anagrafici di
      // un'Atleta (unica eccezione alla sola lettura), pur restando in sola
      // lettura su tutto il resto della pagina (creazione/modifica Gruppi,
      // assegnazione Allenatori/Atlete).
      "Se sei Segreteria vedi questa stessa pagina in sola lettura: nome Gruppo, categoria ed elenco Atlete di ciascun Gruppo, senza alcuna azione di creazione o modifica sui Gruppi - per quello serve il Ruolo Admin o Dirigente. Un'unica eccezione: puoi comunque correggere i dati anagrafici di un'Atleta con \"Modifica\" e, per un'Atleta minorenne, i suoi Genitori/Tutori con \"Genitori\", accanto al suo nome.",
      FRASE_ORDINAMENTO_TABELLE,
    ],
  },
  {
    // Ruolo Direttore Tecnico: mirror di ruoliAmmessi per
    // /app/composizione-gruppi in route-guard.ts.
    rotta: "/app/composizione-gruppi",
    titolo: "Composizione gruppi",
    ruoliAmmessi: ["ADMIN", "DIRETTORE_TECNICO"],
    corpo: [
      "Qui vedi tutti i Gruppi della stagione corrente, ciascuno con l'elenco delle sue Atlete in ordine alfabetico.",
      "Accanto a ogni Atleta trovi se è iscritta alla stagione (\"Iscritta\" o \"Non iscritta\") e se è tesserata, con la sigla di ogni Federazione con cui è tesserata, oppure \"Non tesserata\". In testa a ogni Gruppo c'è il riepilogo: quante Atlete, quante iscritte, quante tesserate.",
      "La pagina è in sola lettura: l'assegnazione delle Atlete ai Gruppi e la conferma di iscrizioni e tesseramenti restano compiti di Admin e Dirigenza, dalle rispettive pagine.",
    ],
  },
  {
    // Story 19.4 (review fix, inline - sub-agent di review non disponibili
    // per limite di spesa mensile): mancava, unica pagina toccata dall'Epic
    // 19 senza voce guida - contenutoPerRotta torna null in modo sicuro
    // (nessun placeholder rotto), ma resta un gap di completezza contro la
    // convenzione del progetto.
    rotta: "/app/foto-squadre",
    titolo: "Foto squadre",
    ruoliAmmessi: ["SITE_MANAGER"],
    corpo: [
      "Qui carichi o sostituisci la foto di squadra di ogni Gruppo della stagione corrente, mostrata sul sito pubblico.",
      "Questa vista mostra solo il controllo foto - per creare Gruppi o assegnare Allenatori/Atlete serve il Ruolo Admin o Dirigente su /app/gruppi.",
      FRASE_ORDINAMENTO_TABELLE,
    ],
  },
  {
    // Story 19.7 (Epic 19, Ruolo Site Manager): a differenza delle altre
    // rotte di "Gestione sito" sopra, qui DIRIGENTE non e' ammesso - mirror
    // di ruoliAmmessi per /app/menu-pubblico in route-guard.ts.
    rotta: "/app/menu-pubblico",
    titolo: "Menu pubblico",
    ruoliAmmessi: ["ADMIN", "SITE_MANAGER"],
    corpo: [
      "Qui gestisci le voci del menu di navigazione del sito pubblico: etichetta, URL (una pagina del sito come \"/squadre\", oppure un link esterno completo di http:// o https://), ordine e visibilità.",
      "Puoi aggiungere una nuova voce, modificarne una esistente, spostarla su o giù nell'ordine, oppure nasconderla senza cancellarla.",
      "Le modifiche sono visibili sul menu del sito pubblico non appena le salvi - deve restare sempre almeno una voce visibile, un tentativo di nascondere l'ultima rimasta viene rifiutato.",
    ],
  },
  {
    // Story 19.15 (Epic 19, Ruolo Site Manager): riordino dei Gruppi (squadre
    // interne) per la pagina pubblica /squadre - stesso perimetro Ruoli di
    // /app/menu-pubblico sopra, DIRIGENTE non ammesso - mirror di
    // ruoliAmmessi per /app/ordine-squadre in route-guard.ts.
    rotta: "/app/ordine-squadre",
    titolo: "Ordine squadre",
    ruoliAmmessi: ["ADMIN", "SITE_MANAGER"],
    corpo: [
      // Story 19.17: la prima frase ora vale per /squadre e /classifiche.
      "Qui scegli l'ordine con cui le squadre della stagione corrente compaiono sulla pagina pubblica \"/squadre\" e, con lo stesso ordine, le loro classifiche sulla pagina pubblica \"/classifiche\".",
      "Ogni squadra ha due bottoni Su/Giù: spostala per cambiarne la posizione, il salvataggio è immediato.",
      "Il bottone Nascondi/Mostra controlla se la squadra compare su \"/squadre\": una squadra nascosta sparisce dal sito pubblico ma resta gestibile normalmente da /app/gruppi, e riprende la propria posizione se la rendi di nuovo visibile.",
      // Story 19.17: visibilita' delle classifiche su /classifiche.
      "Su \"/classifiche\", se una squadra ha più campionati, le sue classifiche compaiono in ordine alfabetico di campionato.",
      "Sotto ogni squadra trovi i suoi campionati con link FIPAV, ciascuno con un proprio bottone Nascondi/Mostra classifica: ad esempio a campionato terminato puoi nasconderne la classifica da \"/classifiche\", che riapparirà nella stessa posizione se la rendi di nuovo visibile. Nascondere la squadra non nasconde le sue classifiche (e viceversa); i risultati in home restano sempre visibili.",
      "Se a un campionato viene tolto il link FIPAV (da /app/campionati), il suo interruttore sparisce da questa pagina, ma lo stato Nascosta/Visibile resta salvato e torna a valere se il link viene rimesso.",
      "Questa vista non permette di creare squadre né di assegnare Allenatori/Atlete - per quello serve il Ruolo Admin o Dirigente su /app/gruppi.",
    ],
  },
  {
    // Story 19.10 (Epic 19, Ruolo Site Manager): editor di creazione/modifica
    // delle Pagine introdotte dalla Story 19.9 - mirror di ruoliAmmessi per
    // /app/pagine-pubbliche in route-guard.ts. Story 19.14: editor a blocchi
    // riordinabili (drag-and-drop + scorciatoia da tastiera) e 3 nuovi tipi
    // di blocco (Video, Pulsante, Colonne) - aggiornato qui in parallelo
    // all'implementazione, per convenzione del progetto (ogni story che
    // tocca una funzionalità già documentata aggiorna anche la guida).
    rotta: "/app/pagine-pubbliche",
    titolo: "Pagine pubbliche",
    ruoliAmmessi: ["ADMIN", "SITE_MANAGER"],
    corpo: [
      "Qui crei e modifichi le Pagine di contenuto del sito pubblico: titolo, URL (deve iniziare con \"/\" e non può coincidere con una rotta riservata del sito) e testo formattato con l'editor.",
      "L'editor permette titoli, grassetto/corsivo, elenchi e link, oltre a caricare immagini direttamente nel testo (PNG o JPG, max 2MB) - niente tabelle o codice HTML incollato.",
      "Puoi comporre la pagina come una sequenza di blocchi: oltre a testo e immagine, puoi aggiungere un blocco Video (incollando il link di un video YouTube o Vimeo, non un codice di incorporamento), un blocco Pulsante (testo + link, per un invito all'azione) e un blocco Colonne (due colonne affiancate, ciascuna con solo testo o immagine). Usa il pulsante \"+\" in fondo all'ultimo blocco per aggiungerne uno nuovo.",
      "Puoi riordinare i blocchi trascinandoli dalla maniglia a sinistra, oppure selezionando un blocco e usando Alt+Maiusc+Freccia su/giù, se non usi il mouse o il touch. Il riordino vale solo tra i blocchi principali della pagina: il testo o l'immagine dentro una singola colonna del blocco Colonne non si può riordinare rispetto all'altro contenuto della stessa colonna.",
      "Puoi allineare (sinistra/centro/destra/giustifica) i paragrafi e i titoli, e allineare o ridimensionare le immagini trascinando una delle maniglie che compaiono quando le selezioni. Titolo e testo della Pagina pubblica appaiono sempre centrati nella pagina; su schermi stretti le due colonne del blocco Colonne si dispongono una sotto l'altra.",
      "Una Pagina salvata è subito visibile pubblicamente all'URL scelto: non esiste uno stato \"bozza\". Eliminarla fa tornare l'URL a mostrare una pagina non trovata, ma non rimuove dal sito le immagini già caricate al suo interno.",
      "Per collegare una Pagina al menu del sito, aggiungi una voce corrispondente in /app/menu-pubblico.",
    ],
  },
  {
    // Story 19.12 (Epic 19, Ruolo Site Manager): descrizione e ruoli
    // aggiuntivi dello Staff - a differenza delle altre 4 rotte di "Gestione
    // sito" sopra, qui DIRIGENTE e' ammesso fin da subito insieme ad ADMIN e
    // SITE_MANAGER (decisione esplicita 2026-08-20, nessun permesso
    // preesistente da NON toccare) - mirror di ruoliAmmessi per
    // /app/staff-descrizioni in route-guard.ts.
    rotta: "/app/staff-descrizioni",
    titolo: "Staff",
    ruoliAmmessi: ["SITE_MANAGER", "ADMIN", "DIRIGENTE"],
    corpo: [
      "Qui imposti la descrizione personale e i ruoli aggiuntivi (es. \"Team Manager\", \"Preparatore Atletico\") di ogni Allenatore assegnato a un Gruppo nella stagione corrente, mostrati sulla pagina pubblica \"/staff\".",
      "I ruoli aggiuntivi sono etichette libere (max 40 caratteri ciascuna): aggiungine quante ne servono con \"Aggiungi\", oppure rimuovine una alla volta prima di salvare. Un solo salvataggio aggiorna insieme descrizione e intero elenco di ruoli.",
      "Questa vista mostra solo questi due campi - per creare Allenatori o assegnarli a un Gruppo serve il Ruolo Admin o Dirigente su /app/gruppi.",
      FRASE_ORDINAMENTO_TABELLE,
    ],
  },
  {
    rotta: "/app/i-miei-gruppi",
    titolo: "I miei Gruppi",
    ruoliAmmessi: ["ALLENATORE"],
    corpo: [
      "Qui vedi solo i Gruppi che ti sono stati assegnati come Allenatore, con il Roster di Atlete di ciascuno.",
      "Puoi aggiungere o rimuovere un'Atleta dal Gruppo direttamente da qui: l'assegnazione è sempre additiva, non toglie l'Atleta da altri Gruppi.",
      "Puoi impostare un Numero di maglia (facoltativo, specifico di questa stagione) per ogni Atleta del tuo Gruppo.",
      "Se non gestisci ancora nessun Gruppo, contatta la segreteria per farti assegnare.",
      FRASE_ORDINAMENTO_TABELLE,
    ],
  },
  {
    rotta: "/app/mio-orario",
    titolo: "Il mio orario",
    ruoliAmmessi: ["ALLENATORE", "ATLETA"],
    corpo: [
      "Qui vedi il tuo orario personale: solo gli Slot dei Gruppi a cui sei collegato come Allenatore o come Atleta, raggruppati per giorno della settimana.",
      "Ogni riga mostra Palestra, Campo e orario, con un link diretto per aprire la posizione su Google Maps.",
      "Se il tuo account non è ancora collegato a nessun profilo, contatta la segreteria.",
    ],
  },
  {
    rotta: "/app/presenze",
    titolo: "Registrazione presenze",
    ruoliAmmessi: ["ALLENATORE"],
    corpo: [
      "Da qui registri le presenze delle Atlete a uno Slot in una data specifica - seleziona Slot e data, poi il Roster del Gruppo.",
      "Un'Atleta con Certificato Medico scaduto è segnalata in evidenza: puoi comunque registrarne la presenza, ma la scadenza resta visibile.",
      "Le presenze registrate qui alimentano lo Storico presenze, sia per te che per le famiglie/Atlete.",
    ],
  },
  {
    rotta: "/app/storico-presenze",
    titolo: "Storico presenze",
    // Story 3.4: SEGRETERIA aggiunta - sola consultazione, nessuna scrittura.
    ruoliAmmessi: ["ALLENATORE", "ATLETA", "SEGRETERIA"],
    corpo: [
      "Come Atleta vedi qui il tuo storico personale di presenze, con statistiche di trend.",
      "Come Allenatore vedi invece una griglia mensile per Gruppo, un'Atleta per riga e una colonna per ogni giorno del mese selezionato.",
      "Come Segreteria vedi la stessa griglia mensile, ma per qualsiasi Gruppo della stagione corrente, non solo per i tuoi.",
      "Le presenze mostrate riflettono lo Slot attuale (giorno/ora/Gruppo) al momento della visualizzazione, non uno snapshot storico immutabile.",
      FRASE_ORDINAMENTO_TABELLE,
    ],
  },
  // Certificati/Notifiche/Configurazione.
  {
    rotta: "/app/certificato-medico",
    titolo: "Certificato medico",
    ruoliAmmessi: ["GENITORE", "ATLETA"],
    corpo: [
      "Da qui carichi il Certificato Medico agonistico dell'Atleta collegata al tuo account (figlia, se sei Genitore, o te stessa).",
      "Se sei Genitore con più figlie, seleziona prima l'Atleta con il menu in alto.",
      "Lo stato mostrato (in regola, in scadenza, scaduto, in attesa di conferma) si aggiorna solo dopo che la Segreteria ha confermato il Certificato caricato.",
      "Se l'Atleta non è più tesserata con la società (rimossa dalla Segreteria), questa pagina mostra un messaggio esplicito al posto del modulo di caricamento - nessuna email viene inviata in questo caso.",
      "I file pesanti vengono ottimizzati automaticamente sul tuo dispositivo prima dell'invio: i PDF scansionati oltre 1MB vengono ricompressi (il testo non resta selezionabile, ma il Certificato resta leggibile) e le foto pesanti o molto grandi vengono ridimensionate e salvate in JPG. I PDF firmati digitalmente vengono inviati così come sono, per non invalidare la firma. Se l'ottimizzazione non riesce, viene inviato il file originale.",
    ],
  },
  {
    rotta: "/app/notifiche",
    titolo: "Notifiche",
    ruoliAmmessi: ["ALLENATORE", "DIRIGENTE"],
    corpo: [
      "Qui trovi l'elenco delle notifiche: nuove Atlete inserite e nuovi Certificati Medici caricati dalle famiglie.",
      "L'elenco è di sola lettura, in ordine cronologico - non c'è un'azione da compiere da questa pagina.",
    ],
  },
  {
    rotta: "/app/impostazioni",
    titolo: "Impostazioni",
    // Fix code review (Story 18.13): rotta allargata a ADMIN+DIRIGENTE in
    // route-guard.ts - mirror qui obbligatorio, il test di coerenza
    // CONTENUTI_GUIDA/PROTECTED_ROUTES lo verifica.
    // Story 19.1: SITE_MANAGER aggiunto allo stesso modo - mirror di
    // route-guard.ts, stesso motivo.
    ruoliAmmessi: ["ADMIN", "DIRIGENTE", "SITE_MANAGER"],
    corpo: [
      "Questa è la pagina hub della configurazione: da qui raggiungi Configurazione SMTP e Configurazione logo.",
      "Qui imposti anche l'indirizzo email della Segreteria: senza questo indirizzo, le notifiche di nuovo Certificato Medico caricato non vengono inviate.",
      "Qui imposti anche l'URL della Pagina Facebook della società (mostra gli ultimi post sulla home pubblica, editabile anche da Site Manager) e i contatti pubblici - indirizzo, telefono ed email mostrati sulla pagina pubblica \"Contatti\": ogni campo è indipendente, un campo lasciato vuoto smette semplicemente di comparire sulla pagina pubblica. Dopo aver salvato un nuovo URL, un avviso ricorda che il Token Facebook potrebbe non corrispondere più alla nuova Pagina.",
      "Qui imposti anche l'URL della Pagina Instagram della società (editabile anche da Site Manager): a differenza di Facebook, qui c'è solo un'icona cliccabile che apre la Pagina, senza alcun carosello di post - compare nel footer di ogni pagina pubblica e nella pagina \"Contatti\", affiancata a quella di Facebook se entrambe sono configurate.",
      "Qui imposti anche il Token Facebook: serve al carosello \"Ultimi post\" della home pubblica per leggere i post reali della Pagina. Lascialo vuoto per non modificare il token già salvato. Un avviso ti segnala se manca o se l'ultima lettura dei post è fallita (es. token scaduto, da rigenerare periodicamente). A differenza dell'URL della Pagina sopra, il Token resta riservato ad Admin e Dirigente - se sei Site Manager e l'avviso ti segnala un possibile disallineamento, contatta uno di loro.",
      "Qui carichi anche la foto di sfondo dell'hero della home pubblica (PNG o JPG, max 2MB, editabile anche da Site Manager): viene mostrata solo quando non ci sono post Facebook da mostrare - se sono presenti, il carosello dei post ha sempre la priorità. Senza nessuna delle due, resta visibile il placeholder grafico.",
      "Qui carichi anche il logo della Polisportiva (PNG o JPG, max 2MB) e l'URL del suo sito: il logo compare sia nell'header sia nel footer di ogni pagina pubblica. Se anche l'URL è impostato, il logo è cliccabile e apre il sito in una nuova scheda; senza URL il logo compare comunque, ma non è cliccabile.",
      "La sezione \"Sincronizzazione automatica FIPAV\" spiega quando avviene l'aggiornamento automatico: ogni notte alle 2:00, un Campionato alla volta con un minuto di pausa tra l'uno e l'altro (non è più configurabile). Il bottone \"Sincronizza da FIPAV\" della pagina Campionati resta sempre disponibile e immediato e sincronizza subito il Campionato scelto.",
    ],
  },
  {
    rotta: "/app/smtp",
    titolo: "Configurazione SMTP",
    ruoliAmmessi: ["ADMIN"],
    corpo: [
      "Qui configuri il server SMTP usato dall'app per inviare email (es. le notifiche alla Segreteria).",
      "Dopo aver salvato una configurazione, puoi inviare un'email di prova per verificare che i parametri siano corretti prima di affidarti all'invio automatico.",
    ],
  },
  {
    rotta: "/app/logo",
    titolo: "Configurazione logo",
    ruoliAmmessi: ["ADMIN", "SITE_MANAGER"],
    corpo: [
      "Qui carichi il logo della società, mostrato nell'intestazione dell'app, e imposti il nome del settore sportivo (es. \"Volley\", \"Basket\") mostrato accanto ad esso.",
      "Un nuovo logo caricato sostituisce quello attuale per tutti gli utenti - non è possibile avere più logo attivi contemporaneamente.",
      "Il logo caricato qui diventa anche l'icona (favicon) mostrata nella scheda del browser, e il nome del settore diventa il titolo della scheda: se non carichi un logo, la scheda mostra un'icona generica al suo posto.",
      "Il nome del settore diventa anche il nome dell'app mostrato sotto l'icona quando qualcuno installa l'app sulla schermata Home del telefono (PWA) - se supera 12 caratteri viene abbreviato in quel punto.",
    ],
  },
  // Amministrazione/Profilo.
  {
    rotta: "/app/vista-dirigente",
    titolo: "Vista d'insieme (Dirigente)",
    ruoliAmmessi: ["DIRIGENTE"],
    corpo: [
      "Qui hai una panoramica di tutti i Gruppi della stagione: orari, numero di Atlete e stato dei Certificati Medici (in regola, in scadenza, scaduto, senza Certificato).",
      "Se il tuo accesso ai Certificati è stato limitato ad alcuni Gruppi (permessi configurati da un Admin), i Gruppi esclusi mostrano solo gli orari, senza dati sui Certificati.",
    ],
  },
  {
    rotta: "/app/vista-allenatore",
    titolo: "Vista d'insieme (Allenatore)",
    ruoliAmmessi: ["ALLENATORE"],
    corpo: [
      "Come la Vista d'insieme del Dirigente, ma scoped ai soli Gruppi che alleni: orari, numero di Atlete e stato dei Certificati Medici.",
      "Se non gestisci ancora nessun Gruppo, contatta la segreteria per farti assegnare.",
    ],
  },
  {
    rotta: "/app/dati-fisici",
    titolo: "Dati fisici",
    ruoliAmmessi: ["ALLENATORE", "ATLETA"],
    corpo: [
      "Qui registri e consulti le misurazioni fisiche (peso, altezza, test atletici) di un'Atleta, con un grafico dell'andamento nel tempo.",
      "Come Atleta vedi solo le tue misurazioni; come Allenatore selezioni prima l'Atleta tra quelle dei tuoi Gruppi.",
      "Per i parametri con più tentativi nello stesso giorno (es. test di elevazione), il grafico mostra solo il valore migliore per data.",
      "Se non sei più tesserata con la società (rimossa dalla Segreteria), questa pagina mostra un messaggio esplicito al posto delle tue misurazioni.",
      FRASE_ORDINAMENTO_TABELLE,
    ],
  },
  {
    rotta: "/app/wizard-nuova-stagione",
    titolo: "Wizard nuova stagione",
    ruoliAmmessi: ["ADMIN", "DIRIGENTE"],
    corpo: [
      "Questo wizard copia i Gruppi (con i relativi Allenatori assegnati) dalla stagione precedente a quella corrente, per non doverli ricreare da zero a ogni cambio stagione.",
      "Funziona solo per il primo utilizzo di una nuova stagione: se la stagione corrente ha già dei Gruppi, il wizard si ferma - usa la pagina Gruppi per correggere o aggiungere.",
      "Slot, Iscrizioni, Tesseramenti e Certificati non vengono copiati: solo i Gruppi e l'assegnazione degli Allenatori.",
    ],
  },
  {
    rotta: "/app/il-mio-profilo",
    titolo: "Il mio profilo",
    ruoliAmmessi: ["ALLENATORE", "ATLETA"],
    corpo: [
      "Qui carichi la tua foto profilo, visibile nelle sezioni dell'app che mostrano il tuo Gruppo o la tua identità (es. le card dei Gruppi).",
      "Se hai sia un profilo Allenatore che uno Atleta collegati allo stesso account, gestisci qui entrambe le foto separatamente.",
    ],
  },
  // Partite/Campionati/Amministrazione.
  {
    rotta: "/app/campionati",
    titolo: "Campionati",
    ruoliAmmessi: ["ADMIN", "DIRIGENTE", "ALLENATORE"],
    corpo: [
      "Qui colleghi ogni Gruppo ai Campionati a cui partecipa, con un link al calendario FIPAV per l'import automatico delle partite.",
      "Un Allenatore vede e gestisce solo i Campionati dei propri Gruppi; Admin e Dirigente vedono tutti i Gruppi della stagione.",
      "Le partite importate da qui compaiono poi nella pagina Partite.",
      "Con \"Importa gare (Excel)\" carichi il calendario da file: va bene sia l'export gare FIPAV sia il calendario Excel del CSI, il formato viene riconosciuto da solo. Ricaricare lo stesso file aggiorna le partite già importate invece di duplicarle. Dal file CSI vengono presi numero gara, giornata (es. \"2ª Andata\"), squadre, data, ora e palestra con indirizzo; il CSI non riporta i risultati, che si inseriscono a mano dalla pagina Partite. Ricaricare il file non cancella i risultati già inseriti.",
      "Se il Campionato ha un link al portale FIPAV, il bottone \"Sincronizza da FIPAV\" scarica calendario e risultati direttamente da lì: crea le partite nuove e aggiorna quelle esistenti. Se una partita è stata corretta a mano nella pagina Partite (data/ora/impianto), la sincronizzazione non sovrascrive più quei campi per quella partita, ma aggiorna comunque risultato e parziali.",
      "Da \"Modifica\" puoi anche assegnare un colore personalizzato al Campionato: serve solo a distinguerlo visivamente sul sito pubblico, dove diventa lo sfondo della riga di ogni sua partita (calendario, partite della settimana e risultati della settimana scorsa in home; la data resta sempre nel blocco rosso a sinistra) e della fascia del titolo della sua classifica (pagina \"Classifiche\"), è del tutto facoltativo. Nella vista \"Mese\" del calendario pubblico lo stesso colore identifica anche il Campionato nella legenda, dove il visitatore può scegliere con le caselle quali Campionati vedere; toccando o cliccando una partita nella vista \"Mese\" si apre una finestra con tutti i suoi dettagli (palestra, indirizzo con link Naviga, giornata, stato, risultato e parziali quando disponibili), che si chiude con ×, con il tasto Esc o toccando fuori dalla finestra.",
      "Se il Campionato ha un link al portale FIPAV, la home pubblica del sito mostra anche i risultati della settimana scorsa di quel Campionato, e la pagina pubblica \"Classifiche\" (raggiungibile dal menu) ne mostra la classifica aggiornata in una tabella con tutte le colonne (posizione in un quadratino rosso, punti in risalto). La riga della nostra squadra è evidenziata: il sito la riconosce da solo guardando le partite del Campionato, senza nulla da impostare. Nelle prime giornate, quando le partite sono ancora poche, oppure se sul portale il nome della squadra è scritto in modo diverso tra partite e classifica, può capitare che non venga evidenziata: la classifica resta comunque completa. Entrambe sono lette in tempo reale dal portale a ogni visita, nessuna azione da fare qui, è automatico e indipendente dal bottone \"Sincronizza da FIPAV\" sopra (quello aggiorna solo i dati interni della pagina Partite). Il calendario pubblico (vista Elenco) e le \"Partite della settimana\" in home mostrano invece il risultato delle partite già giocate prendendolo dai dati interni della pagina Partite: compare non appena la sincronizzazione FIPAV (manuale o automatica) lo ha scaricato, al posto dell'orario che resta scritto in piccolo sotto.",
      "Oltre al bottone manuale, ogni Campionato con un link al portale FIPAV viene sincronizzato anche automaticamente in background, con la stessa logica (crea le partite nuove, aggiorna quelle esistenti, non sovrascrive una partita corretta a mano). Avviene ogni notte alle 2:00, un Campionato alla volta con un minuto di pausa tra l'uno e l'altro: un risultato pubblicato in serata sul portale compare quindi la mattina dopo. Per vederlo subito usa il bottone \"Sincronizza da FIPAV\", sempre disponibile.",
      FRASE_ORDINAMENTO_TABELLE,
    ],
  },
  {
    rotta: "/app/partite",
    titolo: "Partite",
    ruoliAmmessi: ["ADMIN", "DIRIGENTE", "ALLENATORE", "ATLETA", "GENITORE"],
    corpo: [
      "Qui vedi il calendario delle partite, raggruppate per settimana, con giorno, ora, luogo e link per navigare all'impianto.",
      "Admin, Dirigente e Allenatore possono modificare i dati di una partita; Atleta e Genitore vedono l'elenco in sola lettura, scoped alle proprie Atlete/Gruppi.",
      "Un Genitore con più figlie deve selezionare l'Atleta per vedere le sue partite, come nelle altre pagine con più profili collegati.",
      "Il risultato di una partita, quando c'è, compare accanto alle squadre. Per i Campionati senza link al portale FIPAV (per esempio quelli CSI, il cui portale non può essere letto in automatico) Admin, Dirigente e Allenatore lo inseriscono a mano da \"Modifica\": risultato a set (es. 3-1) e, se vuoi, i parziali (es. 25-19 23-25 25-20 25-18). Svuotando il campo il risultato viene tolto. Una volta salvato compare anche nel calendario pubblico del sito. Per i Campionati con link FIPAV i campi non ci sono, perché il risultato arriva dalla sincronizzazione.",
      "Se vedi le partite di più Gruppi mescolate tra le settimane (Admin, Dirigente, o Allenatore di più Gruppi), in fondo alla pagina trovi una sezione \"Partite per Gruppo\": un bottone per ciascun Gruppo rivela tutte le sue partite della stagione raccolte in un'unica tabella, senza dover scorrere ogni settimana.",
      FRASE_ORDINAMENTO_TABELLE,
    ],
  },
  {
    rotta: "/app/admin",
    titolo: "Amministrazione",
    ruoliAmmessi: ["ADMIN"],
    corpo: [
      "Qui gestisci gli account utente della società: crei nuovi utenti, assegni o togli Ruoli, attivi o disattivi un account.",
      "Un utente disattivato non può più accedere all'app, ma i suoi dati storici (es. presenze registrate) restano invariati.",
      "Se un Utente ha sbagliato a digitare l'email in fase di registrazione e non ha mai confermato l'account, compare qui il campo \"Correggi email\": corregge l'indirizzo e reinvia subito un nuovo link di conferma. Disponibile solo finché l'Utente non ha mai confermato l'account.",
      "\"Correggi email\" rifiuta sempre un bersaglio con Ruolo Admin (usa un altro account per correggere quello), e rifiuta anche se il nuovo indirizzo è già in uso da un altro Utente.",
      "Dalla Story 9.41, chi si auto-registra con Ruolo Segreteria e/o Dirigente non finisce più qui in attesa di attivazione: la registrazione viene rifiutata subito se l'email non è stata precaricata prima da /app/precaricamento-ruoli. Solo Admin, Site Manager e Direttore tecnico restano soggetti all'attivazione manuale da questa pagina. Il Ruolo Direttore tecnico, che dà accesso in sola lettura alla pagina Composizione gruppi, si assegna da qui.",
      "Un Genitore già registrato può risultare collegato a una sola figlia/o (il Codice Fiscale inserito in registrazione ne aggancia solo una): per ogni Utente con Ruolo Genitore trovi qui la colonna \"Figli collegati\", con l'elenco delle Atlete già agganciate e un campo per collegarne un'altra inserendo il suo Codice Fiscale. Un Codice Fiscale già collegato a questo stesso Genitore restituisce un errore esplicito, nessun duplicato; nessuna funzione per rimuovere un aggancio esistente.",
      "Da \"Nuovo tablet\" crei l'utente dedicato a un tablet del referto elettronico, col solo nome (es. campo1) e una password: niente email. Il nome va da 3 a 30 caratteri tra lettere senza accenti, cifre e trattino, e inizia con una lettera; maiuscole e spazi ai bordi non contano. Il tablet entra solo dall'app del referto con quel nome e quella password: non può accedere a questo sito. In elenco compare con il Ruolo \"Tablet\", che non si assegna ad altri utenti e non si toglie.",
      "Se un tablet viene perso o rubato, premi \"Disattiva\" sulla sua riga: dalla richiesta successiva l'app del referto torna alla schermata di accesso e non riesce più a entrare, nemmeno con la password giusta. \"Riattiva\" lo sblocca e il tablet può accedere di nuovo con la sua password.",
      "Con \"Cambia password\" sulla riga del tablet scegli una nuova password (ti viene chiesta una conferma): il tablet torna subito alla schermata di accesso e da quel momento entra solo con la password nuova. Comunicala tu a chi usa il tablet: non parte nessuna email. \"Reimposta password\" con la password fissa non vale per i tablet.",
      FRASE_ORDINAMENTO_TABELLE,
    ],
  },
  {
    rotta: "/app/precaricamento-ruoli",
    titolo: "Precaricamento Segreteria/Dirigente",
    ruoliAmmessi: ["ADMIN"],
    corpo: [
      "Qui precarichi un'email con Ruolo Segreteria e/o Dirigente prima che la persona si registri: solo un'email precaricata per un Ruolo può completare la registrazione con quel Ruolo.",
      "A differenza degli altri Ruoli, Segreteria e Dirigente non passano dal gate di conferma Admin: appena la registrazione supera il controllo di precaricamento, l'account parte già attivo, senza bisogno di attivarlo da /app/admin.",
      "Una voce (email) con almeno un Ruolo già agganciato a un account registrato non è più modificabile né cancellabile: per correggere un'email sbagliata, cancellala (se non ancora agganciata) e ricreala.",
      FRASE_ORDINAMENTO_TABELLE,
    ],
  },
  {
    rotta: "/app/precaricamento-allenatori",
    titolo: "Precaricamento Allenatori",
    ruoliAmmessi: ["ADMIN"],
    corpo: [
      "Qui precarichi l'anagrafica degli Allenatori (nome, cognome, codice fiscale) prima che si registrino, così puoi già assegnarli a un Gruppo.",
      "Quando un Allenatore precaricato completa la registrazione con lo stesso codice fiscale, il suo account si collega automaticamente al profilo già creato qui.",
      FRASE_ORDINAMENTO_TABELLE,
    ],
  },
  {
    rotta: "/app/permessi-accesso",
    titolo: "Permessi di accesso",
    ruoliAmmessi: ["ADMIN"],
    corpo: [
      "Qui decidi quali Ruoli possono accedere a ciascuna pagina configurabile dell'app, oltre ai permessi di base già previsti.",
      "Le pagine riservate ad ADMIN (come questa stessa) non compaiono in questa matrice: non sono configurabili, per evitare di aprire per errore un accesso amministrativo ad altri Ruoli.",
    ],
  },
  {
    rotta: "/app/permessi-certificati",
    titolo: "Permessi certificati",
    ruoliAmmessi: ["ADMIN"],
    corpo: [
      "Qui limiti quali Gruppi un Dirigente può vedere nella sezione Certificati Medici della Vista d'insieme.",
      "Se non selezioni nessun Gruppo, non si applica nessuna restrizione: ogni Dirigente vede i Certificati di tutti i Gruppi, come impostazione di default.",
    ],
  },
  {
    // Story 20.1 (Epic 20, Torneo Memorial): Edizione (anno) e Categorie
    // (nome, settimana, numero massimo squadre). Story 20.2: apri una
    // Categoria per iscrivere le sue Squadre e ripartirle sui due gironi.
    // Story 20.3: dentro una Categoria, "Risultati e classifica" genera il
    // calendario di girone e permette di inserire i punteggi. Story 20.4:
    // dalla stessa Categoria, "Tabellone semifinali/finali" genera le
    // semifinali di posizionamento (1°-4° e 5°-8°) dalla classifica di
    // girone completa; le finali si generano da sole non appena entrambe le
    // semifinali dello stesso tabellone hanno un risultato, e la classifica
    // finale 1°-8° appare una volta completi tutti gli incontri. Story 20.5:
    // dentro un'Edizione, "Volantino" carica l'immagine/manifesto (PNG/JPEG,
    // max 2MB). Story 20.6: tutto quanto sopra (volantino, squadre,
    // classifica di girone, incontri, tabellone) dell'Edizione più recente è
    // visibile in sola lettura sulla pagina pubblica /torneo. Story 20.9:
    // dentro un'Edizione, "Slot orari/Palestre" pianifica dove/quando si
    // gioca ogni incontro (data, ora, Palestra) - assegnati a mano per il
    // girone, in automatico (se ce n'è uno libero) per semifinali/finali
    // appena vengono generate; lo Slot assegnato compare anche sulla pagina
    // pubblica con il link "Naviga". Story 20.11: ogni incontro generato
    // (girone, semifinale, finale) riceve anche un numero di gara
    // progressivo ("Gara N"), calcolato automaticamente, un'unica sequenza
    // che attraversa l'intera Edizione senza mai ripartire tra fasi diverse.
    // Story 20.13: dentro un'Edizione, "Nomi delle Settimane" imposta un
    // nome personalizzato al posto dell'etichetta generica "Settimana 1"/
    // "Settimana 2", ovunque venga mostrata (admin e pagina pubblica).
    // Story 20.29: accanto ai nomi, un bottone per Settimana nasconde dalla
    // pagina pubblica /torneo le Categorie di quella Settimana gia' concluse
    // (tabellone generato e classifica finale completa) - l'area
    // amministrativa continua a mostrare sempre tutte le Categorie.
    // Story 20.20: finche' il tabellone non e' generato, "Tabellone
    // semifinali/finali" mostra anche un prospetto ipotetico di sola
    // lettura degli accoppiamenti di seconda fase, con placeholder di
    // posizione al posto delle squadre reali. Story 20.21: con 4 squadre
    // per girone, ogni riga del prospetto ha un menu di prenotazione
    // anticipata dello Slot. spec-20-26: il formato a 3 squadre per girone
    // ha ora un percorso di generazione reale del tabellone (2 semifinali
    // 1°-4° + un'unica finalina diretta 5°-6°, nessuna semifinale ne'
    // finale perdenti per quel posizionamento) - la prenotazione anticipata
    // dello Slot e' quindi disponibile anche li', non solo con 4 squadre
    // per girone. spec-20-27 (review fix): lo stesso prospetto ipotetico e'
    // ora visibile anche sulla pagina pubblica /torneo (sola lettura, senza
    // il menu di prenotazione anticipata che resta solo qui in admin).
    rotta: "/app/torneo",
    titolo: "Torneo",
    ruoliAmmessi: ["ADMIN", "DIRIGENTE"],
    corpo: [
      "Qui gestisci le Edizioni del Torneo (nome e anno, entrambi obbligatori - due Edizioni possono condividere lo stesso nome, l'anno resta l'unico identificativo univoco) e, dentro ciascuna, le sue Categorie (nome, settimana 1 o 2, numero massimo di squadre da 2 a 8).",
      "Apri un'Edizione dall'elenco per vedere/gestire le sue Categorie. Un'Edizione non è eliminabile finché ha Categorie collegate: elimina prima quelle.",
      "Dentro un'Edizione, la sezione \"Iscrizioni delle squadre\" permette alle società di iscriversi da sole. Solo l'Admin la modifica: spunta \"Iscrizioni aperte\", scegli se serve una data e ora di chiusura (ora italiana), un testo da mostrare sul modulo, l'informativa sulla privacy (indica titolare, contatto per la cancellazione e per quanto conservate i dati; se la lasci vuota il modulo mostra un testo breve predefinito) e un'email che riceve un avviso per le nuove richieste (se ne arrivano più di 10 in un'ora gli avvisi si fermano: controlla la pagina delle richieste). Serve almeno una Categoria, e una sola Edizione alla volta può avere le iscrizioni aperte. A iscrizioni aperte sulla pagina pubblica /torneo compare \"Iscrivi la tua squadra\"; il modulo non richiede un account e non chiede dati di atlete.",
      "In \"Richieste di iscrizione\" (Admin e Dirigente) trovi società, referente, contatti, note e squadre richieste, filtrabili per stato. Le richieste in attesa non occupano posto. Per ogni squadra scegli il girone e premi \"Conferma\": la squadra viene creata nella Categoria, con referente e contatto, se ci sono posti e il calendario non è ancora generato. Altrimenti puoi premere \"Rifiuta\". Il sistema non manda email al referente: avvisalo tu. Se cancelli una squadra confermata, la richiesta resta e puoi confermarla di nuovo. Solo l'Admin può usare \"Elimina richiesta\", che cancella i dati del referente dalla richiesta (le squadre già create restano, con referente e contatto: per toglierli modifica la squadra). L'Admin può anche spuntare più richieste ed eliminarle insieme (massimo 100 per volta). Un'Edizione o una Categoria con richieste non si cancella finché le richieste non sono eliminate.",
      "Dentro un'Edizione, in \"Volantino\" carichi l'immagine di sfondo/manifesto del Torneo (PNG o JPEG, fino a 2MB): caricarne una nuova sostituisce sempre quella precedente. Il volantino, le squadre iscritte, la classifica di girone, gli incontri e il tabellone dell'edizione più recente sono visibili a tutti sulla pagina pubblica /torneo, senza bisogno di accedere.",
      "Dentro un'Edizione, in \"Nomi delle Settimane\" puoi dare un nome proprio (es. \"Under 14/16\", fino a 100 caratteri) a Settimana 1 e/o Settimana 2: dove impostato, quel nome sostituisce l'etichetta generica ovunque la Settimana è mostrata (elenco Categorie, dettaglio Categoria, pagina pubblica /torneo). Un campo lasciato vuoto non blocca nulla: resta l'etichetta generica \"Settimana 1\"/\"Settimana 2\".",
      "Accanto ai nomi delle Settimane trovi anche \"Nascondi le Categorie concluse\", un bottone per Settimana: attivalo per far sparire dalla pagina pubblica /torneo le Categorie di quella Settimana già concluse (tabellone generato e classifica finale completa), man mano che il torneo avanza - una Categoria ancora in corso resta sempre visibile, anche a bottone attivo, e una Categoria che si conclude dopo l'attivazione sparisce da sola al caricamento successivo, senza bisogno di un nuovo click. Se restano nascoste tutte le Categorie dell'Edizione, la pagina pubblica mostra un messaggio esplicito al posto dell'elenco. L'area amministrativa non è mai affetta: qui continui a vedere/gestire sempre tutte le Categorie, indipendentemente da questi due bottoni.",
      "Apri una Categoria dall'elenco per iscrivere le squadre partecipanti (nome, referente e contatto opzionali) e ripartirle sui due gironi A e B, fino al numero massimo impostato per quella Categoria. Anche una Categoria con squadre iscritte non è eliminabile: elimina prima quelle.",
      "Dentro una Categoria, apri \"Risultati e classifica\" per generare il calendario degli incontri di girone (tutti contro tutti dentro ciascun girone, generabile una sola volta e solo con almeno 2 squadre per girone) e inserire il punteggio set per set di ogni incontro (al meglio dei 3 set). Il sistema calcola da solo l'esito e i punti dell'incontro, e la classifica di ciascun girone si aggiorna subito ogni volta che modifichi un risultato. La classifica mostra anche il totale dei punti realizzati/subiti nei set (\"Punti fatti\"/\"Punti subiti\", distinti dalla colonna \"Punti\" del punteggio 3/2/1/0) ed è ordinata per punti-classifica, poi per quoziente set (set vinti/set persi), poi per quoziente punti (punti fatti/punti subiti) a ulteriore parità, infine per nome. Accanto al risultato trovi anche un campo Refertista indipendente (chi ha compilato il referto cartaceo dell'incontro, fino a 20 caratteri, facoltativo, testo libero): ha un proprio campo e un proprio bottone \"Salva\", separati da quelli del punteggio, quindi puoi assegnarlo anche prima che l'incontro abbia un risultato, e resta modificabile in ogni momento - anche su un incontro con punteggio non più modificabile perché il tabellone o le finali a valle sono già stati generati. È mostrato in sola lettura, quando valorizzato, sia qui sia sulla pagina pubblica /torneo, accanto al risultato di ogni incontro di girone, semifinale o finale.",
      "Da \"Tabellone semifinali/finali\" genera il tabellone di posizionamento (una sola volta, quando entrambi i gironi hanno la stessa classifica completa e lo stesso numero di squadre: esattamente 4, oppure esattamente 3). Con 4 squadre per girone crea le semifinali 1°A-2°B/1°B-2°A per il tabellone 1°-4° e 3°A-4°B/3°B-4°A per il 5°-8°, e le finali di entrambi i tabelloni si generano da sole non appena hai inserito il risultato delle rispettive due semifinali. Con 3 squadre per girone crea le stesse due semifinali 1°-4° (finali vincenti/perdenti automatiche come sopra), ma il 5°-6° posto è deciso subito da un'unica finalina diretta tra le due terze classificate, senza alcuna semifinale né finale perdenti per quel posizionamento. La classifica finale compare in fondo alla pagina non appena tutti gli incontri del tabellone hanno un risultato: 1°-8° con 4 squadre per girone, 1°-6° con 3.",
      "Finché il tabellone non è ancora generato, la stessa pagina \"Tabellone semifinali/finali\" mostra anche un prospetto ipotetico di sola lettura (nessuna squadra reale, nessun incontro creato) di come si incroceranno le posizioni di girone, con lo stesso schema descritto sopra per il numero di squadre in corso (4 o 3 per girone). Con qualunque altro numero di squadre per girone il prospetto non compare, e il tabellone non è generabile. Lo stesso prospetto ipotetico, sempre di sola lettura, è visibile anche sulla pagina pubblica /torneo, senza bisogno di accedere: valutane la visibilità se non vuoi che i visitatori vedano in anteprima gli accoppiamenti ipotetici prima che il girone sia concluso.",
      "Con 4 o con 3 squadre per girone, ogni riga del prospetto ipotetico (le due semifinali e le finali di ciascun tabellone, inclusa la finalina diretta 5°-6° nel formato a 3 squadre) ha anche un menu per prenotare in anticipo lo Slot su cui si giocherà, prima ancora che le squadre reali siano note: quando generi il tabellone (o quando le finali si generano da sole), quella riga riceve esattamente lo Slot prenotato, invece di ricadere sull'assegnazione automatica generica. Prenotare un nuovo Slot su una riga già prenotata sostituisce sempre la prenotazione precedente, che torna libera. Una Categoria con uno Slot ancora prenotato non è eliminabile, anche se non ha più squadre: rimuovi prima quella prenotazione.",
      "Se hai generato un calendario/tabellone per errore (es. una Categoria di prova), su \"Risultati e classifica\" trovi \"Cancella tutte le partite\": rimuove in un colpo solo tutte le partite di quella Categoria - insieme a ogni risultato e classifica già calcolati, non solo il calendario. Le Squadre non vengono toccate; una volta cancellate le partite puoi rigenerare il calendario da capo oppure, se non ti serve più, cancellare le Squadre e infine la Categoria stessa.",
      "Dentro un'Edizione, in \"Slot orari/Palestre\" crei gli orari di gioco disponibili (etichetta libera, data, ora, Settimana, Palestra, e la fase a cui sono riservati - girone, semifinale, finale vincenti o finale perdenti, con il tabellone 1°-4° o 5°-8° per queste ultime tre). La Settimana è ora obbligatoria per ogni nuovo Slot: serve a far sparire dal menu di assegnazione, più sotto, gli Slot di una Settimana già conclusa e già occupati da un altro incontro. Per la fase a gironi non scegli una singola Palestra: vedi invece una checklist con una riga per ciascun Campo di ciascuna Palestra già censita nel gestionale (o una riga \"sola Palestra\" per quelle senza Campi), tutte preselezionate - deseleziona quelle che non ti servono prima di creare gli Slot, utile quando più gare si giocano in contemporanea su Campi diversi della stessa Palestra o su Palestre diverse. Per semifinali e finali scegli invece la Palestra specifica, come sempre: se quella Palestra ha più Campi censiti compare anche un menu per scegliere quale, ma resta facoltativo - puoi lasciarlo su \"Nessuno\". Ovunque uno Slot ha un Campo assegnato, il suo nome compare accanto al nome della Palestra. Uno Slot già assegnato a un incontro non è cancellabile: rimuovi prima l'assegnazione. Con la matita puoi invece modificare uno Slot esistente (etichetta, data, ora, Settimana, Palestra e, solo per la fase a gironi, il Campo) anche se è già assegnato a un incontro: la fase e il tabellone restano invece sempre fissi, per non spezzare l'assegnazione già fatta. Qui la Settimana resta facoltativa anche dopo questa storia: uno Slot creato prima dell'introduzione di questo campo non ha una Settimana finché non gliene assegni una tu esplicitamente, e nel frattempo continua a comparire in ogni menu di assegnazione senza mai essere nascosto. Fa eccezione uno Slot di semifinale/finale con un Campo assegnato (possibile solo scegliendolo in creazione): non è modificabile affatto, nemmeno per la sola etichetta - l'icona Modifica è disattivata con una spiegazione; se non è già assegnato a un incontro puoi cancellarlo e ricrearlo con i dati corretti, altrimenti rimuovi prima l'assegnazione dallo stesso incontro.",
      "Sulla pagina \"Risultati e classifica\" (girone) e \"Tabellone semifinali/finali\", ogni incontro ha un menu per assegnargli uno degli Slot compatibili con la sua fase, oppure per togliere l'assegnazione esistente. Se scegli uno Slot già assegnato a un altro incontro, l'app te lo segnala e ti chiede conferma prima di sovrascriverlo - non c'è alcun blocco, solo un avviso. Il menu nasconde automaticamente uno Slot quando, insieme, la sua Settimana è precedente a quella della Categoria che stai gestendo ED è già occupato da un altro incontro: uno Slot di Settimana passata ma ancora libero resta invece visibile, così come uno Slot occupato ma della Settimana giusta (o successiva) resta visibile con il consueto avviso \"(occupato)\". Lo Slot già assegnato a QUESTO incontro non sparisce mai dal suo stesso menu, qualunque sia la sua Settimana.",
      "Quando generi il tabellone semifinali/finali o quando si generano da sole le finali, il sistema assegna in automatico uno Slot libero della fase giusta a ogni nuovo incontro, se ce n'è uno disponibile: nessun errore né blocco se non ce ne sono, l'incontro resta semplicemente senza Slot finché non ne assegni uno a mano.",
      "Ogni incontro generato (di girone, semifinale o finale) mostra anche il proprio numero di gara (\"Gara N\"): una sequenza unica che attraversa l'intera Edizione, non ricomincia mai per Categoria né per fase, ed è sempre calcolata automaticamente - non è mai un campo che puoi modificare a mano.",
      "Dentro un'Edizione, in \"Tablet del referto\" scegli quale tablet compila il referto elettronico di ciascuna gara: l'elenco mostra tutte le gare dell'Edizione con numero, Categoria, incontro e Slot, e per ognuna un menu con i tablet attivi (quelli creati da Amministrazione con \"Nuovo tablet\") più \"Nessun tablet\". Ogni gara ha al massimo un tablet, l'unico che potrà scriverne il referto. Se un tablet si guasta, sposta le sue gare su un altro: ogni cambio di tablet fa salire di 1 il numero \"Epoca\" della gara, e un tablet con un'epoca vecchia non potrà più scrivere su quella gara. Un tablet disattivato non si può assegnare a nuove gare; su quelle che aveva già resta indicato come \"(disattivato)\" finché non le sposti. Se cancelli le partite di una Categoria, anche le loro assegnazioni ai tablet vengono cancellate.",
      "Dentro un'Edizione, in \"Parametri del formato\" imposti le regole di gioco che il tablet userà per il referto (set per vincere, punti per set e per il set decisivo, scarto minimo, cambi e timeout per set, liberi minimi e massimi, giocatori in rosa). Il modulo \"Edizione\" vale per tutte le Categorie; sotto, ogni Categoria ha le sue eccezioni: un campo lasciato vuoto eredita il valore dell'Edizione o, se anche quello è vuoto, il default. Sotto ogni campo vedi il \"Valore effettivo\" che il tablet riceverà. I valori sono controllati al salvataggio (per ora i set per vincere possono essere solo 2). Il tablet riceve i parametri al successivo \"Aggiorna\" dell'elenco gare; una gara già iniziata mantiene i parametri con cui è partita.",
      "Dentro una Categoria, accanto a ogni Squadra trovi il collegamento \"Rosa\": da lì puoi vedere i giocatori e i tesserati, correggerli o inserirli in anticipo, prima del torneo. La rosa è la stessa che usano i tablet: quello che salvi qui lo trova il tablet, e viceversa. Valgono le regole del formato della Categoria (giocatori massimi, liberi, numeri di maglia diversi, un solo capitano), e sulla pagina vedi la versione attuale. Se compare il messaggio \"La rosa è stata modificata (dal tablet o da un altro utente) dopo che hai aperto la pagina\", qualcun altro ha salvato nel frattempo: nulla è stato sovrascritto, ricarica la pagina per vedere la rosa attuale e rifai la tua correzione.",
      "A torneo concluso, solo l'Admin trova in ogni Edizione la sezione \"Rose (dati personali)\": mostra quante rose sono salvate e, con \"Cancella le rose dell'Edizione\" (dopo una conferma), le cancella tutte in un colpo solo, con giocatori, tesserati e storico delle modifiche, e insieme cancella i dati delle gare inviati dai tablet (copie del referto, risultati dei set) e i PDF dei referti; da quel momento i tablet non possono più inviare nulla per le gare di quell'Edizione. Serve alla privacy, perché rose e referti contengono i nomi dei ragazzi. L'operazione non è reversibile e riguarda solo quell'Edizione: i tablet che chiederanno la rosa di una gara riceveranno una rosa vuota. Le rose non vengono mai cancellate in automatico.",
      FRASE_ORDINAMENTO_TABELLE,
    ],
  },
];

// AC #1: indice /guida filtrato per Ruolo - un Utente vede solo le voci
// per cui ha almeno uno dei ruoliAmmessi (stesso principio "basta averne
// uno tra quelli richiesti" di requireRuolo/filtraVociNavigazione).
export function contenutiPerRuoli(ruoli: Ruolo[]): ContenutoGuida[] {
  return CONTENUTI_GUIDA.filter((c) => c.ruoliAmmessi.some((r) => ruoli.includes(r)));
}

// AC #3/#4: usata dall'aiuto contestuale in una pagina specifica - null se
// la rotta non ha un contenuto guida, o se l'Utente non ha un Ruolo
// ammesso per quella voce (stesso Utente non dovrebbe vedere un'icona "?"
// per una pagina che non può comunque raggiungere).
export function contenutoPerRotta(rotta: string, ruoli: Ruolo[]): ContenutoGuida | null {
  const contenuto = CONTENUTI_GUIDA.find((c) => c.rotta === rotta);
  if (!contenuto) return null;
  if (!contenuto.ruoliAmmessi.some((r) => ruoli.includes(r))) return null;
  return contenuto;
}
