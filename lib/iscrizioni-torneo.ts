import "server-only";
import { Prisma, type GironeTorneo } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { bloccaCategoria, transazioneConBlocco } from "@/lib/blocco-db";
import {
  RICHIESTE_IN_ATTESA_MAX_PER_EDIZIONE,
  RICHIESTE_MAX_ORA_PER_EMAIL,
  controllaCategorie,
  iscrizioniAperte,
  nuovoCodice,
  statoCategoria,
  type CategoriaModulo,
  type DatiApertura,
  type RichiestaIscrizione,
} from "@/lib/iscrizioni-torneo-regole";

// Epic 29: letture e scritture delle iscrizioni (tabelle solo Prisma).

/** Squadra ancora da decidere (vedi squadraDaDecidere nelle regole). */
const DA_DECIDERE: Prisma.SquadraIscrizioneTorneoWhereInput = {
  OR: [{ stato: "IN_ATTESA" }, { stato: "CONFERMATA", squadraTorneoId: null }],
};

export function violazioneUnicita(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: unknown }).code === "P2002";
}

// ---------------------------------------------------------------------------
// Apertura

export async function trovaAltraEdizioneAperta(edizioneTorneoId: string) {
  return prisma.edizioneTorneo.findFirst({
    where: { iscrizioniAperte: true, id: { not: edizioneTorneoId } },
    select: { nome: true, anno: true },
  });
}

export async function salvaApertura(edizioneTorneoId: string, dati: DatiApertura) {
  await prisma.edizioneTorneo.update({ where: { id: edizioneTorneoId }, data: dati });
}

/** L'Edizione con le iscrizioni aperte adesso, o null. */
export async function trovaEdizioneAperta(adesso: Date) {
  const edizione = await prisma.edizioneTorneo.findFirst({ where: { iscrizioniAperte: true } });
  return edizione && iscrizioniAperte(edizione, adesso) ? edizione : null;
}

export async function elencaCategorieModulo(
  edizioneTorneoId: string,
  db: Prisma.TransactionClient = prisma
): Promise<CategoriaModulo[]> {
  const categorie = await db.categoriaTorneo.findMany({
    where: { edizioneTorneoId },
    orderBy: [{ settimana: "asc" }, { nome: "asc" }],
    select: {
      id: true,
      nome: true,
      numeroMassimoSquadre: true,
      _count: { select: { squadre: true, partite: true } },
    },
  });
  return categorie.map((c) => ({
    id: c.id,
    nome: c.nome,
    stato: statoCategoria({
      numeroMassimoSquadre: c.numeroMassimoSquadre,
      squadreIscritte: c._count.squadre,
      partite: c._count.partite,
    }),
  }));
}

// ---------------------------------------------------------------------------
// Invio dal modulo pubblico

export type EsitoRichiesta =
  | {
      esito: "creata";
      codice: string;
      edizioneTorneoId: string;
      emailIscrizioni: string | null;
      avvisa: boolean;
    }
  | { esito: "gia-ricevuta"; codice: string; identica: boolean }
  | { esito: "chiuse" }
  | { esito: "categoria"; messaggio: string }
  | { esito: "troppe-email" }
  | { esito: "troppe-in-attesa" };

function impronta(dati: RichiestaIscrizione): string {
  return JSON.stringify([
    dati.societa,
    dati.referenteNome,
    dati.referenteEmail,
    dati.referenteTelefono,
    dati.note,
    dati.squadre.map((s) => [s.categoriaTorneoId, s.nome]),
  ]);
}

/** Oltre queste richieste in un'ora, niente altri avvisi all'organizzazione. */
const RICHIESTE_MAX_ORA_CON_AVVISO = 10;

type Edizione = Awaited<ReturnType<typeof prisma.edizioneTorneo.findFirst>>;

/**
 * Tutti i motivi per non salvare la richiesta. Si eseguono due volte: prima
 * senza blocco, per scartare i casi ovvi, poi di nuovo sotto blocco.
 */
