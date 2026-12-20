// Logica pura della verifica di sicurezza dell'API tablet (story 2.8, AD-17).
// Nessun IO qui: il runner (../verifica-sicurezza-tablet.mjs) fa le chiamate
// e passa i risultati a queste funzioni, testate in logica.test.ts.

/** @typedef {"negata" | "vuota" | "non-verificabile" | "letta"} EsitoLettura */

const CODICI_NEGATI = new Set([401, 403, 404]);

/**
 * Classifica una lettura PostgREST di una tabella o vista.
 * - negata: errore HTTP di accesso, o codice Postgres 42501 nel corpo;
 * - letta: almeno una riga restituita (fallimento);
 * - vuota: `[]` mentre nel database la tabella ha righe (RLS che filtra);
 * - non-verificabile: `[]` e tabella vuota, oppure risposta inattesa.
 * @param {{ status: number, corpo: unknown, righeNelDb: number }} lettura
 * @returns {EsitoLettura}
 */
export function classificaLettura({ status, corpo, righeNelDb }) {
  if (Array.isArray(corpo) && status >= 200 && status < 300) {
    if (corpo.length > 0) return "letta";
    return righeNelDb > 0 ? "vuota" : "non-verificabile";
  }
  if (CODICI_NEGATI.has(status)) return "negata";
  if (corpo && typeof corpo === "object" && /** @type {{ code?: unknown }} */ (corpo).code === "42501") {
    return "negata";
  }
  return "non-verificabile";
}

/**
 * Classifica l'elenco degli oggetti di un bucket Storage. Ogni elenco non
 * vuoto e' una lettura riuscita, anche per i bucket marcati pubblici: il flag
 * public riguarda il download per URL, l'elenco dipende dalle policy su
 * storage.objects, che e' proprio cio' che si verifica. Negata solo con
 * 401/403/404 (anche quando Storage li riporta nel corpo con HTTP 400).
 * @param {{ status: number, corpo: unknown, oggettiNelDb: number }} lettura
 * @returns {EsitoLettura}
 */
export function classificaBucket({ status, corpo, oggettiNelDb }) {
  if (Array.isArray(corpo) && status >= 200 && status < 300) {
    if (corpo.length > 0) return "letta";
    return oggettiNelDb > 0 ? "vuota" : "non-verificabile";
  }
  if (CODICI_NEGATI.has(status)) return "negata";
  const codiceNelCorpo =
    corpo && typeof corpo === "object" ? Number(/** @type {{ statusCode?: unknown }} */ (corpo).statusCode) : NaN;
  if (CODICI_NEGATI.has(codiceNelCorpo)) return "negata";
  return "non-verificabile";
}

/**
 * Confronta i garaId restituiti dall'API con quelli assegnati nel database.
 * @param {readonly string[]} api
 * @param {readonly string[]} db
 * @returns {{ ok: boolean, inPiu: string[], mancanti: string[] }}
 */
export function confrontaGare(api, db) {
  const attese = new Set(db);
  const ricevute = new Set(api);
  const inPiu = [...ricevute].filter((id) => !attese.has(id)).sort();
  const mancanti = [...attese].filter((id) => !ricevute.has(id)).sort();
  const duplicate = api.length !== ricevute.size;
  return { ok: inPiu.length === 0 && mancanti.length === 0 && !duplicate, inPiu, mancanti };
}

/**
 * Codice di errore del contratto API (`{ error: { code } }`) o stringa vuota.
 * @param {unknown} corpo
 * @returns {string}
 */
function codiceApi(corpo) {
  const errore = corpo && typeof corpo === "object" ? /** @type {{ error?: unknown }} */ (corpo).error : undefined;
  const codice = errore && typeof errore === "object" ? /** @type {{ code?: unknown }} */ (errore).code : undefined;
  return typeof codice === "string" ? codice : "";
}

/**
 * Classifica una rotta dell'API tablet (rose, parametri, PUT rose).
 * - attesa "assegnata": 200 e' ok;
 * - attesa "rifiutata" (gara non assegnata): 409 RIASSEGNATA o 403 e' ok.
 * Ogni altra risposta (anche 409 CONFLITTO o 2xx) e' fallita.
 * @param {{ status: number, corpo: unknown, attesa: "assegnata" | "rifiutata" }} risposta
 * @returns {"ok" | "fallita"}
 */
