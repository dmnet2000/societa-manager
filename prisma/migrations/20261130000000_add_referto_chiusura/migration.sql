-- Referto elettronico, story 5.2 (AD-9, AD-11): marcatore della gara chiusa dal
-- referto firmato. Additiva: due colonne nullable, nessun backfill.
ALTER TABLE "partite_torneo" ADD COLUMN "refertoRegistroId" TEXT,
ADD COLUMN "refertoUltimoSeq" INTEGER;
