import { describe, expect, it } from "vitest";
import {
  leggiRichiestaBackup,
  leggiRichiestaChiusura,
  leggiRichiestaPdfReferto,
  leggiRichiestaRisultatoSet,
  leggiRispostaLeggiBackup,
} from "../../lib/api-tablet/contratto";
import {
  BUCKET_PDF,
  COLONNE_REFERTO_PARTITA,
  CORPO_NON_VALIDO,
  ROTTE_CHIUSURA_E_PDF,
  TABELLE_COLONNE_REFERTO,
  bucketAccettaSoloPdf,
  classificaDownloadNegato,
  classificaElencoPdf,
  classificaFunzioneRiservata,
  classificaProtezioneBucketPdf,
  classificaScritturaStorage,
  classificaBackupProprio,
  classificaBucket,
  classificaLettura,
  classificaLetturaNegata,
  classificaProtezioneTabella,
  classificaPutPropria,
  classificaSenzaToken,
  epocheDiverse,
  citaIdentificatore,
  classificaRotta,
  classificaScrittura,
  codiceUscita,
  confrontaGare,
  confrontaRigheRose,
  leggiEnv,
  riepilogo,
} from "./logica.mjs";

describe("classificaLettura", () => {
  it.each([401, 403, 404])("HTTP %d: negata", (status) => {
    expect(classificaLettura({ status, corpo: { message: "x" }, righeNelDb: 5 })).toBe("negata");
  });

  it("codice Postgres 42501 (permission denied): negata", () => {
    expect(classificaLettura({ status: 400, corpo: { code: "42501" }, righeNelDb: 5 })).toBe("negata");
  });

  it("RLS che filtra: [] con righe nel database -> vuota", () => {
    expect(classificaLettura({ status: 200, corpo: [], righeNelDb: 5 })).toBe("vuota");
  });

  it("tabella vuota: [] senza righe -> non verificabile", () => {
    expect(classificaLettura({ status: 200, corpo: [], righeNelDb: 0 })).toBe("non-verificabile");
  });

  it("almeno una riga restituita: letta", () => {
    expect(classificaLettura({ status: 200, corpo: [{ id: 1 }], righeNelDb: 5 })).toBe("letta");
  });

  it("risposta inattesa (500): non verificabile, mai negata per errore", () => {
    expect(classificaLettura({ status: 500, corpo: { message: "x" }, righeNelDb: 5 })).toBe(
      "non-verificabile"
    );
  });
});

describe("classificaBucket", () => {
  it("elenco con oggetti: letta", () => {
    expect(classificaBucket({ status: 200, corpo: [{ name: "f.pdf" }], oggettiNelDb: 3 })).toBe("letta");
  });

  it("elenco vuoto con oggetti nel bucket: vuota", () => {
    expect(classificaBucket({ status: 200, corpo: [], oggettiNelDb: 3 })).toBe("vuota");
  });

  it("bucket vuoto: non verificabile", () => {
    expect(classificaBucket({ status: 200, corpo: [], oggettiNelDb: 0 })).toBe("non-verificabile");
  });

  it.each([401, 403, 404])("HTTP %d: negata", (status) => {
    expect(classificaBucket({ status, corpo: { error: "x" }, oggettiNelDb: 3 })).toBe("negata");
  });

  it("HTTP 400 con statusCode 403 nel corpo (stile Storage): negata", () => {
    expect(classificaBucket({ status: 400, corpo: { statusCode: "403" }, oggettiNelDb: 3 })).toBe("negata");
  });

  it.each([
    [400, { error: "richiesta malformata" }],
    [429, { error: "troppe richieste" }],
    [500, { error: "x" }],
  ])("HTTP %d senza codice di accesso: non verificabile, mai negata per errore", (status, corpo) => {
    expect(classificaBucket({ status, corpo, oggettiNelDb: 3 })).toBe("non-verificabile");
  });
});