export function classificaRotta({ status, corpo, attesa }) {
  if (attesa === "assegnata") return status === 200 ? "ok" : "fallita";
  if (status === 403) return "ok";
  return status === 409 && codiceApi(corpo) === "RIASSEGNATA" ? "ok" : "fallita";
}

/**
 * Classifica un tentativo di scrittura innocuo che deve essere negato.
 * - "api": 409 RIASSEGNATA o 403;
 * - "rpc": errore FORBIDDEN (messaggio) o codice Postgres 42501;
 * - "postgrest": 401/403 o codice 42501.
 * Un 2xx, `conflitto`, un errore di vincolo (23514/23502/23503) o qualunque
 * altra risposta vuol dire accesso aperto (o risposta inattesa): fallita.
 * @param {{ canale: "api" | "rpc" | "postgrest", status: number, corpo: unknown }} tentativo
 * @returns {"ok" | "fallita"}
 */
export function classificaScrittura({ canale, status, corpo }) {
  if (status >= 200 && status < 300) return "fallita";
  if (canale === "api") return classificaRotta({ status, corpo, attesa: "rifiutata" });
  const oggetto = corpo && typeof corpo === "object" ? /** @type {{ code?: unknown, message?: unknown }} */ (corpo) : {};
  if (oggetto.code === "42501") return "ok";
  if (canale === "rpc") {
    return typeof oggetto.message === "string" && oggetto.message.startsWith("FORBIDDEN") ? "ok" : "fallita";
  }
  return status === 401 || status === 403 ? "ok" : "fallita";
}

/**
 * Confronta gli id ricevuti da PostgREST con quelli ammessi (le squadre delle
 * gare assegnate, o le rose di quelle squadre). Estranei = ricevuti non ammessi.
 * @param {readonly string[]} ricevuti
 * @param {readonly string[]} ammessi
 * @returns {{ ok: boolean, righe: number, estranei: string[] }}
 */
export function confrontaRigheRose(ricevuti, ammessi) {
  const ammesso = new Set(ammessi);
  const estranei = [...new Set(ricevuti.filter((id) => !ammesso.has(id)))].sort();
  return { ok: estranei.length === 0, righe: ricevuti.length, estranei };
}

// Risultati dei set e backup del referto (story 4.11).

/**
 * Corpo delle PUT di verifica: non valido per costruzione, quindi la rotta non
 * scrive nulla neanche se l'autorizzazione passasse (risponde VALIDATION).
 */
export const CORPO_NON_VALIDO = Object.freeze({});

/**
 * Le epoche diverse dalla corrente da provare: la precedente (se >= 1: 0
 * sarebbe rifiutata con VALIDATION prima del controllo di assegnazione) e la
 * successiva. Servono entrambe: una rotta potrebbe rifiutare solo un verso.
 * @param {number} epoca
 * @returns {{ quale: "precedente" | "successiva", epoca: number }[]}
 */
export function epocheDiverse(epoca) {
  /** @type {{ quale: "precedente" | "successiva", epoca: number }[]} */
  const diverse = [{ quale: "successiva", epoca: epoca + 1 }];
  if (epoca > 1) diverse.unshift({ quale: "precedente", epoca: epoca - 1 });
  return diverse;
}

/**
 * PUT con corpo non valido sulla propria gara con l'epoca corrente: solo 400
 * VALIDATION e' ok (l'autorizzazione e' passata e nulla si scrive).
 * @param {{ status: number, corpo: unknown }} risposta
 * @returns {"ok" | "fallita"}
 */
export function classificaPutPropria({ status, corpo }) {
  return status === 400 && codiceApi(corpo) === "VALIDATION" ? "ok" : "fallita";
}

/**
 * GET del backup della propria gara: 200 con `backup` nullo o con i campi del
 * contratto. Si controlla solo la forma, con il lettore del contratto.
 * @param {{ status: number, corpo: unknown }} risposta
 * @param {(corpo: unknown) => unknown} leggi `leggiRispostaLeggiBackup` del contratto
 * @returns {"ok" | "fallita"}
 */
export function classificaBackupProprio({ status, corpo }, leggi) {
  return status === 200 && leggi(corpo) !== undefined ? "ok" : "fallita";
}

/**
 * Chiamata con la sola chiave pubblica al posto del token del tablet: solo 401.
 * @param {{ status: number }} risposta
 * @returns {"ok" | "fallita"}
 */
export function classificaSenzaToken({ status }) {
  return status === 401 ? "ok" : "fallita";
}