async function controllaRichiesta(
  db: Prisma.TransactionClient,
  chiaveInvio: string,
  dati: RichiestaIscrizione,
  adesso: Date,
  leggiEdizione: () => Promise<Edizione>
): Promise<{ rifiuto: EsitoRichiesta } | { edizione: NonNullable<Edizione> }> {
  const esistente = await db.iscrizioneTorneo.findUnique({
    where: { chiaveInvio },
    include: { squadre: { orderBy: { ordine: "asc" } } },
  });
  if (esistente) {
    const identica = impronta(dati) === impronta(esistente);
    return { rifiuto: { esito: "gia-ricevuta", codice: esistente.codice, identica } };
  }

  const edizione = await leggiEdizione();
  if (!edizione || !iscrizioniAperte(edizione, adesso)) return { rifiuto: { esito: "chiuse" } };

  const categorie = await elencaCategorieModulo(edizione.id, db);
  const messaggio = controllaCategorie(dati.squadre, categorie);
  if (messaggio) return { rifiuto: { esito: "categoria", messaggio } };

  const recenti = await db.iscrizioneTorneo.count({
    where: { referenteEmail: dati.referenteEmail, createdAt: { gt: unOraPrima(adesso) } },
  });
  if (recenti >= RICHIESTE_MAX_ORA_PER_EMAIL) return { rifiuto: { esito: "troppe-email" } };

  const inAttesa = await db.iscrizioneTorneo.count({
    where: { edizioneTorneoId: edizione.id, squadre: { some: DA_DECIDERE } },
  });
  if (inAttesa >= RICHIESTE_IN_ATTESA_MAX_PER_EDIZIONE) {
    return { rifiuto: { esito: "troppe-in-attesa" } };
  }
  return { edizione };
}

function unOraPrima(adesso: Date): Date {
  return new Date(adesso.getTime() - 3_600_000);
}

