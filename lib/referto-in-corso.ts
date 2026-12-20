import "server-only";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import type {
  BackupSalvato,
  RichiestaBackup,
  RichiestaRisultatoSet,
  RispostaBackup,
  RispostaRisultatoSet,
} from "@/lib/api-tablet/contratto";

// Referto elettronico, story 4.1 (AD-7, AD-8, AD-11): "referto in corso" sul
// server: risultati dei set chiusi e backup. Mai scritture su PartitaTorneo
// (la registrazione del risultato e' in registrazione-risultato-torneo.ts).

/**
 * Story 5.2: la gara ha il marcatore del referto firmato (non si scrive piu'
 * nulla). Story 5.7: lo stesso vale se l'Edizione ha i dati del referto
 * cancellati, cosi' un tablet rimasto offline non ricrea dati di minori.
 */
export async function garaRegistrata(garaId: string): Promise<boolean> {
  const partita = await prisma.partitaTorneo.findUnique({
    where: { id: garaId },
    select: {
      refertoRegistroId: true,
      edizioneTorneo: { select: { datiRefertoCancellatiIl: true } },
    },
  });
  return partita?.refertoRegistroId != null || partita?.edizioneTorneo?.datiRefertoCancellatiIl != null;
}

/** Story 5.7: l'Edizione della gara ha i dati del referto cancellati ("Cancella le rose"). */
export async function datiRefertoCancellati(garaId: string): Promise<boolean> {
  const partita = await prisma.partitaTorneo.findUnique({
    where: { id: garaId },
    select: { edizioneTorneo: { select: { datiRefertoCancellatiIl: true } } },
  });
  return partita?.edizioneTorneo?.datiRefertoCancellatiIl != null;
}

/** Registro, epoca e ultimo evento del backup salvato della gara (senza hash ne' blob). */
async function rigaBackup(
  garaId: string
): Promise<{ registroId: string; epoca: number; ultimoSeq: number } | undefined> {
  const righe = await prisma.$queryRaw<{ registroId: string; epoca: number; ultimoSeq: number }[]>`
    SELECT "registroId", "epoca", "ultimoSeq"
    FROM "backup_referto"
    WHERE "partitaTorneoId" = ${garaId}`;
  return righe[0];
}

/** Story 5.2: c'e' il backup di quel registro, con quell'epoca e fino a quell'evento. */
export async function backupConfermato(
  garaId: string,
  epoca: number,
  registroId: string,
  ultimoSeq: number
): Promise<boolean> {
  const riga = await rigaBackup(garaId);
  return (
    riga !== undefined &&
    riga.registroId === registroId &&
    Number(riga.epoca) === epoca &&
    Number(riga.ultimoSeq) === ultimoSeq
  );
}

type RigaRisultato = {
  numeroSet: number;
  casa: number;
  ospite: number;
  seqFinale: number;
};

