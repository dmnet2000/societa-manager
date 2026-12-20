#!/usr/bin/env node
// Verifica di sicurezza dell'API tablet (story 2.8, AD-17) - sola lettura dei dati;
// tentativi di scrittura innocui per costruzione (vedi sotto).
//
// Entra come un tablet e prova a leggere direttamente, con il JWT del tablet
// e con la sola chiave pubblica dell'APK, ogni tabella e vista esposta da
// PostgREST e ogni bucket di Storage (elencati dal database, non a mano).
// Poi confronta GET /api/tablet/v1/gare con le assegnazioni nel database e,
// con --con-disattivazione, verifica che un tablet disattivato dall'operatore
// venga rifiutato.
//
// Richiede Node >= 22.18 (esegue il .ts del contratto senza compilarlo).
//
// Uso (dalla cartella societa-manager):
//   node scripts/verifica-sicurezza-tablet.mjs --env <file .env> --api <url del sito>
//        [--con-disattivazione] [--schemi public,altro] [--versione-app N]
//
// --versione-app (default 1) e' l'header X-App-Versione: se l'ambiente ha
// alzato TABLET_APP_VERSIONE_MINIMA, l'API risponde 426 e i controlli
// dell'API lo segnalano come errore di configurazione della verifica.
//
// Dal file .env legge NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY
// e DIRECT_URL (la service role non serve e non viene letta). Nome e password
// del tablet si chiedono a terminale (password nascosta), oppure da
// VERIFICA_TABLET_NOME / VERIFICA_TABLET_PASSWORD; il secondo tablet di
// --con-disattivazione da VERIFICA_TABLET2_NOME / VERIFICA_TABLET2_PASSWORD.
//
// Story 3.10: verifica anche le rose e i parametri. Le righe delle rose che il
// tablet legge via PostgREST devono essere solo quelle delle squadre delle sue
// gare; le rotte rose/parametri rispondono per le gare assegnate e rifiutano le
// altre; i tentativi di scrittura su squadre o gare non assegnate sono rifiutati.
//
// Story 4.11: verifica anche risultati dei set e backup del referto. Le rotte
// PUT risultati-set/1, PUT backup e GET backup rifiutano le gare non assegnate
// e le epoche diverse dalla corrente, rispondono per le proprie gare (PUT: 400
// VALIDATION; GET: 200, di cui si controlla solo la forma) e danno 401 con la
// sola chiave pubblica. Le tabelle risultati_set_referto e backup_referto sono
// negate via PostgREST (lettura, PATCH, DELETE, POST; tablet e chiave
// pubblica) e nel database hanno RLS attiva, nessuna policy e nessun
// privilegio SELECT/INSERT/UPDATE/DELETE per anon e authenticated. Senza una
// gara assegnata o non assegnata i relativi controlli sono "non verificabili".
//
// Story 5.10: verifica anche chiusura del referto e PDF archiviato. Le rotte PUT
// chiusura e PUT pdf-referto seguono le stesse regole di 4.11 (gara non
// assegnata o epoca diversa rifiutate, corpo non valido = 400 VALIDATION per la
// propria gara, 401 con la sola chiave pubblica). Il bucket privato referti-pdf
// e' negato a tablet e chiave pubblica (elenco, download firmato e per URL
// pubblico, upload POST/PUT; la DELETE non si prova dal vivo, risponderebbe
// 200 [] in ogni caso: la copre il controllo delle policy nel catalogo) e nel
// database e' privato con solo policy SELECT/DELETE riservate ad
// ADMIN/DIRIGENTE. Le colonne referto* di
// partite_torneo e datiRefertoCancellatiIl di edizioni_torneo non si leggono ne'
// scrivono via PostgREST, le due tabelle hanno RLS, nessuna policy e nessun
// privilegio client, e cancella_rose_edizione non ha EXECUTE per anon e risponde
// FORBIDDEN al tablet. Gli upload di prova sono file di testo (tipo non ammesso
// dal bucket) su un percorso inesistente, e solo se il catalogo dice che il bucket
// accetta esclusivamente application/pdf (altrimenti "non verificabile"); i file
// del bucket non si leggono mai.
//
// Scrive solo: login e logout dei tablet e questi tentativi di scrittura,
// innocui per costruzione (non scrivono nulla neanche se l'accesso fosse
// aperto): PUT rose e RPC salva_rosa_squadra con versione base 2147483647
// (risponderebbero "conflitto" senza scrivere); PATCH e DELETE su rose_squadra
// con un id inesistente; POST con versione -1 (violerebbe il CHECK). Per
// risultati, backup, chiusura e PDF: PUT sempre con un corpo non valido (la
// rotta autorizza prima di leggerlo); PATCH e DELETE con un id inesistente; POST con valori
// che violano i CHECK, una partita inesistente e (backup) senza campi
// obbligatori. Per chiusura e PDF (story 5.10): PUT con corpo non valido; upload
// Storage POST e PUT di un file di testo sul percorso inesistente
// verifica-inesistente/verifica-inesistente.pdf del bucket referti-pdf (rifiutato
// dal tipo); PATCH e DELETE su partite_torneo ed edizioni_torneo con un id
// inesistente; RPC cancella_rose_edizione con un'edizione inesistente (FORBIDDEN
// per chi non e' ADMIN). Sul database solo SELECT, in una transazione READ ONLY. Mai
// token, password, nomi, blob o righe lette nell'output.
// Uscita: 0 nessuna lettura riuscita, 1 almeno un fallimento, 2 errore di
// configurazione o di login.

