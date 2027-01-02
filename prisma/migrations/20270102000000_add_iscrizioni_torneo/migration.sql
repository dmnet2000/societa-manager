-- Epic 29: iscrizione delle squadre al Torneo dal sito. Migrazione solo
-- additiva: le Edizioni esistenti restano con le iscrizioni chiuse.

ALTER TABLE "edizioni_torneo"
  ADD COLUMN "iscrizioniAperte" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "chiusuraIscrizioni" TIMESTAMP(3),
  ADD COLUMN "testoIscrizione" TEXT,
  ADD COLUMN "emailIscrizioni" TEXT,
  ADD COLUMN "informativaPrivacy" TEXT;

-- Al massimo un'Edizione alla volta con le iscrizioni attive.
CREATE UNIQUE INDEX "edizioni_torneo_una_sola_aperta_key" ON "edizioni_torneo"("iscrizioniAperte") WHERE "iscrizioniAperte";

CREATE TYPE "StatoSquadraIscrizione" AS ENUM ('IN_ATTESA', 'CONFERMATA', 'RIFIUTATA');

CREATE TABLE "iscrizioni_torneo" (
    "id" TEXT NOT NULL,
    "edizioneTorneoId" TEXT NOT NULL,
    "codice" TEXT NOT NULL,
    "chiaveInvio" TEXT NOT NULL,
    "societa" TEXT NOT NULL,
    "referenteNome" TEXT NOT NULL,
    "referenteEmail" TEXT NOT NULL,
    "referenteTelefono" TEXT NOT NULL,
    "note" TEXT,
    "privacyAccettataIl" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "iscrizioni_torneo_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "squadre_iscrizione_torneo" (
    "id" TEXT NOT NULL,
    "iscrizioneId" TEXT NOT NULL,
    "categoriaTorneoId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "ordine" INTEGER NOT NULL,
    "stato" "StatoSquadraIscrizione" NOT NULL DEFAULT 'IN_ATTESA',
    "squadraTorneoId" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "squadre_iscrizione_torneo_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "iscrizioni_torneo_chiaveInvio_key" ON "iscrizioni_torneo"("chiaveInvio");

CREATE INDEX "iscrizioni_torneo_edizioneTorneoId_idx" ON "iscrizioni_torneo"("edizioneTorneoId");

CREATE INDEX "iscrizioni_torneo_referenteEmail_createdAt_idx" ON "iscrizioni_torneo"("referenteEmail", "createdAt");

CREATE UNIQUE INDEX "squadre_iscrizione_torneo_squadraTorneoId_key" ON "squadre_iscrizione_torneo"("squadraTorneoId");

CREATE INDEX "squadre_iscrizione_torneo_iscrizioneId_idx" ON "squadre_iscrizione_torneo"("iscrizioneId");

CREATE INDEX "squadre_iscrizione_torneo_categoriaTorneoId_idx" ON "squadre_iscrizione_torneo"("categoriaTorneoId");

ALTER TABLE "iscrizioni_torneo" ADD CONSTRAINT "iscrizioni_torneo_edizioneTorneoId_fkey" FOREIGN KEY ("edizioneTorneoId") REFERENCES "edizioni_torneo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "squadre_iscrizione_torneo" ADD CONSTRAINT "squadre_iscrizione_torneo_iscrizioneId_fkey" FOREIGN KEY ("iscrizioneId") REFERENCES "iscrizioni_torneo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "squadre_iscrizione_torneo" ADD CONSTRAINT "squadre_iscrizione_torneo_categoriaTorneoId_fkey" FOREIGN KEY ("categoriaTorneoId") REFERENCES "categorie_torneo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- La squadra confermata si puo' cancellare: la richiesta resta.
ALTER TABLE "squadre_iscrizione_torneo" ADD CONSTRAINT "squadre_iscrizione_torneo_squadraTorneoId_fkey" FOREIGN KEY ("squadraTorneoId") REFERENCES "squadre_torneo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Tabelle nuove negate a ogni ruolo client (stesso pattern di
-- assegnazioni_tablet): RLS senza policy + REVOKE. Prisma continua a
-- leggere e scrivere.
ALTER TABLE "iscrizioni_torneo" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "squadre_iscrizione_torneo" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON "iscrizioni_torneo" FROM anon, authenticated;
REVOKE ALL ON "squadre_iscrizione_torneo" FROM anon, authenticated;
