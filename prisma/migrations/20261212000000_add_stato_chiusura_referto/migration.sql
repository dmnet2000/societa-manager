-- Referto elettronico, story 5.3 (AD-9, AD-18): stato della chiusura della gara.
-- Additiva: enum e tre colonne nullable; backfill REGISTRATA per le gare gia'
-- chiuse dal referto (story 5.2).
CREATE TYPE "StatoChiusuraReferto" AS ENUM ('REGISTRATA', 'CHIUSA_NON_REGISTRATA', 'REGISTRATA_A_MANO');

ALTER TABLE "partite_torneo" ADD COLUMN "refertoStatoChiusura" "StatoChiusuraReferto",
ADD COLUMN "refertoMotivoRifiuto" TEXT,
ADD COLUMN "refertoRespinto" JSONB;

UPDATE "partite_torneo" SET "refertoStatoChiusura" = 'REGISTRATA' WHERE "refertoRegistroId" IS NOT NULL;