// Upsert monotono: la riga si aggiorna se l'epoca in arrivo e' maggiore di
// quella salvata (gara riassegnata: il nuovo tablet vince anche con un
// seqFinale minore, story 4.10), oppure se l'epoca e' la stessa e il seqFinale
// e' maggiore. Un'epoca minore non scrive mai; una ripetizione o un invio
// vecchio non cambiano nulla. Tutto in una sola istruzione atomica. Se la WHERE esclude l'aggiornamento
// RETURNING non restituisce righe e si legge quella salvata. Restituisce
// sempre la riga salvata sul server.
// Story 5.7: nella stessa istruzione si legge l'Edizione con FOR SHARE. Il lock
// aspetta un "Cancella le rose" in corso (e lo fa aspettare): dopo la
// cancellazione la CTE e' vuota, non si inserisce nulla e si restituisce `null`.
// Story 5.8: il lock vale anche per la partita e la CTE esclude le gare con il
// marcatore, cosi' un invio tardivo non ricrea le righe gia' pulite (AD-14).
export async function salvaRisultatoSet(
  garaId: string,
  epoca: number,
  numeroSet: number,
  richiesta: RichiestaRisultatoSet
): Promise<RispostaRisultatoSet | null> {
  const { registroId, casa, ospite, seqFinale } = richiesta;
  const scritte = await prisma.$queryRaw<RigaRisultato[]>`
    WITH "edizione" AS (
      SELECT e."id"
      FROM "edizioni_torneo" e
      JOIN "partite_torneo" p ON p."edizioneTorneoId" = e."id"
      WHERE p."id" = ${garaId} AND e."datiRefertoCancellatiIl" IS NULL
        AND p."refertoRegistroId" IS NULL
      FOR SHARE OF e, p
    )
    INSERT INTO "risultati_set_referto"
      ("id", "partitaTorneoId", "numeroSet", "casa", "ospite", "seqFinale", "registroId", "epoca", "createdAt", "updatedAt")
    SELECT
      gen_random_uuid()::text, ${garaId}, ${numeroSet}, ${casa}, ${ospite}, ${seqFinale}, ${registroId}, ${epoca}, now(), now()
    FROM "edizione"
    WHERE true
    ON CONFLICT ("partitaTorneoId", "numeroSet") DO UPDATE SET
      "casa" = EXCLUDED."casa",
      "ospite" = EXCLUDED."ospite",
      "seqFinale" = EXCLUDED."seqFinale",
      "registroId" = EXCLUDED."registroId",
      "epoca" = EXCLUDED."epoca",
      "updatedAt" = now()
    WHERE "risultati_set_referto"."epoca" < EXCLUDED."epoca"
      OR ("risultati_set_referto"."epoca" = EXCLUDED."epoca"
        AND "risultati_set_referto"."seqFinale" < EXCLUDED."seqFinale")
    RETURNING "numeroSet", "casa", "ospite", "seqFinale"`;
  let riga = scritte[0];
  if (riga === undefined) {
    const esistenti = await prisma.$queryRaw<RigaRisultato[]>`
      SELECT "numeroSet", "casa", "ospite", "seqFinale"
      FROM "risultati_set_referto"
      WHERE "partitaTorneoId" = ${garaId} AND "numeroSet" = ${numeroSet}`;
    riga = esistenti[0];
  }
  if (riga === undefined) {
    if (await garaRegistrata(garaId)) return null;
    throw new Error("risultato set non trovato dopo l'upsert");
  }
  return {
    numeroSet: Number(riga.numeroSet),
    casa: Number(riga.casa),
    ospite: Number(riga.ospite),
    seqFinale: Number(riga.seqFinale),
  };
}

type RigaBackup = {
  registroId: string;
  epoca: number;
  ultimoSeq: number;
  hash: string;
  blob: string;
};

/** Esito di `salvaBackup`: salvato (o gia' presente piu' recente), conflitto di registro o hash errato. */
export type EsitoSalvaBackup =
  | { readonly esito: "ok"; readonly salvato: RispostaBackup }
  | { readonly esito: "conflitto" }
  | { readonly esito: "hash-errato" }
  // Story 5.7 e 5.8: gara chiusa o Edizione con i dati del referto cancellati, nulla scritto.
  | { readonly esito: "chiusa" };

function sha256Hex(testo: string): string {
  return createHash("sha256").update(testo, "utf8").digest("hex");
}

// Backup opaco del registro (story 4.4, AD-7, AD-11, AD-15). Prima dell'SQL si
// verifica lo SHA-256 del blob (mai interpretato). L'upsert e' atomico: la riga
// si scrive se non esiste, se ha un'epoca minore (il primo backup dell'epoca
// corrente diventa il registro attivo) oppure se e' la stessa epoca, lo stesso
// registroId e ultimoSeq maggiore. Se non si scrive, si legge la riga salvata:
// stessa epoca e registroId diverso -> conflitto, altrimenti ok con il salvato.
// Story 5.7: come per i risultati dei set, l'Edizione si legge con FOR SHARE
// nella stessa istruzione. Il blob contiene nomi: mai nei log.
export async function salvaBackup(
  garaId: string,
  epoca: number,
  richiesta: RichiestaBackup
): Promise<EsitoSalvaBackup> {
  const { registroId, ultimoSeq, hash, blob } = richiesta;
  if (sha256Hex(blob) !== hash) return { esito: "hash-errato" };

  const scritte = await prisma.$queryRaw<{ registroId: string; ultimoSeq: number }[]>`
    WITH "edizione" AS (
      SELECT e."id"
      FROM "edizioni_torneo" e
      JOIN "partite_torneo" p ON p."edizioneTorneoId" = e."id"
      WHERE p."id" = ${garaId} AND e."datiRefertoCancellatiIl" IS NULL
        AND p."refertoRegistroId" IS NULL
      FOR SHARE OF e, p
    )
    INSERT INTO "backup_referto"
      ("id", "partitaTorneoId", "registroId", "epoca", "ultimoSeq", "hash", "blob", "createdAt", "updatedAt")
    SELECT
      gen_random_uuid()::text, ${garaId}, ${registroId}, ${epoca}, ${ultimoSeq}, ${hash}, ${blob}, now(), now()
    FROM "edizione"
    WHERE true
    ON CONFLICT ("partitaTorneoId") DO UPDATE SET
      "registroId" = EXCLUDED."registroId",
      "epoca" = EXCLUDED."epoca",
      "ultimoSeq" = EXCLUDED."ultimoSeq",
      "hash" = EXCLUDED."hash",
      "blob" = EXCLUDED."blob",
      "updatedAt" = now()
    WHERE "backup_referto"."epoca" < EXCLUDED."epoca"
      OR ("backup_referto"."epoca" = EXCLUDED."epoca"
        AND "backup_referto"."registroId" = EXCLUDED."registroId"
        AND "backup_referto"."ultimoSeq" < EXCLUDED."ultimoSeq")
    RETURNING "registroId", "ultimoSeq"`;
  const scritta = scritte[0];
  if (scritta !== undefined) {
    return {
      esito: "ok",
      salvato: { registroId: scritta.registroId, ultimoSeq: Number(scritta.ultimoSeq) },
    };
  }

  // Story 5.8: marcatore scritto dopo il controllo della rotta. Prima della riga
  // esistente, che puo' esserci ancora (pulizia non ancora passata).
  if (await garaRegistrata(garaId)) return { esito: "chiusa" };

  const esistente = await rigaBackup(garaId);
  if (esistente === undefined) {
    throw new Error("backup non trovato dopo l'upsert");
  }
  if (Number(esistente.epoca) === epoca && esistente.registroId !== registroId) {
    return { esito: "conflitto" };
  }
  return {
    esito: "ok",
    salvato: { registroId: esistente.registroId, ultimoSeq: Number(esistente.ultimoSeq) },
  };
}