export async function creaRichiesta(
  chiaveInvio: string,
  dati: RichiestaIscrizione,
  adesso: Date
): Promise<EsitoRichiesta> {
  const primo = await controllaRichiesta(prisma, chiaveInvio, dati, adesso, () =>
    prisma.edizioneTorneo.findFirst({ where: { iscrizioniAperte: true } })
  );
  if ("rifiuto" in primo) return primo.rifiuto;

  return transazioneConBlocco(async (tx) => {
    // Il blocco sulla riga dell'Edizione mette in fila gli invii: doppi clic e
    // limiti si controllano senza corse, e una chiusura in corso si aspetta.
    // NO KEY: non blocca chi inserisce righe collegate all'Edizione.
    const bloccate = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "edizioni_torneo" WHERE "iscrizioniAperte" FOR NO KEY UPDATE`;

    const controllo = await controllaRichiesta(tx, chiaveInvio, dati, adesso, async () =>
      bloccate[0] ? tx.edizioneTorneo.findUnique({ where: { id: bloccate[0].id } }) : null
    );
    if ("rifiuto" in controllo) return controllo.rifiuto;
    const { edizione } = controllo;

    const ricevute = await tx.iscrizioneTorneo.count({
      where: { edizioneTorneoId: edizione.id, createdAt: { gt: unOraPrima(adesso) } },
    });

    const { squadre, ...referente } = dati;
    const codice = nuovoCodice();
    await tx.iscrizioneTorneo.create({
      data: {
        ...referente,
        codice,
        chiaveInvio,
        edizioneTorneoId: edizione.id,
        privacyAccettataIl: adesso,
        createdAt: adesso,
        squadre: { create: squadre.map((s, ordine) => ({ ...s, ordine })) },
      },
    });
    return {
      esito: "creata",
      codice,
      edizioneTorneoId: edizione.id,
      emailIscrizioni: edizione.emailIscrizioni,
      avvisa: ricevute <= RICHIESTE_MAX_ORA_CON_AVVISO,
    };
  });
}

// ---------------------------------------------------------------------------
// Gestione delle richieste

export async function elencaRichieste(edizioneTorneoId: string) {
  return prisma.iscrizioneTorneo.findMany({
    where: { edizioneTorneoId },
    orderBy: { createdAt: "desc" },
    include: {
      squadre: {
        orderBy: { ordine: "asc" },
        include: { categoriaTorneo: { select: { nome: true } } },
      },
    },
  });
}

export async function contaRichiesteInAttesa(edizioneTorneoId: string) {
  return prisma.iscrizioneTorneo.count({
    where: { edizioneTorneoId, squadre: { some: DA_DECIDERE } },
  });
}

export type EsitoConferma =
  | { esito: "ok"; categoriaTorneoId: string }
  | { esito: "non-trovata" | "gia-decisa" | "calendario" }
  | { esito: "piena"; massimo: number };

class GiaDecisa extends Error {}

/**
 * Crea la SquadraTorneo di una squadra richiesta. Il blocco sulla riga della
 * Categoria fa si' che due conferme insieme non creino due squadre ne'
 * superino i posti.
 */
export async function confermaSquadraIscritta(
  id: string,
  edizioneTorneoId: string,
  girone: GironeTorneo
): Promise<EsitoConferma> {
  const cerca = (db: Prisma.TransactionClient) =>
    db.squadraIscrizioneTorneo.findFirst({
      where: { id, iscrizione: { edizioneTorneoId } },
      include: { iscrizione: true },
    });
  try {
    return await transazioneConBlocco<EsitoConferma>(async (tx) => {
      const prima = await cerca(tx);
      if (!prima) return { esito: "non-trovata" };

      await bloccaCategoria(tx, prima.categoriaTorneoId);

      // Riletta dopo il blocco: un'altra conferma puo' essere appena passata.
      const richiesta = await cerca(tx);
      if (!richiesta) return { esito: "non-trovata" };
      if (richiesta.stato === "RIFIUTATA" || richiesta.squadraTorneoId) return { esito: "gia-decisa" };

      const categoriaTorneoId = richiesta.categoriaTorneoId;
      const categoria = await tx.categoriaTorneo.findUnique({ where: { id: categoriaTorneoId } });
      if (!categoria) return { esito: "non-trovata" };
      const iscritte = await tx.squadraTorneo.count({ where: { categoriaTorneoId } });
      if (iscritte >= categoria.numeroMassimoSquadre) {
        return { esito: "piena", massimo: categoria.numeroMassimoSquadre };
      }
      if ((await tx.partitaTorneo.count({ where: { categoriaTorneoId } })) > 0) {
        return { esito: "calendario" };
      }

      const { referenteNome, referenteEmail, referenteTelefono } = richiesta.iscrizione;
      const squadra = await tx.squadraTorneo.create({
        data: {
          nome: richiesta.nome,
          girone,
          referente: referenteNome,
          contatto: `${referenteTelefono} - ${referenteEmail}`,
          categoriaTorneoId,
        },
      });
      const aggiornata = await tx.squadraIscrizioneTorneo.updateMany({
        where: { id, squadraTorneoId: null, stato: { not: "RIFIUTATA" } },
        data: { stato: "CONFERMATA", squadraTorneoId: squadra.id },
      });
      // Rifiutata o eliminata nel frattempo: annulla anche la squadra creata.
      if (aggiornata.count === 0) throw new GiaDecisa();
      return { esito: "ok", categoriaTorneoId };
    });
  } catch (err) {
    if (err instanceof GiaDecisa) return { esito: "gia-decisa" };
    throw err;
  }
}

/** false se la squadra non e' piu' da decidere (o non e' di questa Edizione). */
export async function rifiutaSquadraIscritta(id: string, edizioneTorneoId: string): Promise<boolean> {
  const { count } = await prisma.squadraIscrizioneTorneo.updateMany({
    where: { id, iscrizione: { edizioneTorneoId }, ...DA_DECIDERE },
    data: { stato: "RIFIUTATA" },
  });
  return count > 0;
}

/** Elimina piu' richieste; gli id di altre Edizioni vengono ignorati. */
export async function eliminaRichieste(ids: string[], edizioneTorneoId: string): Promise<number> {
  const { count } = await prisma.iscrizioneTorneo.deleteMany({
    where: { id: { in: ids }, edizioneTorneoId },
  });
  return count;
}

/** Le squadre richieste se ne vanno (CASCADE), le SquadraTorneo restano. */
export async function eliminaRichiesta(id: string, edizioneTorneoId: string): Promise<boolean> {
  const { count } = await prisma.iscrizioneTorneo.deleteMany({ where: { id, edizioneTorneoId } });
  return count > 0;
}
