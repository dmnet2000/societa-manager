import "server-only";
import type { Prisma } from "@prisma/client";
import { clientPrisma } from "@/lib/prisma";

// Epic 29: transazioni interattive con blocco di riga. Chi aspetta un blocco
// rinuncia dopo 2 secondi, per non tenere occupate le connessioni del pooler.

export const MESSAGGIO_RIPROVA = "In questo momento c'è un'altra operazione in corso: riprova tra poco.";

export async function transazioneConBlocco<T>(
  operazione: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  return clientPrisma().$transaction(
    async (tx) => {
      await tx.$executeRaw`SET LOCAL lock_timeout = '2s'`;
      return operazione(tx);
    },
    { maxWait: 5_000, timeout: 10_000 }
  );
}

/** Blocca la riga della Categoria fino a fine transazione (posti e calendario). */
export async function bloccaCategoria(tx: Prisma.TransactionClient, categoriaTorneoId: string) {
  await tx.$queryRaw`SELECT "id" FROM "categorie_torneo" WHERE "id" = ${categoriaTorneoId} FOR UPDATE`;
}

export async function conBloccoCategoria<T>(
  categoriaTorneoId: string,
  operazione: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  return transazioneConBlocco(async (tx) => {
    await bloccaCategoria(tx, categoriaTorneoId);
    return operazione(tx);
  });
}

/**
 * Blocco non ottenuto (Postgres 55P03) o transazione scaduta/non avviata
 * (Prisma P2028). Il messaggio dell'errore si legge soltanto, mai nei log.
 */
export function bloccoNonOttenuto(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const e = err as { code?: unknown; meta?: { code?: unknown }; message?: unknown };
  if (e.code === "P2028" || e.code === "55P03" || e.meta?.code === "55P03") return true;
  return typeof e.message === "string" && /55P03|lock timeout/i.test(e.message);
}