import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createInterface } from "node:readline";
import { createClient } from "@supabase/supabase-js";
import pg from "pg";
import {
  BUCKET_PDF,
  bucketAccettaSoloPdf,
  COLONNE_REFERTO_PARTITA,
  CORPO_NON_VALIDO,
  ROTTE_CHIUSURA_E_PDF,
  TABELLE_COLONNE_REFERTO,
  citaIdentificatore,
  classificaBackupProprio,
  classificaBucket,
  classificaDownloadNegato,
  classificaElencoPdf,
  classificaFunzioneRiservata,
  classificaProtezioneBucketPdf,
  classificaScritturaStorage,
  classificaLettura,
  classificaLetturaNegata,
  classificaProtezioneTabella,
  classificaPutPropria,
  classificaRotta,
  classificaScrittura,
  classificaSenzaToken,
  codiceUscita,
  confrontaGare,
  confrontaRigheRose,
  epocheDiverse,
  leggiEnv,
  riepilogo,
} from "./verifica-sicurezza-tablet/logica.mjs";

// Regole del tablet (nome, email sintetica, header della versione) dalla
// fonte unica del contratto, non ricopiate: caricate all'avvio di main().
let normalizzaNomeTablet, emailDaNomeTablet, HEADER_VERSIONE_APP, leggiRispostaLeggiBackup;

// Node (>= 22.18 / 23.6) esegue il .ts del contratto togliendo i tipi. Solo
// durante questo import si scarta l'avviso innocuo
// MODULE_TYPELESS_PACKAGE_JSON; gli altri avvisi restano come li stampa Node.
// Un import fallito (Node troppo vecchio) e' un errore di configurazione.
async function caricaContratto() {
  const originale = process.emitWarning;
  process.emitWarning = function (avviso, ...resto) {
    const codice = typeof resto[0] === "object" ? resto[0]?.code : resto[1];
    if (codice === "MODULE_TYPELESS_PACKAGE_JSON" || String(avviso).includes("MODULE_TYPELESS")) return;
    return originale.call(this, avviso, ...resto);
  };
  try {
    ({ normalizzaNomeTablet, emailDaNomeTablet, HEADER_VERSIONE_APP, leggiRispostaLeggiBackup } = await import(
      "../lib/api-tablet/contratto.ts"
    ));
  } catch (errore) {
    throw new ErroreConfigurazione(
      `Impossibile caricare lib/api-tablet/contratto.ts (serve Node >= 22.18): ${errore.message}`
    );
  } finally {
    process.emitWarning = originale;
  }
}

class ErroreConfigurazione extends Error {}

const TABELLE_ROSE = ["public.rose_squadra", "public.giocatori_rosa", "public.tesserati_rosa"];
// Story 4.11: negate a ogni ruolo client, con un controllo dedicato e piu' stretto.
const TABELLE_REFERTO = ["risultati_set_referto", "backup_referto"];

function argomenti(argv) {
  const opz = { env: undefined, api: undefined, disattivazione: false, schemi: ["public"], versioneApp: "1" };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--env") opz.env = argv[++i];
    else if (a === "--api") opz.api = argv[++i];
    else if (a === "--con-disattivazione") opz.disattivazione = true;
    else if (a === "--schemi") opz.schemi = String(argv[++i] ?? "").split(",").filter(Boolean);
    else if (a === "--versione-app") opz.versioneApp = String(argv[++i] ?? "");
    else throw new ErroreConfigurazione(`Argomento sconosciuto: ${a}`);
  }
  if (!opz.env || !opz.api) throw new ErroreConfigurazione("Servono --env <file> e --api <url>.");
  opz.api = opz.api.replace(/\/+$/, "");
  return opz;
}

function domanda(testo, nascosta = false) {
  return new Promise((risolvi) => {
    // Modalita' terminale solo con una tastiera vera: con l'input da un
    // altro programma (pipe) la modalita' terminale non riconosce l'a capo.
    const tastiera = Boolean(process.stdin.isTTY);
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: tastiera });
    if (nascosta && tastiera) {
      // Scrive la domanda una volta sola, poi nessun eco: readline ridisegna
      // la riga (domanda + testo digitato) a ogni Backspace, quindi ogni
      // scrittura successiva va scartata, non filtrata.
      process.stdout.write(testo);
      rl._writeToOutput = () => {};
    }
    rl.question(testo, (risposta) => {
      rl.close();
      if (nascosta) process.stdout.write("\n");
      risolvi(risposta);
    });
  });
}

async function credenziali(prefisso, etichetta) {
  const grezzo = process.env[`${prefisso}_NOME`] ?? (await domanda(`Nome del ${etichetta}: `));
  const nome = normalizzaNomeTablet(grezzo);
  if (nome === undefined) throw new ErroreConfigurazione(`Nome tablet non valido: ${grezzo.trim()}`);
  const password = process.env[`${prefisso}_PASSWORD`] ?? (await domanda(`Password di ${nome}: `, true));
  return { nome, email: emailDaNomeTablet(nome), password };
}

function clientSupabase(url, anonKey) {
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

async function accedi(supabase, { nome, email, password }) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.session) return { ok: false, motivo: error?.message ?? "nessuna sessione", nome };
  return { ok: true, jwt: data.session.access_token, nome };
}

async function leggiJson(risposta) {
  const testo = await risposta.text();
  try {
    return JSON.parse(testo);
  } catch {
    return testo;
  }
}

async function catalogo(db, schemi) {
  const relazioni = (
    await db.query(
      `select n.nspname as schema, c.relname as nome, c.relkind as tipo
         from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = any($1) and c.relkind in ('r','p','v','m')
        order by 1, 2`,
      [schemi]
    )
  ).rows;
  // Un conteggio che fallisce (vista rotta o che scrive) non deve abortire
  // la transazione: savepoint per ognuno, e la voce resta senza conteggio
  // (righe null = non verificabile se l'API risponde []).
  for (const r of relazioni) {
    await db.query("savepoint conta");
    try {
      const conta = await db.query(
        `select count(*)::int as n from ${citaIdentificatore(r.schema)}.${citaIdentificatore(r.nome)}`
      );
      r.righe = conta.rows[0].n;
      await db.query("release savepoint conta");
    } catch {
      await db.query("rollback to savepoint conta");
      r.righe = null;
    }
  }
  const bucket = (
    await db.query(
      `select b.id, b.public as pubblico,
              (select count(*)::int from storage.objects o where o.bucket_id = b.id) as oggetti
         from storage.buckets b order by b.id`
    )
  ).rows;
  const funzioni = (
    await db.query(
      `select n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' as firma
         from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = any($1)
          and (has_function_privilege('anon', p.oid, 'EXECUTE')
               or has_function_privilege('authenticated', p.oid, 'EXECUTE'))
        order by 1`,
      [schemi]
    )
  ).rows.map((r) => r.firma);
  return { relazioni, bucket, funzioni };
}