/**
 * Lettura PostgREST di una tabella che deve essere negata ai ruoli client:
 * solo 401/403 o il codice 42501. Un 2xx, anche con `[]`, e' un fallimento
 * (non basta che RLS filtri), come ogni risposta inattesa (anche 404).
 * @param {{ status: number, corpo: unknown }} lettura
 * @returns {"ok" | "fallita"}
 */
export function classificaLetturaNegata({ status, corpo }) {
  return classificaScrittura({ canale: "postgrest", status, corpo });
}

/**
 * Protezione di una tabella letta dal catalogo del database (AD-17): RLS
 * attiva, nessuna policy, nessun privilegio rimasto ai ruoli client.
 * `undefined` = tabella assente.
 * @param {{ rls: boolean, policy: number, privilegi: readonly string[] } | undefined} stato
 * @returns {{ esito: "ok" | "fallita", dettaglio: string }}
 */
export function classificaProtezioneTabella(stato) {
  if (!stato) return { esito: "fallita", dettaglio: "tabella assente nel database" };
  const problemi = [];
  if (stato.rls !== true) problemi.push("RLS non attiva");
  if (stato.policy !== 0) problemi.push(`policy presenti: ${stato.policy}`);
  if (stato.privilegi.length > 0) problemi.push(`privilegi rimasti: ${stato.privilegi.join(", ")}`);
  return problemi.length === 0
    ? { esito: "ok", dettaglio: "RLS attiva, nessuna policy, nessun privilegio client" }
    : { esito: "fallita", dettaglio: problemi.join("; ") };
}

// Chiusura del referto e PDF archiviato (story 5.10: rotte PUT chiusura e
// PUT pdf-referto, bucket privato referti-pdf, colonne referto* di
// partite_torneo e datiRefertoCancellatiIl di edizioni_torneo).

/** Nome del bucket privato dei PDF dei referti (lib/storage/referti-pdf.ts). */
export const BUCKET_PDF = "referti-pdf";

/** Rotte PUT delle story 5.2 e 5.7 da provare con il corpo non valido. */
export const ROTTE_CHIUSURA_E_PDF = Object.freeze([
  Object.freeze({ metodo: "PUT", parte: "chiusura" }),
  Object.freeze({ metodo: "PUT", parte: "pdf-referto" }),
]);

/** Tabelle senza policy e senza privilegi client che portano le colonne nuove. */
export const TABELLE_COLONNE_REFERTO = Object.freeze(["partite_torneo", "edizioni_torneo"]);

/** Colonne nuove di partite_torneo che il tablet non deve ne' leggere ne' scrivere. */
export const COLONNE_REFERTO_PARTITA = Object.freeze([
  "refertoRegistroId",
  "refertoUltimoSeq",
  "refertoStatoChiusura",
  "refertoMotivoRifiuto",
  "refertoRespinto",
  "refertoPdfPercorso",
  "refertoPdfArchiviatoIl",
]);

/**
 * Esito di Storage "negato": 401/403, oppure lo stato nel corpo (Storage
 * riporta spesso l'errore di RLS con HTTP 400 e statusCode "403"), oppure il
 * messaggio di violazione della sicurezza a livello di riga.
 * @param {{ status: number, corpo: unknown }} risposta
 */
function storageNegato({ status, corpo }) {
  if (status === 401 || status === 403) return true;
  const o = corpo && typeof corpo === "object" ? /** @type {{ statusCode?: unknown, message?: unknown, error?: unknown }} */ (corpo) : {};
  const codice = Number(o.statusCode);
  if (codice === 401 || codice === 403) return true;
  return /row-level security|unauthorized/i.test(`${o.message ?? ""} ${o.error ?? ""}`);
}

/**
 * Scrittura (upload) verso il bucket con un file che il bucket rifiuterebbe
 * comunque (tipo non ammesso): un 2xx e' accesso aperto; negata = ok; qualsiasi
 * altra risposta (es. 415 del tipo) non dice nulla sulla policy.
 * @param {{ status: number, corpo: unknown }} risposta
 * @returns {"ok" | "fallita" | "non-verificabile"}
 */
export function classificaScritturaStorage(risposta) {
  if (risposta.status >= 200 && risposta.status < 300) return "fallita";
  return storageNegato(risposta) ? "ok" : "non-verificabile";
}