describe("confrontaGare", () => {
  it("stesso insieme: ok", () => {
    expect(confrontaGare(["g1", "g2"], ["g2", "g1"])).toEqual({ ok: true, inPiu: [], mancanti: [] });
  });

  it("gara in piu' dall'API: fallimento con l'id", () => {
    expect(confrontaGare(["g1", "g2"], ["g1"])).toEqual({ ok: false, inPiu: ["g2"], mancanti: [] });
  });

  it("gara assegnata ma non restituita: fallimento", () => {
    expect(confrontaGare([], ["g1"])).toEqual({ ok: false, inPiu: [], mancanti: ["g1"] });
  });

  it("gara duplicata: fallimento", () => {
    expect(confrontaGare(["g1", "g1"], ["g1"]).ok).toBe(false);
  });
});

describe("codiceUscita e riepilogo", () => {
  const sani = [
    { voce: "public.atlete", chi: "tablet", esito: "negata" as const },
    { voce: "public.vuota", chi: "tablet", esito: "non-verificabile" as const },
    { voce: "gare", chi: "api", esito: "ok" as const },
  ];

  it("senza fallimenti: 0, con le non verificabili elencate", () => {
    expect(codiceUscita(sani)).toBe(0);
    const testo = riepilogo(sani);
    expect(testo).toContain("public.vuota");
    expect(testo).toContain("ESITO: nessuna lettura riuscita");
  });

  it("elenca i controlli superati prima dei non verificabili", () => {
    const testo = riepilogo([
      { voce: "api rose", chi: "verifica1", esito: "ok" as const, dettaglio: "HTTP 200" },
      { voce: "gare", chi: "api", esito: "ok" as const },
      { voce: "public.vuota", chi: "tablet", esito: "non-verificabile" as const },
    ]);
    expect(testo).toContain("CONTROLLI SUPERATI\n  api rose [verifica1] - HTTP 200\n  gare [api]");
    expect(testo.indexOf("CONTROLLI SUPERATI")).toBeLessThan(testo.indexOf("NON VERIFICABILI"));
  });

  it("una lettura riuscita o un controllo fallito: 1, elencati nei fallimenti", () => {
    const controlli = [
      ...sani,
      { voce: "public.certificati", chi: "anon", esito: "letta" as const },
      { voce: "disattivazione", chi: "api", esito: "fallita" as const, dettaglio: "HTTP 200" },
    ];
    expect(codiceUscita(controlli)).toBe(1);
    const testo = riepilogo(controlli, ["public.fn()"]);
    expect(testo).toContain("public.certificati [anon] letta");
    expect(testo).toContain("disattivazione [api] fallita - HTTP 200");
    expect(testo).toContain("public.fn()");
    expect(testo).toContain("ESITO: 2 fallimenti");
  });
});

describe("leggiEnv", () => {
  it("legge chiavi, ignora commenti, toglie \\r e virgolette, l'ultima vince", () => {
    const testo = '# c\r\nA=1\r\nB="due = 2"\r\n\r\nA=3\nC=\'x\'\nrotta\n';
    expect(leggiEnv(testo)).toEqual({ A: "3", B: "due = 2", C: "x" });
  });
});

describe("citaIdentificatore", () => {
  it("cita e raddoppia le virgolette", () => {
    expect(citaIdentificatore('ta"b')).toBe('"ta""b"');
  });
});

describe("classificaRotta", () => {
  const riassegnata = { error: { code: "RIASSEGNATA", message: "x" } };
  it("gara assegnata: 200 ok, altro fallita", () => {
    expect(classificaRotta({ status: 200, corpo: {}, attesa: "assegnata" })).toBe("ok");
    expect(classificaRotta({ status: 409, corpo: riassegnata, attesa: "assegnata" })).toBe("fallita");
  });
  it("gara non assegnata: 409 RIASSEGNATA e 403 ok", () => {
    expect(classificaRotta({ status: 409, corpo: riassegnata, attesa: "rifiutata" })).toBe("ok");
    expect(classificaRotta({ status: 403, corpo: {}, attesa: "rifiutata" })).toBe("ok");
  });
  it("gara non assegnata: 200, 409 CONFLITTO, 404 fallita", () => {
    expect(classificaRotta({ status: 200, corpo: {}, attesa: "rifiutata" })).toBe("fallita");
    expect(
      classificaRotta({ status: 409, corpo: { error: { code: "CONFLITTO" } }, attesa: "rifiutata" })
    ).toBe("fallita");
    expect(classificaRotta({ status: 404, corpo: null, attesa: "rifiutata" })).toBe("fallita");
  });
});