/** Backup salvato della gara, o `null` se non c'e' (story 4.4; lo usa la ripresa, 4.10). */
export async function leggiBackup(garaId: string): Promise<BackupSalvato | null> {
  const righe = await prisma.$queryRaw<RigaBackup[]>`
    SELECT "registroId", "epoca", "ultimoSeq", "hash", "blob"
    FROM "backup_referto"
    WHERE "partitaTorneoId" = ${garaId}`;
  const riga = righe[0];
  if (riga === undefined) return null;
  return {
    registroId: riga.registroId,
    epoca: Number(riga.epoca),
    ultimoSeq: Number(riga.ultimoSeq),
    hash: riga.hash,
    blob: riga.blob,
  };
}

/** Story 5.8: righe cancellate da `pulisciRefertoInCorso`. */
export type EsitoPulizia = { readonly backup: number; readonly set: number };

// Story 5.8 (AD-14, AD-18): cancella backup e risultati dei set di una gara
// registrata (dal tablet o a mano; NULL = marcatore precedente alla 5.3) con il
// PDF archiviato. La condizione sta nella stessa istruzione delle DELETE: si
// puo' chiamare "in eccesso" senza rischi. Idempotente. Lancia se il database
// fallisce.
export async function pulisciRefertoInCorso(garaId: string): Promise<EsitoPulizia> {
  const righe = await prisma.$queryRaw<{ backup: number | bigint; set: number | bigint }[]>`
    WITH "gara" AS (
      SELECT "id"
      FROM "partite_torneo"
      WHERE "id" = ${garaId}
        AND "refertoRegistroId" IS NOT NULL
        AND ("refertoStatoChiusura" IS NULL
          OR "refertoStatoChiusura" IN ('REGISTRATA', 'REGISTRATA_A_MANO'))
        AND "refertoPdfPercorso" IS NOT NULL
        AND "refertoPdfArchiviatoIl" IS NOT NULL
    ),
    "backupCancellati" AS (
      DELETE FROM "backup_referto" b USING "gara"
      WHERE b."partitaTorneoId" = "gara"."id"
      RETURNING 1
    ),
    "setCancellati" AS (
      DELETE FROM "risultati_set_referto" r USING "gara"
      WHERE r."partitaTorneoId" = "gara"."id"
      RETURNING 1
    )
    SELECT
      (SELECT count(*)::int FROM "backupCancellati") AS "backup",
      (SELECT count(*)::int FROM "setCancellati") AS "set"`;
  const riga = righe[0];
  return { backup: Number(riga?.backup ?? 0), set: Number(riga?.set ?? 0) };
}

/** Story 5.8: come sopra per form e pulsante dell'Admin, dove il risultato e' gia' salvato. `false` = fallita. */
export async function pulisciRefertoInCorsoSenzaErrori(garaId: string): Promise<boolean> {
  try {
    await pulisciRefertoInCorso(garaId);
    return true;
  } catch {
    console.error(`referto motivo=PULIZIA_REFERTO id=${garaId}`);
    return false;
  }
}