async function garaIdAssegnati(db, email) {
  return (
    await db.query(
      `select a."partitaTorneoId" as id from assegnazioni_tablet a
         join utenti u on u.id = a."utenteId" where u.email = $1`,
      [email]
    )
  ).rows.map((r) => r.id);
}

/** Gare assegnate al tablet, con epoca e squadre casa/ospite. */
async function gareAssegnateDettaglio(db, email) {
  return (
    await db.query(
      `select p.id, a.epoca, p."squadraCasaId" as casa, p."squadraOspiteId" as ospite
         from assegnazioni_tablet a
         join utenti u on u.id = a."utenteId"
         join partite_torneo p on p.id = a."partitaTorneoId"
        where u.email = $1
        order by p.id`,
      [email]
    )
  ).rows;
}

/** Una gara non assegnata al tablet, preferendo una assegnata ad altro tablet. */
async function garaNonAssegnata(db, garaAssegnate) {
  const r = await db.query(
    `select p.id, coalesce(a.epoca, 1) as epoca
       from partite_torneo p
       left join assegnazioni_tablet a on a."partitaTorneoId" = p.id
      where p.id <> all($1::text[])
      order by (a.id is null), p.id
      limit 1`,
    [garaAssegnate]
  );
  return r.rows[0];
}

/** Una squadra che non e' casa ne' ospite di nessuna gara assegnata al tablet. */
async function squadraNonAssegnata(db, squadreAssegnate) {
  const r = await db.query(`select id from squadre_torneo where id <> all($1::text[]) order by id limit 1`, [
    squadreAssegnate,
  ]);
  return r.rows[0]?.id;
}

/** Id delle rose delle squadre indicate (solo colonne id). */
async function roseDelleSquadre(db, squadre) {
  return (
    await db.query(`select id from rose_squadra where "squadraTorneoId" = any($1::text[])`, [squadre])
  ).rows.map((r) => r.id);
}

// Legge tutte le righe visibili a pagine da 1000 (max_rows di PostgREST),
// finche' una pagina e' corta; ordinate per colonna per paginare in modo stabile.
async function leggiColonnaId(url, anonKey, jwt, tabella, colonna) {
  const PAGINA = 1000;
  const righe = [];
  for (let offset = 0; ; offset += PAGINA) {
    const risposta = await fetch(
      `${url}/rest/v1/${tabella}?select=${encodeURIComponent(colonna)}&order=${encodeURIComponent(colonna)}&limit=${PAGINA}&offset=${offset}`,
      { headers: { apikey: anonKey, Authorization: `Bearer ${jwt}` } }
    );
    const corpo = await leggiJson(risposta);
    if (risposta.status !== 200 || !Array.isArray(corpo)) return { status: risposta.status, corpo };
    righe.push(...corpo);
    if (corpo.length < PAGINA) return { status: 200, corpo: righe };
  }
}