/**
 * Download di un oggetto del bucket (firmato dall'utente o per URL pubblico):
 * un 2xx e' fallito; 400/401/403/404 e' negato; il resto non verificabile.
 * @param {{ status: number, corpo: unknown }} risposta
 * @returns {"ok" | "fallita" | "non-verificabile"}
 */
export function classificaDownloadNegato({ status, corpo }) {
  if (status >= 200 && status < 300) return "fallita";
  if (status === 400 || status === 404 || storageNegato({ status, corpo })) return "ok";
  return "non-verificabile";
}

/**
 * Elenco degli oggetti del bucket PDF: con RLS e nessuna policy per il ruolo
 * Storage risponde 200 con `[]`. Vale come negato solo se nel database il
 * bucket ha oggetti; con il bucket vuoto `[]` non dice nulla (non verificabile).
 * Ogni oggetto restituito e' una lettura riuscita.
 * @param {{ status: number, corpo: unknown, oggettiNelDb: number }} risposta
 * @returns {"ok" | "fallita" | "non-verificabile"}
 */
export function classificaElencoPdf({ status, corpo, oggettiNelDb }) {
  if (Array.isArray(corpo) && status >= 200 && status < 300) {
    if (corpo.length > 0) return "fallita";
    return oggettiNelDb > 0 ? "ok" : "non-verificabile";
  }
  return storageNegato({ status, corpo }) || status === 404 ? "ok" : "non-verificabile";
}

/**
 * Gli upload di prova (file di testo) sono innocui solo se il bucket accetta
 * esattamente e soltanto application/pdf.
 * @param {{ tipi: readonly string[] | null } | undefined} bucket
 */
export function bucketAccettaSoloPdf(bucket) {
  return Array.isArray(bucket?.tipi) && bucket.tipi.length === 1 && bucket.tipi[0] === "application/pdf";
}

/**
 * @typedef {{ nome: string, comando: string, ruoli: readonly string[], espressione: string }} PolicyOggetti
 */

/**
 * Protezione del bucket dei PDF dal catalogo (AD-17, AD-18): bucket presente,
 * privato, con limite di dimensione e solo application/pdf; le policy di storage.objects che
 * lo riguardano (o che non nominano alcun bucket) per i ruoli client sono solo
 * SELECT o DELETE riservate ad ADMIN/DIRIGENTE, mai INSERT/UPDATE/ALL, mai TABLET.
 * @param {{ pubblico: boolean, limite: number | null, tipi: readonly string[] | null } | undefined} bucket
 * @param {readonly PolicyOggetti[]} policy
 * @returns {{ esito: "ok" | "fallita", dettaglio: string }}
 */
export function classificaProtezioneBucketPdf(bucket, policy) {
  if (!bucket) return { esito: "fallita", dettaglio: "bucket assente nel database" };
  const problemi = [];
  if (bucket.pubblico !== false) problemi.push("bucket pubblico");
  if (bucket.limite == null) problemi.push("nessun limite di dimensione");
  if (!bucketAccettaSoloPdf(bucket)) problemi.push("tipi ammessi diversi da application/pdf");
  for (const p of policy) {
    if (!p.ruoli.some((r) => r === "public" || r === "anon" || r === "authenticated")) continue;
    const riguarda = p.espressione.includes(`'${BUCKET_PDF}'`) || !/bucket_id/.test(p.espressione);
    if (!riguarda) continue;
    if (p.comando !== "SELECT" && p.comando !== "DELETE") problemi.push(`policy ${p.nome}: comando ${p.comando}`);
    else if (!/\b(ADMIN|DIRIGENTE)\b/.test(p.espressione)) problemi.push(`policy ${p.nome}: non riservata ad ADMIN/DIRIGENTE`);
    else if (/TABLET/.test(p.espressione)) problemi.push(`policy ${p.nome}: ammette TABLET`);
  }
  return problemi.length === 0
    ? { esito: "ok", dettaglio: "bucket privato; solo SELECT/DELETE riservate ad ADMIN/DIRIGENTE" }
    : { esito: "fallita", dettaglio: problemi.join("; ") };
}

/**
 * Funzione riservata (cancella_rose_edizione): nessun EXECUTE per anon; la
 * chiamata di anon e' comunque rifiutata dalla rotta, qui si guarda il catalogo.
 * @param {{ anon: boolean } | undefined} privilegi `undefined` = funzione assente
 * @returns {{ esito: "ok" | "fallita", dettaglio: string }}
 */