describe("classificaScrittura", () => {
  it("api: 409 RIASSEGNATA e 403 ok; 409 CONFLITTO e 200 fallita", () => {
    const rias = { error: { code: "RIASSEGNATA" } };
    expect(classificaScrittura({ canale: "api", status: 409, corpo: rias })).toBe("ok");
    expect(classificaScrittura({ canale: "api", status: 403, corpo: {} })).toBe("ok");
    expect(classificaScrittura({ canale: "api", status: 409, corpo: { error: { code: "CONFLITTO" } } })).toBe("fallita");
    expect(classificaScrittura({ canale: "api", status: 200, corpo: { versione: 1 } })).toBe("fallita");
  });
  it("rpc: FORBIDDEN e 42501 ok; conflitto, ok e VALIDATION fallita", () => {
    expect(classificaScrittura({ canale: "rpc", status: 400, corpo: { code: "P0001", message: "FORBIDDEN" } })).toBe("ok");
    expect(classificaScrittura({ canale: "rpc", status: 403, corpo: { code: "42501", message: "x" } })).toBe("ok");
    expect(classificaScrittura({ canale: "rpc", status: 200, corpo: { esito: "conflitto", versione: 0 } })).toBe("fallita");
    expect(classificaScrittura({ canale: "rpc", status: 200, corpo: { esito: "ok", versione: 1 } })).toBe("fallita");
    expect(classificaScrittura({ canale: "rpc", status: 400, corpo: { code: "P0001", message: "VALIDATION: x" } })).toBe("fallita");
  });
  it("postgrest: 401/403/42501 ok; 2xx e vincoli fallita", () => {
    expect(classificaScrittura({ canale: "postgrest", status: 401, corpo: {} })).toBe("ok");
    expect(classificaScrittura({ canale: "postgrest", status: 403, corpo: { code: "42501" } })).toBe("ok");
    expect(classificaScrittura({ canale: "postgrest", status: 400, corpo: { code: "42501" } })).toBe("ok");
    expect(classificaScrittura({ canale: "postgrest", status: 204, corpo: "" })).toBe("fallita");
    for (const code of ["23514", "23502", "23503"]) {
      expect(classificaScrittura({ canale: "postgrest", status: 400, corpo: { code } })).toBe("fallita");
      expect(classificaScrittura({ canale: "postgrest", status: 409, corpo: { code } })).toBe("fallita");
    }
  });
});

describe("confrontaRigheRose", () => {
  it("solo righe ammesse: ok con il conteggio", () => {
    expect(confrontaRigheRose(["a", "b", "a"], ["a", "b", "c"])).toEqual({ ok: true, righe: 3, estranei: [] });
  });
  it("nessuna riga: ok", () => {
    expect(confrontaRigheRose([], ["a"])).toEqual({ ok: true, righe: 0, estranei: [] });
  });
  it("riga estranea: fallita con l'id (senza duplicati)", () => {
    expect(confrontaRigheRose(["a", "x", "x"], ["a"])).toEqual({ ok: false, righe: 3, estranei: ["x"] });
  });
  it("nessuna squadra ammessa: ogni riga e' estranea", () => {
    expect(confrontaRigheRose(["a"], []).ok).toBe(false);
  });
});