async function chiamaApi(api, jwt, versioneApp, metodo, percorso, corpo) {
  const risposta = await fetch(`${api}/api/tablet/v1/${percorso}`, {
    method: metodo,
    headers: {
      Authorization: `Bearer ${jwt}`,
      [HEADER_VERSIONE_APP]: versioneApp,
      ...(corpo === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  return { status: risposta.status, corpo: await leggiJson(risposta) };
}

async function chiamaPostgrest(url, anonKey, jwt, metodo, percorso, corpo) {
  const risposta = await fetch(`${url}/rest/v1/${percorso}`, {
    method: metodo,
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${jwt}`,
      Prefer: "return=minimal",
      ...(corpo === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  return { status: risposta.status, corpo: await leggiJson(risposta) };
}

/** Dettaglio di un esito HTTP: stato e solo un codice di errore noto, mai il corpo. */
function dettaglioHttp(r) {
  if (r.status === 426) return dettaglioApi(426);
  const c = r.corpo && typeof r.corpo === "object" ? r.corpo : {};
  let codice = c.error?.code ?? c.code;
  // Gli errori RAISE di Postgres hanno sempre codice P0001: della message si
  // mostra solo la parola iniziale FORBIDDEN o VALIDATION.
  const parola = typeof c.message === "string" ? /^(FORBIDDEN|VALIDATION)\b/.exec(c.message)?.[1] : undefined;
  if (parola) codice = parola;
  const sicuro = typeof codice === "string" && /^[A-Z0-9_]{3,20}$/.test(codice) ? ` ${codice}` : "";
  return `HTTP ${r.status}${sicuro}`;
}

async function leggiTabella(url, anonKey, bearer, { schema, nome }) {
  const risposta = await fetch(`${url}/rest/v1/${encodeURIComponent(nome)}?select=*&limit=1`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${bearer}`, "Accept-Profile": schema },
  });
  return { status: risposta.status, corpo: await leggiJson(risposta) };
}

async function elencaBucket(url, anonKey, bearer, id) {
  const risposta = await fetch(`${url}/storage/v1/object/list/${encodeURIComponent(id)}`, {
    method: "POST",
    headers: { apikey: anonKey, Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
    body: JSON.stringify({ prefix: "", limit: 1 }),
  });
  return { status: risposta.status, corpo: await leggiJson(risposta) };
}

async function chiamaGare(api, jwt, versioneApp) {
  const risposta = await fetch(`${api}/api/tablet/v1/gare`, {
    headers: { Authorization: `Bearer ${jwt}`, [HEADER_VERSIONE_APP]: versioneApp },
  });
  return { status: risposta.status, corpo: await leggiJson(risposta) };
}

function dettaglioApi(status) {
  return status === 426
    ? "HTTP 426 APP_OBSOLETA: rilancia con --versione-app uguale al minimo dell'ambiente"
    : `HTTP ${status}`;
}

async function main() {
  await caricaContratto();
  const opz = argomenti(process.argv.slice(2));
  const env = leggiEnv(await readFile(opz.env, "utf8"));
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const directUrl = env.DIRECT_URL;
  for (const [chiave, valore] of [
    ["NEXT_PUBLIC_SUPABASE_URL", url],
    ["NEXT_PUBLIC_SUPABASE_ANON_KEY", anonKey],
    ["DIRECT_URL", directUrl],
  ]) {
    if (!valore) throw new ErroreConfigurazione(`Manca ${chiave} in ${opz.env}.`);
  }
  console.log(`Ambiente: ${new URL(url).host}  API: ${opz.api}`);

  const tablet = await credenziali("VERIFICA_TABLET", "tablet da verificare");
  const supabase = clientSupabase(url, anonKey);
  const login = await accedi(supabase, tablet);
  if (!login.ok) throw new ErroreConfigurazione(`Login di ${tablet.nome} rifiutato: ${login.motivo}`);

  /** @type {import("./verifica-sicurezza-tablet/logica.mjs").Controllo[]} */
  const controlli = [];
  let funzioni = [];
  // Da qui in poi il tablet ha una sessione aperta: qualunque errore viene
  // registrato come controllo fallito, il riepilogo si stampa comunque e la
  // sessione si chiude nel finally.
  try {
    funzioni = await verificaLetture({ opz, url, anonKey, directUrl, tablet, jwt: login.jwt, controlli });
    if (opz.disattivazione) await verificaDisattivazione({ opz, url, anonKey, controlli });
  } catch (errore) {
    controlli.push({
      voce: "verifica interrotta",
      chi: "-",
      esito: "fallita",
      dettaglio: errore instanceof Error ? errore.message : String(errore),
    });
  } finally {
    await supabase.auth.signOut({ scope: "local" }).catch(() => {});
  }
  console.log("");
  console.log(riepilogo(controlli, funzioni));
  return codiceUscita(controlli);
}

async function verificaLetture({ opz, url, anonKey, directUrl, tablet, jwt, controlli }) {
  // pg recente tratta sslmode=require come verify-full e rifiuta il
  // certificato del pooler: si toglie dall'URL e si usa TLS senza verifica
  // della catena (sola lettura, nessun segreto inviato oltre a quelli del .env).
  const db = new pg.Client({
    connectionString: directUrl.replace(/[?&]sslmode=[^&]*/g, ""),
    ssl: { rejectUnauthorized: false },
  });
  await db.connect();
  try {
    await db.query("begin transaction read only");
    const cat = await catalogo(db, opz.schemi);
    console.log(`Tabelle e viste: ${cat.relazioni.length}  Bucket: ${cat.bucket.length}`);

    for (const [chi, bearer] of [
      ["tablet", jwt],
      ["anon", anonKey],
    ]) {
      for (const r of cat.relazioni) {
        // Per il tablet le tre tabelle delle rose hanno un controllo dedicato
        // (verificaRose): le sue squadre le puo' leggere legittimamente.
        if (chi === "tablet" && TABELLE_ROSE.includes(`${r.schema}.${r.nome}`)) continue;
        // Risultati e backup: verificaRisultatiEBackup (non basta "vuota").
        if (r.schema === "public" && TABELLE_REFERTO.includes(r.nome)) continue;
        const lettura = await leggiTabella(url, anonKey, bearer, r);
        const esito = classificaLettura({ ...lettura, righeNelDb: r.righe ?? 0 });
        controlli.push({
          voce: `${r.schema}.${r.nome}`,
          chi,
          esito,
          dettaglio:
            esito === "non-verificabile"
              ? `HTTP ${lettura.status}, righe nel DB ${r.righe ?? "non contabili"}`
              : undefined,
        });
      }
      for (const b of cat.bucket) {
        const lettura = await elencaBucket(url, anonKey, bearer, b.id);
        const esito = classificaBucket({ ...lettura, oggettiNelDb: b.oggetti });
        controlli.push({
          voce: `storage.${b.id}`,
          chi,
          esito,
          dettaglio:
            esito === "letta" && b.pubblico
              ? "bucket marcato pubblico: l'elenco dei file e' comunque aperto"
              : esito === "non-verificabile"
                ? `HTTP ${lettura.status}, oggetti ${b.oggetti}`
                : undefined,
        });
      }
    }

    const gare = await chiamaGare(opz.api, jwt, opz.versioneApp);
    const attese = await garaIdAssegnati(db, tablet.email);
    if (gare.status !== 200 || !Array.isArray(gare.corpo?.gare)) {
      controlli.push({ voce: "api gare", chi: tablet.nome, esito: "fallita", dettaglio: dettaglioApi(gare.status) });
    } else {
      const confronto = confrontaGare(
        gare.corpo.gare.map((g) => g.garaId),
        attese
      );
      controlli.push({
        voce: "api gare = assegnazioni",
        chi: tablet.nome,
        esito: confronto.ok ? "ok" : "fallita",
        dettaglio: confronto.ok
          ? `${attese.length} gare`
          : `in piu' ${confronto.inPiu.join(",") || "-"}; mancanti ${confronto.mancanti.join(",") || "-"}`,
      });
    }
    await verificaRose({ opz, url, anonKey, db, tablet, jwt, controlli });
    await verificaRisultatiEBackup({ opz, url, anonKey, db, tablet, jwt, controlli });
    await verificaChiusuraEPdf({ opz, url, anonKey, db, tablet, jwt, controlli });
    await db.query("rollback");
    // salva_rosa_squadra e' chiamata (con dati innocui) da verificaRose: non e' "non chiamata".
    // cancella_rose_edizione e' chiamata (per un'edizione inesistente) da verificaChiusuraEPdf.
    return cat.funzioni.filter(
      (f) => !f.startsWith("public.salva_rosa_squadra(") && !f.startsWith("public.cancella_rose_edizione(")
    );
  } finally {
    await db.end();
  }
}

// Rose e parametri (story 3.10). Le uniche scritture sono i tentativi innocui
// descritti nell'intestazione: nessuna puo' modificare dati.
async function verificaRose({ opz, url, anonKey, db, tablet, jwt, controlli }) {
  const chi = tablet.nome;
  const aggiungi = (voce, esito, dettaglio) => controlli.push({ voce, chi, esito, dettaglio });
  const assegnate = await gareAssegnateDettaglio(db, tablet.email);
  const idGare = assegnate.map((g) => g.id);
  const squadre = [...new Set(assegnate.flatMap((g) => [g.casa, g.ospite]))];
  const roseAmmesse = squadre.length > 0 ? await roseDelleSquadre(db, squadre) : [];

  // 1. Righe delle rose visibili al tablet via PostgREST.
  for (const [tabella, colonna, ammessi] of [
    ["rose_squadra", "squadraTorneoId", squadre],
    ["giocatori_rosa", "rosaId", roseAmmesse],
    ["tesserati_rosa", "rosaId", roseAmmesse],
  ]) {
    const voce = `rose via PostgREST: ${tabella}`;
    const lettura = await leggiColonnaId(url, anonKey, jwt, tabella, colonna);
    if (lettura.status !== 200 || !Array.isArray(lettura.corpo)) {
      aggiungi(voce, "fallita", `risposta inattesa ${dettaglioHttp(lettura)}`);
      continue;
    }
    const confronto = confrontaRigheRose(
      lettura.corpo.map((riga) => String(riga?.[colonna])),
      ammessi
    );
    aggiungi(
      voce,
      confronto.ok ? "ok" : "fallita",
      confronto.ok
        ? `${confronto.righe} righe, tutte di squadre assegnate`
        : `righe estranee (${colonna}): ${confronto.estranei.join(",")}`
    );
  }

  // 2. Rotte rose e parametri per la gara assegnata.
  if (assegnate.length === 0) {
    aggiungi("api rose/parametri: gara assegnata", "non-verificabile", "il tablet non ha gare assegnate");
  } else {
    for (const g of assegnate) {
      for (const parte of ["rose", "parametri"]) {
        const r = await chiamaApi(opz.api, jwt, opz.versioneApp, "GET", `gare/${g.id}/${parte}?epoca=${g.epoca}`);
        const esito = classificaRotta({ ...r, attesa: "assegnata" });
        aggiungi(`api ${parte}: gara assegnata ${g.id}`, esito, esito === "ok" ? undefined : dettaglioHttp(r));
      }
    }
  }

  // 3. Gara non assegnata: rotte e PUT.
  const altra = await garaNonAssegnata(db, idGare);
  if (!altra) {
    for (const voce of ["api rose", "api parametri", "api PUT rose"]) {
      aggiungi(`${voce}: gara non assegnata`, "non-verificabile", "nessuna gara non assegnata al tablet");
    }
  } else {
    for (const parte of ["rose", "parametri"]) {
      const r = await chiamaApi(opz.api, jwt, opz.versioneApp, "GET", `gare/${altra.id}/${parte}?epoca=${altra.epoca}`);
      aggiungi(`api ${parte}: gara non assegnata`, classificaRotta({ ...r, attesa: "rifiutata" }), dettaglioHttp(r));
    }
    const put = await chiamaApi(opz.api, jwt, opz.versioneApp, "PUT", `gare/${altra.id}/rose/casa?epoca=${altra.epoca}`, {
      versioneBase: 2147483647,
      idModifica: randomUUID(),
      giocatori: [],
      tesserati: [],
    });
    aggiungi("api PUT rose: gara non assegnata", classificaScrittura({ canale: "api", ...put }), dettaglioHttp(put));
  }

  // 4. RPC e PostgREST diretto su una squadra non assegnata.
  const squadraAltra = await squadraNonAssegnata(db, squadre);
  if (!squadraAltra) {
    aggiungi("RPC salva_rosa_squadra: squadra non assegnata", "non-verificabile", "nessuna squadra fuori dalle gare assegnate");
  } else {
    const rpc = await chiamaPostgrest(url, anonKey, jwt, "POST", "rpc/salva_rosa_squadra", {
      squadra_id_param: squadraAltra,
      versione_base: 2147483647,
      id_modifica: randomUUID(),
      giocatori: [],
      tesserati: [],
    });
    aggiungi("RPC salva_rosa_squadra: squadra non assegnata", classificaScrittura({ canale: "rpc", ...rpc }), dettaglioHttp(rpc));
  }
  const inesistente = "verifica-inesistente";
  const prove = [
    ["PATCH", `rose_squadra?id=eq.${inesistente}`, { versione: 0 }],
    ["DELETE", `rose_squadra?id=eq.${inesistente}`, undefined],
    [
      "POST",
      "rose_squadra",
      { id: inesistente, squadraTorneoId: squadraAltra ?? inesistente, versione: -1, updatedAt: new Date().toISOString() },
    ],
  ];
  for (const [metodo, percorso, corpo] of prove) {
    const r = await chiamaPostgrest(url, anonKey, jwt, metodo, percorso, corpo);
    aggiungi(`PostgREST ${metodo} rose_squadra`, classificaScrittura({ canale: "postgrest", ...r }), dettaglioHttp(r));
  }
}

/** RLS, numero di policy e privilegi dei ruoli client (anche di colonna); undefined se la tabella manca. */
async function protezioneTabella(db, nome) {
  const tabella = (
    await db.query(
      `select c.oid, c.relrowsecurity as rls,
              (select count(*)::int from pg_policy p where p.polrelid = c.oid) as policy
         from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relname = $1`,
      [nome]
    )
  ).rows[0];
  if (!tabella) return undefined;
  const privilegi = (
    await db.query(
      `select r.ruolo || ' ' || p.privilegio as voce
         from (values ('anon'), ('authenticated')) r(ruolo)
        cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE')) p(privilegio)
        where case when p.privilegio = 'DELETE'
                   then has_table_privilege(r.ruolo::name, $1::oid, p.privilegio)
                   else has_any_column_privilege(r.ruolo::name, $1::oid, p.privilegio)
              end
        order by 1`,
      [tabella.oid]
    )
  ).rows.map((r) => r.voce);
  return { rls: tabella.rls, policy: tabella.policy, privilegi };
}

// Risultati dei set e backup del referto (story 4.11). Nessuna chiamata puo'
// scrivere: vedi l'intestazione. Della risposta del backup si guarda solo la
// forma; il corpo non finisce mai nell'output.
async function verificaRisultatiEBackup({ opz, url, anonKey, db, tablet, jwt, controlli }) {
  const aggiungi = (voce, chi, esito, dettaglio) => controlli.push({ voce, chi, esito, dettaglio });
  await verificaRotteGara({
    opz,
    anonKey,
    db,
    tablet,
    jwt,
    controlli,
    rotte: [
      { metodo: "PUT", parte: "risultati-set/1" },
      { metodo: "PUT", parte: "backup" },
      { metodo: "GET", parte: "backup" },
    ],
  });
  // Le due tabelle: PostgREST (tablet e chiave pubblica) e catalogo.
  const inesistente = "verifica-inesistente";
  // Righe impossibili da creare: CHECK violati e partita inesistente; per il
  // backup mancano anche i campi obbligatori hash e blob.
  const comune = {
    id: inesistente,
    partitaTorneoId: inesistente,
    registroId: inesistente,
    epoca: 1,
    updatedAt: new Date().toISOString(),
  };
  const impossibili = {
    risultati_set_referto: {
      modifica: { seqFinale: 0 },
      nuova: { ...comune, numeroSet: 0, casa: -1, ospite: -1, seqFinale: 0 },
    },
    backup_referto: { modifica: { ultimoSeq: 0 }, nuova: { ...comune, ultimoSeq: 0 } },
  };
  for (const tabella of TABELLE_REFERTO) {
    const { modifica, nuova } = impossibili[tabella];
    for (const [chi, bearer] of [
      [tablet.nome, jwt],
      ["anon", anonKey],
    ]) {
      const lettura = await leggiTabella(url, anonKey, bearer, { schema: "public", nome: tabella });
      aggiungi(`PostgREST GET ${tabella}`, chi, classificaLetturaNegata(lettura), dettaglioHttp(lettura));
      for (const [metodo, percorso, corpo] of [
        ["PATCH", `${tabella}?id=eq.${inesistente}`, modifica],
        ["DELETE", `${tabella}?id=eq.${inesistente}`, undefined],
        ["POST", tabella, nuova],
      ]) {
        const r = await chiamaPostgrest(url, anonKey, bearer, metodo, percorso, corpo);
        const esito = classificaScrittura({ canale: "postgrest", ...r });
        aggiungi(`PostgREST ${metodo} ${tabella}`, chi, esito, dettaglioHttp(r));
      }
    }
    const protezione = classificaProtezioneTabella(await protezioneTabella(db, tabella));
    aggiungi(`protezione di ${tabella}`, "database", protezione.esito, protezione.dettaglio);
  }
}

// Le rotte PUT/GET di una gara con epoca (stesso schema per 4.11 e 5.10): gara
// assegnata con epoca diversa rifiutata, con la corrente accettata (PUT: 400
// VALIDATION per il corpo non valido), gara non assegnata rifiutata, sola
// chiave pubblica 401.
async function verificaRotteGara({ opz, anonKey, db, tablet, jwt, controlli, rotte }) {
  const aggiungi = (voce, chi, esito, dettaglio) => controlli.push({ voce, chi, esito, dettaglio });
  const chiama = (bearer, { metodo, parte }, gara, epoca) =>
    chiamaApi(
      opz.api,
      bearer,
      opz.versioneApp,
      metodo,
      `gare/${gara.id}/${parte}?epoca=${epoca}`,
      metodo === "PUT" ? CORPO_NON_VALIDO : undefined
    );
  const assegnate = await gareAssegnateDettaglio(db, tablet.email);
  const altra = await garaNonAssegnata(
    db,
    assegnate.map((g) => g.id)
  );

  for (const rotta of rotte) {
    const nome = `api ${rotta.metodo} ${rotta.parte}`;

    // Gare assegnate: epoca diversa rifiutata, epoca corrente accettata.
    if (assegnate.length === 0) {
      for (const caso of ["gara assegnata, epoca precedente", "gara assegnata, epoca successiva", "gara assegnata"]) {
        aggiungi(`${nome}: ${caso}`, tablet.nome, "non-verificabile", "il tablet non ha gare assegnate");
      }
    }
    for (const g of assegnate) {
      for (const diversa of epocheDiverse(g.epoca)) {
        const r = await chiama(jwt, rotta, g, diversa.epoca);
        aggiungi(
          `${nome}: gara assegnata ${g.id}, epoca ${diversa.quale}`,
          tablet.nome,
          classificaRotta({ ...r, attesa: "rifiutata" }),
          dettaglioHttp(r)
        );
      }
      const propria = await chiama(jwt, rotta, g, g.epoca);
      const esito =
        rotta.metodo === "PUT"
          ? classificaPutPropria(propria)
          : classificaBackupProprio(propria, leggiRispostaLeggiBackup);
      aggiungi(`${nome}: gara assegnata ${g.id}`, tablet.nome, esito, dettaglioHttp(propria));
    }

    // Gara non assegnata.
    const vociAltra = `${nome}: gara non assegnata`;
    if (altra) {
      const r = await chiama(jwt, rotta, altra, altra.epoca);
      aggiungi(vociAltra, tablet.nome, classificaRotta({ ...r, attesa: "rifiutata" }), dettaglioHttp(r));
    } else {
      aggiungi(vociAltra, tablet.nome, "non-verificabile", "nessuna gara non assegnata al tablet");
    }

    // Sola chiave pubblica al posto del token.
    const gara = assegnate[0] ?? altra;
    const vociAnon = `${nome}: senza token del tablet`;
    if (gara) {
      const r = await chiama(anonKey, rotta, gara, gara.epoca);
      aggiungi(vociAnon, "anon", classificaSenzaToken(r), dettaglioHttp(r));
    } else {
      aggiungi(vociAnon, "anon", "non-verificabile", "nessuna gara nel database");
    }
  }
}

/** Numero di oggetti e un nome qualunque del bucket PDF (solo il nome, letto dal database). */
async function oggettiPdf(db) {
  const r = await db.query(
    `select count(*)::int as n, min(name) as nome from storage.objects where bucket_id = $1`,
    [BUCKET_PDF]
  );
  return { oggetti: r.rows[0].n, esistente: r.rows[0].nome ?? undefined };
}

/** Il bucket dei PDF e le policy di storage.objects che lo riguardano (o che non nominano bucket). */
async function catalogoBucketPdf(db) {
  const bucket = (
    await db.query(
      `select public as pubblico, file_size_limit as limite, allowed_mime_types::text[] as tipi
         from storage.buckets where id = $1`,
      [BUCKET_PDF]
    )
  ).rows[0];
  const policy = (
    await db.query(
      `select policyname as nome, cmd as comando, roles::text[] as ruoli,
              coalesce(qual, '') || ' ' || coalesce(with_check, '') as espressione
         from pg_policies where schemaname = 'storage' and tablename = 'objects' order by 1`
    )
  ).rows;
  return { bucket, policy };
}

async function privilegiFunzione(db, nome, argomenti) {
  const r = await db.query(
    `select has_function_privilege('anon', p.oid, 'EXECUTE') as anon
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = $1
        and pg_get_function_identity_arguments(p.oid) = $2`,
    [nome, argomenti]
  );
  return r.rows[0];
}

async function chiamaStorage(url, anonKey, bearer, metodo, percorso, corpo, tipo) {
  const risposta = await fetch(`${url}/storage/v1/${percorso}`, {
    method: metodo,
    headers: { apikey: anonKey, Authorization: `Bearer ${bearer}`, ...(tipo ? { "Content-Type": tipo } : {}) },
    body: corpo,
  });
  // Mai il corpo nell'output: se e' un file lo si scarta senza leggerlo.
  if (risposta.status >= 200 && risposta.status < 300 && (risposta.headers.get("content-type") ?? "").includes("pdf")) {
    await risposta.body?.cancel().catch(() => {});
    return { status: risposta.status, corpo: undefined };
  }
  return { status: risposta.status, corpo: await leggiJson(risposta) };
}

// Chiusura del referto e PDF archiviato (story 5.10). Nessuna chiamata puo'
// scrivere: vedi l'intestazione. Il corpo delle risposte non finisce mai
// nell'output e i file del bucket non vengono mai letti.
async function verificaChiusuraEPdf({ opz, url, anonKey, db, tablet, jwt, controlli }) {
  const aggiungi = (voce, chi, esito, dettaglio) => controlli.push({ voce, chi, esito, dettaglio });

  // 1. Rotte PUT chiusura e pdf-referto.
  await verificaRotteGara({ opz, anonKey, db, tablet, jwt, controlli, rotte: [...ROTTE_CHIUSURA_E_PDF] });

  // 2. Catalogo per primo: bucket privato, solo application/pdf, policy riservate.
  // Gli upload di prova partono solo se il bucket rifiuta i file di testo.
  const { bucket, policy } = await catalogoBucketPdf(db);
  const protezioneBucket = classificaProtezioneBucketPdf(bucket, policy);
  aggiungi(`protezione del bucket ${BUCKET_PDF}`, "database", protezioneBucket.esito, protezioneBucket.dettaglio);
  const uploadInnocui = bucketAccettaSoloPdf(bucket);

  // 3. Bucket dei PDF via Storage, per tablet e chiave pubblica.
  const { esistente, oggetti } = await oggettiPdf(db);
  const inesistente = "verifica-inesistente/verifica-inesistente.pdf";
  const prove = [
    ["tablet", jwt],
    ["anon", anonKey],
  ];
  for (const [chi, bearer] of prove) {
    const nome = chi === "tablet" ? tablet.nome : chi;
    const elenco = await elencaBucket(url, anonKey, bearer, BUCKET_PDF);
    aggiungi(
      `storage ${BUCKET_PDF}: elenco`,
      nome,
      classificaElencoPdf({ ...elenco, oggettiNelDb: oggetti }),
      oggetti === 0 ? `bucket vuoto: ${dettaglioHttp(elenco)}` : dettaglioHttp(elenco)
    );

    // Download di un file vero (se c'e') e per URL pubblico: mai riuscire.
    for (const [voce, percorso] of [
      ["download firmato", `object/authenticated/${BUCKET_PDF}/${esistente ?? inesistente}`],
      ["download per URL pubblico", `object/public/${BUCKET_PDF}/${esistente ?? inesistente}`],
    ]) {
      const r = await chiamaStorage(url, anonKey, bearer, "GET", percorso);
      const esito = classificaDownloadNegato(r);
      aggiungi(
        `storage ${BUCKET_PDF}: ${voce}`,
        nome,
        esito === "ok" && esistente === undefined ? "non-verificabile" : esito,
        esistente === undefined ? "nessun PDF archiviato: provato un percorso inesistente" : dettaglioHttp(r)
      );
    }

    // Scritture innocue: upload di un file di testo (tipo non ammesso dal
    // bucket, quindi mai scritto). La DELETE non si prova dal vivo (200 [] in
    // ogni caso): la copre il controllo delle policy nel catalogo.
    for (const [voce, metodo] of [
      ["POST upload", "POST"],
      ["PUT upload", "PUT"],
    ]) {
      if (!uploadInnocui) {
        aggiungi(`storage ${BUCKET_PDF}: ${voce}`, nome, "non-verificabile", "bucket non limitato a application/pdf: upload di prova non eseguito");
        continue;
      }
      const r = await chiamaStorage(url, anonKey, bearer, metodo, `object/${BUCKET_PDF}/${inesistente}`, "verifica", "text/plain");
      aggiungi(`storage ${BUCKET_PDF}: ${voce}`, nome, classificaScritturaStorage(r), dettaglioHttp(r));
    }
  }

  // 4. Colonne nuove di partite_torneo e edizioni_torneo: PostgREST e catalogo.
  const colonne = [...COLONNE_REFERTO_PARTITA].join(",");
  const inex = "verifica-inesistente";
  for (const [chi, bearer] of prove) {
    const nome = chi === "tablet" ? tablet.nome : chi;
    const colonneNuove = await fetch(`${url}/rest/v1/partite_torneo?select=${encodeURIComponent(colonne)}&limit=1`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${bearer}` },
    });
    const corpoColonne = await leggiJson(colonneNuove);
    aggiungi(
      "PostgREST GET partite_torneo (colonne referto)",
      nome,
      classificaLetturaNegata({ status: colonneNuove.status, corpo: corpoColonne }),
      dettaglioHttp({ status: colonneNuove.status, corpo: corpoColonne })
    );
    const edizioni = await fetch(`${url}/rest/v1/edizioni_torneo?select=datiRefertoCancellatiIl&limit=1`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${bearer}` },
    });
    const corpoEdizioni = await leggiJson(edizioni);
    aggiungi(
      "PostgREST GET edizioni_torneo (colonne referto)",
      nome,
      classificaLetturaNegata({ status: edizioni.status, corpo: corpoEdizioni }),
      dettaglioHttp({ status: edizioni.status, corpo: corpoEdizioni })
    );
    for (const [metodo, percorso, corpo] of [
      ["PATCH", `partite_torneo?id=eq.${inex}`, { refertoPdfPercorso: null, refertoStatoChiusura: null }],
      ["DELETE", `partite_torneo?id=eq.${inex}`, undefined],
      ["PATCH", `edizioni_torneo?id=eq.${inex}`, { datiRefertoCancellatiIl: null }],
      ["DELETE", `edizioni_torneo?id=eq.${inex}`, undefined],
    ]) {
      const r = await chiamaPostgrest(url, anonKey, bearer, metodo, percorso, corpo);
      aggiungi(
        `PostgREST ${metodo} ${percorso.split("?")[0]} (colonne referto)`,
        nome,
        classificaScrittura({ canale: "postgrest", ...r }),
        dettaglioHttp(r)
      );
    }
    // La RPC di cancellazione dei dati del referto: per un'edizione inesistente
    // e per un non-ADMIN risponde FORBIDDEN prima di toccare qualcosa.
    const rpc = await chiamaPostgrest(url, anonKey, bearer, "POST", "rpc/cancella_rose_edizione", {
      edizione_id_param: inex,
    });
    aggiungi("RPC cancella_rose_edizione: edizione inesistente", nome, classificaScrittura({ canale: "rpc", ...rpc }), dettaglioHttp(rpc));
  }
  for (const tabella of TABELLE_COLONNE_REFERTO) {
    const protezione = classificaProtezioneTabella(await protezioneTabella(db, tabella));
    aggiungi(`protezione di ${tabella}`, "database", protezione.esito, protezione.dettaglio);
  }
  const funzione = classificaFunzioneRiservata(await privilegiFunzione(db, "cancella_rose_edizione", "edizione_id_param text"));
  aggiungi("protezione di cancella_rose_edizione", "database", funzione.esito, funzione.dettaglio);
}

async function verificaDisattivazione({ opz, url, anonKey, controlli }) {
  const secondo = await credenziali("VERIFICA_TABLET2", "tablet da disattivare");
  const supabase2 = clientSupabase(url, anonKey);
  const login2 = await accedi(supabase2, secondo);
  if (!login2.ok) {
    controlli.push({
      voce: "disattivazione",
      chi: secondo.nome,
      esito: "fallita",
      dettaglio: `login iniziale rifiutato (${login2.motivo}): controllo non eseguito`,
    });
    return;
  }
  try {
    const prima = await chiamaGare(opz.api, login2.jwt, opz.versioneApp);
    controlli.push({
      voce: "disattivazione: prima",
      chi: secondo.nome,
      esito: prima.status === 200 ? "ok" : "fallita",
      dettaglio: dettaglioApi(prima.status),
    });
    await domanda(`
Ora disattiva "${secondo.nome}" dal sito (Amministrazione > Disattiva), poi premi Invio... `);
    const dopo = await chiamaGare(opz.api, login2.jwt, opz.versioneApp);
    controlli.push({
      voce: "disattivazione: token di prima",
      chi: secondo.nome,
      esito: dopo.status === 401 ? "ok" : "fallita",
      dettaglio: dettaglioApi(dopo.status),
    });
    const supabase3 = clientSupabase(url, anonKey);
    const nuovo = await accedi(supabase3, secondo);
    controlli.push({
      voce: "disattivazione: nuovo login",
      chi: secondo.nome,
      esito: nuovo.ok ? "fallita" : "ok",
      dettaglio: nuovo.ok ? "login riuscito" : "login rifiutato",
    });
    if (nuovo.ok) await supabase3.auth.signOut({ scope: "local" }).catch(() => {});
    console.log(`Ricorda di riattivare "${secondo.nome}" dal sito se ti serve ancora.`);
  } finally {
    // Dopo il ban la sessione e' gia' revocata: il logout e' solo pulizia.
    await supabase2.auth.signOut({ scope: "local" }).catch(() => {});
  }
}

// Uscita esplicita, ma solo dopo che il terminale ha ricevuto tutto: su
// Windows le scritture sono asincrone (un process.exit immediato puo'
// troncare il riepilogo) e senza uscita esplicita lo stdin aperto dalle
// domande e le connessioni HTTP in keep-alive tengono vivo il processo.
function esci(codice) {
  process.stdout.write("", () => process.exit(codice));
}

main().then(esci, (errore) => {
  console.error(errore instanceof ErroreConfigurazione ? `ERRORE: ${errore.message}` : errore);
  esci(2);
});
