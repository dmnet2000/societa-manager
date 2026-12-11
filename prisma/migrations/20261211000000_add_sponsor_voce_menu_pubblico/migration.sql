-- La pagina pubblica /sponsor (Story 16.5) non e' raggiungibile dal menu:
-- aggiunta la voce "Sponsor", posizionata subito prima di "Contatti".
-- Stesso approccio di 20260928010000_add_classifiche_voce_menu_pubblico
-- (ordine risolto via lookup, robusto a riordini fatti da /app/menu-pubblico),
-- piu' una guardia di idempotenza: se una voce con url '/sponsor' esiste gia'
-- (aggiunta a mano da un Admin) non si fa nulla.
-- Se "/contatti" manca, la voce degrada a fine elenco.
WITH pos AS (
  SELECT COALESCE(
    (SELECT "ordine" FROM "voci_menu_pubblico" WHERE "url" = '/contatti' ORDER BY "ordine" ASC LIMIT 1),
    (SELECT MAX("ordine") + 1 FROM "voci_menu_pubblico"),
    0
  ) AS ordine
  WHERE NOT EXISTS (SELECT 1 FROM "voci_menu_pubblico" WHERE "url" = '/sponsor')
),
shift AS (
  UPDATE "voci_menu_pubblico"
  SET "ordine" = "ordine" + 1
  WHERE "ordine" >= (SELECT ordine FROM pos)
  RETURNING 1
)
INSERT INTO "voci_menu_pubblico" ("id", "etichetta", "url", "ordine", "visibile", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, 'Sponsor', '/sponsor', pos.ordine, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM pos;