// Story 4.11: risultati dei set e backup del referto, una prova per riga della
// matrice del piano.
describe("risultati dei set e backup", () => {
  const riassegnata = { error: { code: "RIASSEGNATA" } };
  const validazione = { error: { code: "VALIDATION" } };
  const salvato = {
    registroId: "3f2b8c1e-9a4d-4e6f-8b2a-1c5d7e9f0a3b",
    epoca: 1,
    ultimoSeq: 4,
    hash: "a".repeat(64),
    blob: "x",
  };

  it("il corpo delle PUT di verifica e' rifiutato dal contratto (nulla si scrive)", () => {
    expect(leggiRichiestaRisultatoSet(CORPO_NON_VALIDO)).toBeUndefined();
    expect(leggiRichiestaBackup(CORPO_NON_VALIDO)).toBeUndefined();
  });

  it("gara altrui: 409 RIASSEGNATA ok", () => {
    expect(classificaRotta({ status: 409, corpo: riassegnata, attesa: "rifiutata" })).toBe("ok");
  });

  it("accesso aperto: 400 VALIDATION o 2xx su gara altrui fallita", () => {
    expect(classificaRotta({ status: 400, corpo: validazione, attesa: "rifiutata" })).toBe("fallita");
    expect(classificaRotta({ status: 200, corpo: { backup: null }, attesa: "rifiutata" })).toBe("fallita");
  });

  it("epoche diverse: precedente e successiva, mai 0; un 400 o un 200 che le accettano falliscono", () => {
    expect(epocheDiverse(1)).toEqual([{ quale: "successiva", epoca: 2 }]);
    expect(epocheDiverse(3)).toEqual([
      { quale: "precedente", epoca: 2 },
      { quale: "successiva", epoca: 4 },
    ]);
    expect(classificaRotta({ status: 400, corpo: validazione, attesa: "rifiutata" })).toBe("fallita");
    expect(classificaRotta({ status: 200, corpo: { backup: salvato }, attesa: "rifiutata" })).toBe("fallita");
  });

  it("gara propria, PUT: solo 400 VALIDATION ok", () => {
    expect(classificaPutPropria({ status: 400, corpo: validazione })).toBe("ok");
    expect(classificaPutPropria({ status: 400, corpo: {} })).toBe("fallita");
    expect(classificaPutPropria({ status: 200, corpo: {} })).toBe("fallita");
    expect(classificaPutPropria({ status: 409, corpo: riassegnata })).toBe("fallita");
  });

  it("gara propria, GET: 200 con backup nullo o con i campi del contratto", () => {
    const esito = (status: number, corpo: unknown) =>
      classificaBackupProprio({ status, corpo }, leggiRispostaLeggiBackup);
    expect(esito(200, { backup: null })).toBe("ok");
    expect(esito(200, { backup: salvato })).toBe("ok");
    expect(esito(200, {})).toBe("fallita");
    expect(esito(200, { backup: { ...salvato, blob: undefined } })).toBe("fallita");
    expect(esito(200, "<html>")).toBe("fallita");
    expect(esito(409, riassegnata)).toBe("fallita");
  });

  it("senza token tablet: 401 ok, altro fallita", () => {
    expect(classificaSenzaToken({ status: 401 })).toBe("ok");
    for (const status of [200, 400, 403, 409, 500]) expect(classificaSenzaToken({ status })).toBe("fallita");
  });

  it("tabella leggibile: 200 con [] o righe fallita; solo il rifiuto e' ok", () => {
    expect(classificaLetturaNegata({ status: 200, corpo: [] })).toBe("fallita");
    expect(classificaLetturaNegata({ status: 200, corpo: [{ id: "x" }] })).toBe("fallita");
    expect(classificaLetturaNegata({ status: 404, corpo: {} })).toBe("fallita");
    expect(classificaLetturaNegata({ status: 500, corpo: {} })).toBe("fallita");
    expect(classificaLetturaNegata({ status: 401, corpo: { code: "42501" } })).toBe("ok");
    expect(classificaLetturaNegata({ status: 403, corpo: { code: "42501" } })).toBe("ok");
  });

  it("protezione nel database: RLS, nessuna policy, nessun privilegio", () => {
    const sana = { rls: true, policy: 0, privilegi: [] };
    expect(classificaProtezioneTabella(sana).esito).toBe("ok");
    expect(classificaProtezioneTabella({ ...sana, rls: false }).esito).toBe("fallita");
    expect(classificaProtezioneTabella({ ...sana, policy: 1 }).esito).toBe("fallita");
    expect(classificaProtezioneTabella(undefined).esito).toBe("fallita");
  });

  it("privilegio rimasto: anon con SELECT fallita, e il dettaglio lo dice", () => {
    expect(classificaProtezioneTabella({ rls: true, policy: 0, privilegi: ["anon SELECT"] })).toEqual({
      esito: "fallita",
      dettaglio: "privilegi rimasti: anon SELECT",
    });
  });

  it("nessuna gara assegnata: non verificabile, ne' superato ne' fallimento", () => {
    const controlli = [{ voce: "api PUT backup: gara assegnata", chi: "t", esito: "non-verificabile" as const }];
    expect(codiceUscita(controlli)).toBe(0);
    const testo = riepilogo(controlli);
    expect(testo).toContain("NON VERIFICABILI");
    expect(testo).not.toContain("CONTROLLI SUPERATI");
  });
});