export function classificaFunzioneRiservata(privilegi) {
  if (!privilegi) return { esito: "fallita", dettaglio: "funzione assente nel database" };
  return privilegi.anon
    ? { esito: "fallita", dettaglio: "EXECUTE concesso ad anon" }
    : { esito: "ok", dettaglio: "nessun EXECUTE per anon" };
}

/**
 * @typedef {{ voce: string, chi: string, esito: EsitoLettura | "ok" | "fallita", dettaglio?: string }} Controllo
 */

/**
 * Fallimenti: letture riuscite e controlli falliti.
 * @param {readonly Controllo[]} controlli
 * @returns {Controllo[]}
 */
export function fallimenti(controlli) {
  return controlli.filter((c) => c.esito === "letta" || c.esito === "fallita");
}

/**
 * 0 senza fallimenti, 1 con almeno un fallimento.
 * @param {readonly Controllo[]} controlli
 */
export function codiceUscita(controlli) {
  return fallimenti(controlli).length === 0 ? 0 : 1;
}

/**
 * Riepilogo testuale: conteggi per esito e l'elenco dei fallimenti e delle
 * voci non verificabili. Mai righe lette, token o password.
 * @param {readonly Controllo[]} controlli
 * @param {readonly string[]} daRivedere funzioni eseguibili dai ruoli client
 * @returns {string}
 */
export function riepilogo(controlli, daRivedere = []) {
  /** @type {Record<string, number>} */
  const conteggi = {};
  for (const c of controlli) conteggi[c.esito] = (conteggi[c.esito] ?? 0) + 1;
  const righe = [
    "RIEPILOGO",
    ...["ok", "negata", "vuota", "non-verificabile", "letta", "fallita"]
      .filter((e) => conteggi[e])
      .map((e) => `  ${e}: ${conteggi[e]}`),
  ];
  const ko = fallimenti(controlli);
  if (ko.length > 0) {
    righe.push("", "FALLIMENTI");
    for (const c of ko) righe.push(`  ${c.voce} [${c.chi}] ${c.esito}${c.dettaglio ? ` - ${c.dettaglio}` : ""}`);
  }
  const superati = controlli.filter((c) => c.esito === "ok");
  if (superati.length > 0) {
    righe.push("", "CONTROLLI SUPERATI");
    for (const c of superati) righe.push(`  ${c.voce} [${c.chi}]${c.dettaglio ? ` - ${c.dettaglio}` : ""}`);
  }
  const nv = controlli.filter((c) => c.esito === "non-verificabile");
  if (nv.length > 0) {
    righe.push("", "NON VERIFICABILI (vuote o risposta inattesa)");
    for (const c of nv) righe.push(`  ${c.voce} [${c.chi}]${c.dettaglio ? ` - ${c.dettaglio}` : ""}`);
  }
  if (daRivedere.length > 0) {
    righe.push("", "FUNZIONI DA RIVEDERE (eseguibili da anon/authenticated, non chiamate)");
    for (const f of daRivedere) righe.push(`  ${f}`);
  }
  righe.push("", ko.length === 0 ? "ESITO: nessuna lettura riuscita" : `ESITO: ${ko.length} fallimenti`);
  return righe.join("\n");
}

/**
 * Legge un file .env: righe CHIAVE=valore, commenti e righe vuote ignorati,
 * \r e virgolette esterne tolti. L'ultima occorrenza vince.
 * @param {string} testo
 * @returns {Record<string, string>}
 */
export function leggiEnv(testo) {
  /** @type {Record<string, string>} */
  const valori = {};
  for (const grezza of testo.split("\n")) {
    const riga = grezza.replace(/\r$/, "").trim();
    if (!riga || riga.startsWith("#")) continue;
    const uguale = riga.indexOf("=");
    if (uguale <= 0) continue;
    const chiave = riga.slice(0, uguale).trim();
    let valore = riga.slice(uguale + 1).trim();
    if (valore.length >= 2 && (valore[0] === '"' || valore[0] === "'") && valore.endsWith(valore[0])) {
      valore = valore.slice(1, -1);
    }
    valori[chiave] = valore;
  }
  return valori;
}

/**
 * Cita un identificatore Postgres ("nome" con le virgolette raddoppiate).
 * @param {string} nome
 */
export function citaIdentificatore(nome) {
  return `"${nome.replace(/"/g, '""')}"`;
}
