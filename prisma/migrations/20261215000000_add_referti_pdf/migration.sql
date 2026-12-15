-- Referto elettronico, story 5.7 (AD-4, AD-17, AD-18): PDF del referto firmato
-- archiviato in Storage, e cancellazione dei dati del referto a fine Edizione.
-- Additiva: bucket e policy nuovi, colonne nuove nullable, funzione sostituita.

-- Bucket privato. Percorso degli oggetti: "{edizioneId}/{garaId}.pdf".
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('referti-pdf', 'referti-pdf', false, 5242880, ARRAY['application/pdf'])
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['application/pdf'];

-- Leggono e cancellano solo ADMIN e DIRIGENTE, con la loro sessione. Nessuna
-- INSERT ne' UPDATE per ruoli client: carica solo la rotta del tablet, con la
-- chiave di servizio. Nessuna policy per TABLET.
DROP POLICY IF EXISTS "referti_pdf_admin_select" ON storage.objects;
CREATE POLICY "referti_pdf_admin_select" ON storage.objects
  FOR SELECT
  USING (
    bucket_id = 'referti-pdf'
    AND (auth.jwt() -> 'app_metadata' -> 'ruoli') ? 'ADMIN'
  );

DROP POLICY IF EXISTS "referti_pdf_dirigente_select" ON storage.objects;
CREATE POLICY "referti_pdf_dirigente_select" ON storage.objects
  FOR SELECT
  USING (
    bucket_id = 'referti-pdf'
    AND (auth.jwt() -> 'app_metadata' -> 'ruoli') ? 'DIRIGENTE'
  );

DROP POLICY IF EXISTS "referti_pdf_admin_delete" ON storage.objects;
CREATE POLICY "referti_pdf_admin_delete" ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'referti-pdf'
    AND (auth.jwt() -> 'app_metadata' -> 'ruoli') ? 'ADMIN'
  );

DROP POLICY IF EXISTS "referti_pdf_dirigente_delete" ON storage.objects;
CREATE POLICY "referti_pdf_dirigente_delete" ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'referti-pdf'
    AND (auth.jwt() -> 'app_metadata' -> 'ruoli') ? 'DIRIGENTE'
  );

ALTER TABLE "partite_torneo" ADD COLUMN "refertoPdfPercorso" TEXT;
ALTER TABLE "partite_torneo" ADD COLUMN "refertoPdfArchiviatoIl" TIMESTAMP(3);
ALTER TABLE "edizioni_torneo" ADD COLUMN "datiRefertoCancellatiIl" TIMESTAMP(3);

-- "Cancella le rose" (story 3.13) cancella ora anche backup e risultati dei set
-- dell'Edizione e la segna come "dati cancellati". Stessa firma, stesso
-- controllo ADMIN, stesso valore restituito (numero di rose cancellate). I file
-- nel bucket li cancella l'azione del sito con l'API di Storage.
CREATE OR REPLACE FUNCTION cancella_rose_edizione(edizione_id_param TEXT)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  ruoli JSONB := auth.jwt() -> 'app_metadata' -> 'ruoli';
  cancellate INT;
BEGIN
  IF auth.uid() IS NULL OR ruoli IS NULL OR NOT (ruoli ? 'ADMIN') THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  -- Per primo il flag: da qui in poi i tablet non scrivono per l'Edizione.
  UPDATE "edizioni_torneo"
  SET "datiRefertoCancellatiIl" = COALESCE("datiRefertoCancellatiIl", now())
  WHERE "id" = edizione_id_param;

  DELETE FROM "rose_squadra" r
  USING "squadre_torneo" s, "categorie_torneo" c
  WHERE r."squadraTorneoId" = s."id"
    AND s."categoriaTorneoId" = c."id"
    AND c."edizioneTorneoId" = edizione_id_param;

  GET DIAGNOSTICS cancellate = ROW_COUNT;

  DELETE FROM "backup_referto" b
  USING "partite_torneo" p
  WHERE b."partitaTorneoId" = p."id"
    AND p."edizioneTorneoId" = edizione_id_param;

  DELETE FROM "risultati_set_referto" rs
  USING "partite_torneo" p
  WHERE rs."partitaTorneoId" = p."id"
    AND p."edizioneTorneoId" = edizione_id_param;

  UPDATE "partite_torneo"
  SET "refertoPdfPercorso" = NULL, "refertoPdfArchiviatoIl" = NULL
  WHERE "edizioneTorneoId" = edizione_id_param
    AND ("refertoPdfPercorso" IS NOT NULL OR "refertoPdfArchiviatoIl" IS NOT NULL);

  RETURN cancellate;
END;
$$;

REVOKE EXECUTE ON FUNCTION cancella_rose_edizione(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION cancella_rose_edizione(TEXT) TO authenticated;