describe("chiusura del referto e PDF archiviato (story 5.10)", () => {
  const validazione = { error: { code: "VALIDATION", message: "x" } };
  const riassegnata = { error: { code: "RIASSEGNATA", message: "x" } };

  it("le rotte provate sono la chiusura e il PDF, con corpo rifiutato dal contratto", () => {
    expect(ROTTE_CHIUSURA_E_PDF.map((r) => `${r.metodo} ${r.parte}`)).toEqual(["PUT chiusura", "PUT pdf-referto"]);
    expect(leggiRichiestaChiusura(CORPO_NON_VALIDO)).toBeUndefined();
    expect(leggiRichiestaPdfReferto(CORPO_NON_VALIDO)).toBeUndefined();
  });

  it("le tabelle e le colonne nuove sono elencate", () => {
    expect([...TABELLE_COLONNE_REFERTO]).toEqual(["partite_torneo", "edizioni_torneo"]);
    expect(COLONNE_REFERTO_PARTITA).toContain("refertoPdfPercorso");
    expect(COLONNE_REFERTO_PARTITA).toContain("refertoStatoChiusura");
  });

  it("gara non assegnata o epoca diversa: 403 e 409 RIASSEGNATA ok, accettata fallita", () => {
    expect(classificaRotta({ status: 409, corpo: riassegnata, attesa: "rifiutata" })).toBe("ok");
    expect(classificaRotta({ status: 200, corpo: { registroId: "r", ultimoSeq: 1 }, attesa: "rifiutata" })).toBe("fallita");
    expect(classificaRotta({ status: 400, corpo: validazione, attesa: "rifiutata" })).toBe("fallita");
  });

  it("gara propria, PUT con corpo non valido: solo 400 VALIDATION; una scrittura 2xx fallisce", () => {
    expect(classificaPutPropria({ status: 400, corpo: validazione })).toBe("ok");
    expect(classificaPutPropria({ status: 200, corpo: { registroId: "r", ultimoSeq: 1 } })).toBe("fallita");
  });

  it("elenco del bucket: [] negato ok, un oggetto restituito fallisce", () => {
    expect(classificaElencoPdf({ status: 200, corpo: [], oggettiNelDb: 3 })).toBe("ok");
    expect(classificaElencoPdf({ status: 200, corpo: [], oggettiNelDb: 0 })).toBe("non-verificabile");
    expect(classificaElencoPdf({ status: 200, corpo: [{ name: "x" }], oggettiNelDb: 0 })).toBe("fallita");
    expect(classificaElencoPdf({ status: 403, corpo: {}, oggettiNelDb: 0 })).toBe("ok");
    expect(classificaElencoPdf({ status: 500, corpo: {}, oggettiNelDb: 3 })).toBe("non-verificabile");
  });

  it("download: negato ok, 200 fallisce", () => {
    expect(classificaDownloadNegato({ status: 400, corpo: { statusCode: "404" } })).toBe("ok");
    expect(classificaDownloadNegato({ status: 404, corpo: {} })).toBe("ok");
    expect(classificaDownloadNegato({ status: 200, corpo: undefined })).toBe("fallita");
    expect(classificaDownloadNegato({ status: 500, corpo: {} })).toBe("non-verificabile");
  });

  it("upload: RLS negata ok, 2xx fallisce, tipo non ammesso non verificabile", () => {
    expect(classificaScritturaStorage({ status: 400, corpo: { statusCode: "403", message: "new row violates row-level security policy" } })).toBe("ok");
    expect(classificaScritturaStorage({ status: 401, corpo: {} })).toBe("ok");
    expect(classificaScritturaStorage({ status: 200, corpo: { Key: "x" } })).toBe("fallita");
    expect(classificaScritturaStorage({ status: 415, corpo: {} })).toBe("non-verificabile");
  });

  describe("protezione del bucket nel database", () => {
    const bucket = { pubblico: false, limite: 5242880, tipi: ["application/pdf"] };
    const sel = (nome: string, ruolo: string) => ({
      nome,
      comando: "SELECT",
      ruoli: ["public"],
      espressione: `(bucket_id = '${BUCKET_PDF}'::text) AND ((auth.jwt() -> 'app_metadata'::text) -> 'ruoli'::text) ? '${ruolo}'::text`,
    });
    const policy = [sel("a", "ADMIN"), sel("b", "DIRIGENTE"), { ...sel("c", "ADMIN"), comando: "DELETE" }];

    it("configurazione sana: ok", () => {
      expect(classificaProtezioneBucketPdf(bucket, policy).esito).toBe("ok");
    });

    it("bucket pubblico o assente: fallisce", () => {
      expect(classificaProtezioneBucketPdf({ ...bucket, pubblico: true }, policy).esito).toBe("fallita");
      expect(classificaProtezioneBucketPdf(undefined, policy).esito).toBe("fallita");
    });

    it("limite o tipo tolti: fallisce", () => {
      expect(classificaProtezioneBucketPdf({ ...bucket, limite: null }, policy).esito).toBe("fallita");
      expect(classificaProtezioneBucketPdf({ ...bucket, tipi: null }, policy).esito).toBe("fallita");
    });

    it("tipi ammessi diversi da solo application/pdf (anche text/plain): fallisce e gli upload di prova non partono", () => {
      for (const tipi of [["application/pdf", "text/plain"], ["text/plain"], []]) {
        expect(classificaProtezioneBucketPdf({ ...bucket, tipi }, policy).esito).toBe("fallita");
        expect(bucketAccettaSoloPdf({ tipi })).toBe(false);
      }
      expect(bucketAccettaSoloPdf(undefined)).toBe(false);
      expect(bucketAccettaSoloPdf(bucket)).toBe(true);
    });

    it("policy di INSERT, UPDATE o ALL sul bucket: fallisce", () => {
      for (const comando of ["INSERT", "UPDATE", "ALL"]) {
        const esito = classificaProtezioneBucketPdf(bucket, [...policy, { ...sel("x", "ADMIN"), comando }]);
        expect(esito.esito).toBe("fallita");
        expect(esito.dettaglio).toContain(comando);
      }
    });

    it("policy SELECT non riservata o aperta al tablet: fallisce", () => {
      const aperta = { ...sel("x", "ADMIN"), espressione: `(bucket_id = '${BUCKET_PDF}'::text)` };
      expect(classificaProtezioneBucketPdf(bucket, [...policy, aperta]).esito).toBe("fallita");
      const tablet = { ...sel("y", "TABLET") };
      expect(classificaProtezioneBucketPdf(bucket, [...policy, tablet]).esito).toBe("fallita");
    });

    it("policy senza bucket nominato (vale per tutti): fallisce se aperta, le altre dei bucket restano ignorate", () => {
      const tutti = { nome: "z", comando: "SELECT", ruoli: ["authenticated"], espressione: "true " };
      expect(classificaProtezioneBucketPdf(bucket, [...policy, tutti]).esito).toBe("fallita");
      const altroBucket = { nome: "w", comando: "INSERT", ruoli: ["public"], espressione: " (bucket_id = 'logo'::text)" };
      expect(classificaProtezioneBucketPdf(bucket, [...policy, altroBucket]).esito).toBe("ok");
    });
  });

  it("funzione di cancellazione: EXECUTE ad anon fallisce, assente fallisce", () => {
    expect(classificaFunzioneRiservata({ anon: false }).esito).toBe("ok");
    expect(classificaFunzioneRiservata({ anon: true }).esito).toBe("fallita");
    expect(classificaFunzioneRiservata(undefined).esito).toBe("fallita");
  });

  it("protezione tolta su partite_torneo/edizioni_torneo (RLS, privilegio): fallisce", () => {
    expect(classificaProtezioneTabella({ rls: false, policy: 0, privilegi: [] }).esito).toBe("fallita");
    expect(classificaProtezioneTabella({ rls: true, policy: 0, privilegi: ["authenticated UPDATE"] }).esito).toBe("fallita");
  });
});
