import { describe, expect, it } from "vitest";
import {
  CODICI_ERRORE,
  DOMINIO_TABLET,
  HEADER_VERSIONE_APP,
  emailDaNomeTablet,
  normalizzaNomeTablet,
  leggiErrore,
  leggiGare,
  leggiParametri,
  LUNGHEZZA_MASSIMA_BLOB_BACKUP,
  leggiRichiestaBackup,
  leggiRichiestaChiusura,
  leggiRispostaChiusura,
  leggiRichiestaRisultatoSet,
  leggiRispostaBackup,
  leggiRispostaLeggiBackup,
  leggiRichiestaSalvaRosa,
  leggiRispostaRisultatoSet,
  leggiRispostaSalvaRosa,
  leggiRose,
  leggiVersioneApp,
  DIMENSIONE_MASSIMA_PDF_REFERTO,
  LUNGHEZZA_MASSIMA_PDF_BASE64,
  leggiRichiestaPdfReferto,
  leggiRispostaPdfReferto,
} from "./contratto";

describe("contratto API del tablet", () => {
  it("espone il nome dell'header e i codici dello spine", () => {
    expect(HEADER_VERSIONE_APP).toBe("X-App-Versione");
    expect([...CODICI_ERRORE]).toEqual([
      "NON_AUTENTICATO",
      "FORBIDDEN",
      "RIASSEGNATA",
      "CONFLITTO",
      "GARA_CHIUSA",
      "APP_OBSOLETA",
      "VALIDATION",
      "INTERNAL",
    ]);
  });

  describe("leggiErrore", () => {
    it("legge la forma { error: { code, message } }", () => {
      expect(leggiErrore({ error: { code: "APP_OBSOLETA", message: "m" } })).toEqual({
        code: "APP_OBSOLETA",
        message: "m",
      });
    });

    it.each([
      [undefined],
      [null],
      ["testo"],
      [[]],
      [{}],
      [{ error: "x" }],
      [{ error: { code: "SCONOSCIUTO", message: "m" } }],
      [{ error: { code: "INTERNAL" } }],
      [{ error: { code: 1, message: "m" } }],
    ])("rifiuta %j", (corpo) => {
      expect(leggiErrore(corpo)).toBeUndefined();
    });
  });

  describe("leggiGare", () => {
    const GARA = {
      garaId: "p-1",
      epoca: 2,
      numero: 7,
      categoria: "Under 14",
      casa: "Squadra A",
      ospite: "Squadra B",
      data: "2027-09-04",
      ora: "15:30",
      luogo: "Palazzetto - Campo 1",
      chiusura: null,
    };

    it("legge l'elenco, anche vuoto", () => {
      expect(leggiGare({ gare: [] })).toEqual({ gare: [] });
      expect(leggiGare({ gare: [GARA] })).toEqual({ gare: [GARA] });
    });

    it("accetta una gara senza orario (data, ora e luogo null)", () => {
      const senzaSlot = { ...GARA, data: null, ora: null, luogo: null };
      expect(leggiGare({ gare: [senzaSlot] })).toEqual({ gare: [senzaSlot] });
    });

    it("accetta nomi vuoti (un dato vecchio non nasconde tutto l'elenco)", () => {
      const nomiVuoti = { ...GARA, categoria: "", casa: "", ospite: "", luogo: "" };
      expect(leggiGare({ gare: [nomiVuoti] })).toEqual({ gare: [nomiVuoti] });
    });

    it.each(["REGISTRATA", "CHIUSA_NON_REGISTRATA", "REGISTRATA_A_MANO"])(
      "accetta chiusura %s",
      (chiusura) => {
        expect(leggiGare({ gare: [{ ...GARA, chiusura }] })).toEqual({ gare: [{ ...GARA, chiusura }] });
      }
    );

    it("una gara senza il campo chiusura (copia locale vecchia) si legge con chiusura null", () => {
      const vecchia: Record<string, unknown> = { ...GARA };
      delete vecchia.chiusura;
      expect(leggiGare({ gare: [vecchia] })).toEqual({ gare: [GARA] });
    });

    it("tiene solo i campi del contratto", () => {
      expect(leggiGare({ gare: [{ ...GARA, extra: "x" }] })).toEqual({ gare: [GARA] });
    });

    it.each([[undefined], [null], [{}], [{ gare: "x" }], [{ gare: [1] }], [{ gare: [null] }]])(
      "rifiuta %j",
      (corpo) => {
        expect(leggiGare(corpo)).toBeUndefined();
      }
    );

    it.each([
      ["senza epoca", { ...GARA, epoca: undefined }],
      ["epoca 0", { ...GARA, epoca: 0 }],
      ["epoca non intera", { ...GARA, epoca: 1.5 }],
      ["epoca testo", { ...GARA, epoca: "1" }],
      ["numero mancante", { ...GARA, numero: undefined }],
      ["garaId vuoto", { ...GARA, garaId: "" }],
      ["casa non testo", { ...GARA, casa: 3 }],
      ["data assente invece di null", { ...GARA, data: undefined }],
      ["data vuota", { ...GARA, data: "" }],
      ["luogo non testo", { ...GARA, luogo: 1 }],
      ["chiusura sconosciuta", { ...GARA, chiusura: "ALTRO" }],
      ["chiusura non testo", { ...GARA, chiusura: 1 }],
    ])("rifiuta tutta la risposta con una gara malformata (%s)", (_nome, gara) => {
      expect(leggiGare({ gare: [GARA, gara] })).toBeUndefined();
    });
  });

  describe("leggiVersioneApp", () => {
    it.each([
      ["1", 1],
      ["2", 2],
      [" 12 ", 12],
    ])("%j -> %d", (valore, atteso) => {
      expect(leggiVersioneApp(valore)).toBe(atteso);
    });

    it.each([[null], [undefined], [""], ["abc"], ["0"], ["-1"], ["01"], ["1.5"], ["1e3"], ["99999999999999999999"]])(
      "%j -> undefined",
      (valore) => {
        expect(leggiVersioneApp(valore)).toBeUndefined();
      }
    );
  });

  describe("nome del tablet", () => {
    it("usa il dominio riservato .invalid", () => {
      expect(DOMINIO_TABLET).toBe("tablet.invalid");
    });

    it.each([
      [" Campo1 ", "campo1"],
      ["campo1", "campo1"],
      ["CAMPO-2", "campo-2"],
      ["abc", "abc"],
      ["c1-", "c1-"],
      ["a".repeat(30), "a".repeat(30)],
    ])("%j -> %j", (valore, atteso) => {
      expect(normalizzaNomeTablet(valore)).toBe(atteso);
      expect(emailDaNomeTablet(valore)).toBe(`${atteso}@tablet.invalid`);
    });

    it.each([
      [null],
      [undefined],
      [""],
      ["   "],
      ["1campo"],
      ["-campo"],
      ["c"],
      [" c "],
      ["ca"],
      ["c1"],
      ["campo 1"],
      ["càmpo"],
      ["campo_1"],
      ["campo1@tablet.invalid"],
      ["a".repeat(31)],
    ])("%j -> undefined", (valore) => {
      expect(normalizzaNomeTablet(valore)).toBeUndefined();
      expect(emailDaNomeTablet(valore)).toBeUndefined();
    });
  });
});

describe("leggiParametri", () => {
  const PARAMETRI = {
    versione: 1,
    setPerVincere: 2,
    puntiSet: 25,
    puntiSetDecisivo: 15,
    scartoMinimo: 2,
    cambiPerSet: 8,
    timeoutPerSet: 2,
    liberiMin: 1,
    liberiMax: 2,
    rosaMax: 14,
  };

  it("legge i parametri completi", () => {
    expect(leggiParametri({ parametri: PARAMETRI })).toEqual({ parametri: PARAMETRI });
  });

  it("accetta liberiMin uguale a liberiMax", () => {
    const p = { ...PARAMETRI, liberiMin: 2 };
    expect(leggiParametri({ parametri: p })).toEqual({ parametri: p });
  });

  it.each([
    ["corpo non oggetto", "x"],
    ["parametri assenti", {}],
    ["parametri null", { parametri: null }],
    ["campo mancante", { parametri: { ...PARAMETRI, rosaMax: undefined } }],
    ["decimale", { parametri: { ...PARAMETRI, puntiSet: 25.5 } }],
    ["testo", { parametri: { ...PARAMETRI, puntiSet: "25" } }],
    ["zero", { parametri: { ...PARAMETRI, scartoMinimo: 0 } }],
    ["negativo", { parametri: { ...PARAMETRI, cambiPerSet: -1 } }],
    ["liberiMin > liberiMax", { parametri: { ...PARAMETRI, liberiMin: 3, liberiMax: 2 } }],
  ])("rifiuta: %s", (_nome, corpo) => {
    expect(leggiParametri(corpo)).toBeUndefined();
  });
});

describe("contratto delle rose", () => {
  const ID = "123e4567-e89b-42d3-a456-426614174000";
  const giocatore = { numero: 7, nome: "Anna", cognome: "Rossi", capitano: false, libero: false };
  const richiesta = {
    versioneBase: 0,
    idModifica: ID,
    giocatori: [giocatore],
    tesserati: [{ ruolo: "A", nome: "Luca" }],
  };
  const rosa = {
    versione: 1,
    giocatori: [{ id: "g1", ...giocatore }],
    tesserati: [{ id: "t1", ruolo: "A", nome: "Luca" }],
  };

  it("leggiRichiestaSalvaRosa accetta una richiesta valida", () => {
    expect(leggiRichiestaSalvaRosa(richiesta)).toEqual(richiesta);
  });

  it.each([
    ["non oggetto", null],
    ["idModifica non UUID", { ...richiesta, idModifica: "x" }],
    ["versioneBase negativa", { ...richiesta, versioneBase: -1 }],
    ["versioneBase decimale", { ...richiesta, versioneBase: 1.5 }],
    ["numero 0", { ...richiesta, giocatori: [{ ...giocatore, numero: 0 }] }],
    ["numero 100", { ...richiesta, giocatori: [{ ...giocatore, numero: 100 }] }],
    ["nome vuoto", { ...richiesta, giocatori: [{ ...giocatore, nome: "" }] }],
    ["cognome di soli spazi", { ...richiesta, giocatori: [{ ...giocatore, cognome: "   " }] }],
    ["tesserato con nome di soli spazi", { ...richiesta, tesserati: [{ ruolo: "A", nome: " " }] }],
    ["nome troppo lungo", { ...richiesta, giocatori: [{ ...giocatore, nome: "a".repeat(61) }] }],
    ["libero non booleano", { ...richiesta, giocatori: [{ ...giocatore, libero: "si" }] }],
    ["ruolo sconosciuto", { ...richiesta, tesserati: [{ ruolo: "X", nome: "Luca" }] }],
    ["giocatori mancanti", { ...richiesta, giocatori: undefined }],
  ])("leggiRichiestaSalvaRosa rifiuta: %s", (_n, corpo) => {
    expect(leggiRichiestaSalvaRosa(corpo)).toBeUndefined();
  });

  it("leggiRose accetta e rifiuta", () => {
    expect(leggiRose({ casa: rosa, ospite: { versione: 0, giocatori: [], tesserati: [] } })).toBeDefined();
    expect(leggiRose({ casa: rosa })).toBeUndefined();
    expect(leggiRose({ casa: { ...rosa, giocatori: [{ ...giocatore }] }, ospite: rosa })).toBeUndefined();
  });

  it("leggiRispostaSalvaRosa", () => {
    expect(leggiRispostaSalvaRosa({ versione: 3 })).toEqual({ versione: 3 });
    expect(leggiRispostaSalvaRosa({ versione: -1 })).toBeUndefined();
    expect(leggiRispostaSalvaRosa({})).toBeUndefined();
  });

  describe("risultato del set", () => {
    const valida = {
      registroId: "123e4567-e89b-42d3-a456-426614174000",
      casa: 25,
      ospite: 23,
      seqFinale: 120,
    };

    it("leggiRichiestaRisultatoSet accetta una richiesta valida e i limiti", () => {
      expect(leggiRichiestaRisultatoSet(valida)).toEqual(valida);
      expect(leggiRichiestaRisultatoSet({ ...valida, casa: 0, ospite: 99, seqFinale: 1 })).toBeDefined();
    });

    it.each([
      ["registroId non UUID", { ...valida, registroId: "x" }],
      ["casa negativa", { ...valida, casa: -1 }],
      ["ospite oltre 99", { ...valida, ospite: 100 }],
      ["casa non intera", { ...valida, casa: 1.5 }],
      ["seqFinale 0", { ...valida, seqFinale: 0 }],
      ["seqFinale testo", { ...valida, seqFinale: "3" }],
      ["campo mancante", { registroId: valida.registroId, casa: 1, ospite: 2 }],
      ["non oggetto", null],
    ])("leggiRichiestaRisultatoSet rifiuta: %s", (_nome, corpo) => {
      expect(leggiRichiestaRisultatoSet(corpo)).toBeUndefined();
    });

    it("leggiRispostaRisultatoSet legge la riga salvata e rifiuta il resto", () => {
      const riga = { numeroSet: 1, casa: 25, ospite: 23, seqFinale: 120 };
      expect(leggiRispostaRisultatoSet(riga)).toEqual(riga);
      expect(leggiRispostaRisultatoSet({ ...riga, numeroSet: 6 })).toBeUndefined();
      expect(leggiRispostaRisultatoSet({ ...riga, numeroSet: 0 })).toBeUndefined();
      expect(leggiRispostaRisultatoSet({ ...riga, casa: -1 })).toBeUndefined();
      expect(leggiRispostaRisultatoSet({})).toBeUndefined();
    });
  });

  describe("backup del registro", () => {
    const valida = {
      registroId: "123e4567-e89b-42d3-a456-426614174000",
      ultimoSeq: 42,
      hash: "a".repeat(64),
      blob: "{}",
    };

    it("leggiRichiestaBackup accetta una richiesta valida e il blob al limite", () => {
      expect(leggiRichiestaBackup(valida)).toEqual(valida);
      expect(leggiRichiestaBackup({ ...valida, blob: "x".repeat(LUNGHEZZA_MASSIMA_BLOB_BACKUP) })).toBeDefined();
    });

    it.each([
      ["registroId non UUID", { ...valida, registroId: "x" }],
      ["ultimoSeq 0", { ...valida, ultimoSeq: 0 }],
      ["ultimoSeq non intero", { ...valida, ultimoSeq: 1.5 }],
      ["ultimoSeq testo", { ...valida, ultimoSeq: "3" }],
      ["hash corto", { ...valida, hash: "a".repeat(63) }],
      ["hash maiuscolo", { ...valida, hash: "A".repeat(64) }],
      ["blob vuoto", { ...valida, blob: "" }],
      ["blob oltre il limite", { ...valida, blob: "x".repeat(LUNGHEZZA_MASSIMA_BLOB_BACKUP + 1) }],
      ["blob non stringa", { ...valida, blob: {} }],
      ["campo mancante", { registroId: valida.registroId, ultimoSeq: 1, hash: valida.hash }],
      ["non oggetto", null],
    ])("leggiRichiestaBackup rifiuta: %s", (_nome, corpo) => {
      expect(leggiRichiestaBackup(corpo)).toBeUndefined();
    });

    it("leggiRispostaBackup legge il backup salvato e rifiuta il resto", () => {
      const riga = { registroId: valida.registroId, ultimoSeq: 7 };
      expect(leggiRispostaBackup(riga)).toEqual(riga);
      expect(leggiRispostaBackup({ ...riga, ultimoSeq: 0 })).toBeUndefined();
      expect(leggiRispostaBackup({ ...riga, registroId: "x" })).toBeUndefined();
      expect(leggiRispostaBackup({})).toBeUndefined();
    });

    it("leggiRispostaLeggiBackup legge backup e null, rifiuta il resto", () => {
      const backup = { ...valida, epoca: 2 };
      expect(leggiRispostaLeggiBackup({ backup })).toEqual({ backup });
      expect(leggiRispostaLeggiBackup({ backup: null })).toEqual({ backup: null });
      expect(leggiRispostaLeggiBackup({})).toBeUndefined();
      expect(leggiRispostaLeggiBackup({ backup: { ...backup, epoca: -1 } })).toBeUndefined();
      expect(leggiRispostaLeggiBackup({ backup: { ...backup, hash: "x" } })).toBeUndefined();
      expect(leggiRispostaLeggiBackup({ backup: { ...backup, ultimoSeq: 0 } })).toBeUndefined();
    });
  });
});

describe("chiusura (story 5.2)", () => {
  const REGISTRO = "123e4567-e89b-42d3-a456-426614174000";
  const SET = { casa: 25, ospite: 20 };
  const CORPO = { registroId: REGISTRO, ultimoSeq: 90, set: [SET, { casa: 25, ospite: 23 }], refertista: "Anna" };

  it("legge la richiesta, con il refertista senza spazi ai bordi e i set nell'ordine", () => {
    expect(leggiRichiestaChiusura({ ...CORPO, refertista: "  Anna  " })).toEqual(CORPO);
    expect(leggiRichiestaChiusura({ ...CORPO, set: Array(5).fill(SET) })?.set).toHaveLength(5);
    expect(leggiRichiestaChiusura({ ...CORPO, refertista: "x".repeat(100) })).toBeDefined();
  });

  it.each([
    ["registroId", { registroId: "x" }],
    ["ultimoSeq", { ultimoSeq: 0 }],
    ["un solo set", { set: [SET] }],
    ["sei set", { set: Array(6).fill(SET) }],
    ["set non valido", { set: [SET, { casa: -1, ospite: 3 }] }],
    ["set assenti", { set: undefined }],
    ["refertista vuoto", { refertista: "   " }],
    ["refertista lungo", { refertista: "x".repeat(101) }],
    ["refertista assente", { refertista: undefined }],
  ])("rifiuta %s", (_caso, campi) => {
    expect(leggiRichiestaChiusura({ ...CORPO, ...campi })).toBeUndefined();
  });

  it("legge la risposta", () => {
    expect(leggiRispostaChiusura({ registroId: REGISTRO, ultimoSeq: 3 })).toEqual({
      registroId: REGISTRO,
      ultimoSeq: 3,
    });
    expect(leggiRispostaChiusura({ registroId: REGISTRO })).toBeUndefined();
  });
});

describe("PDF del referto (story 5.7)", () => {
  const REGISTRO_PDF = "123e4567-e89b-42d3-a456-426614174000";
  const PDF = btoa("%PDF-1.7\nfinto\n%%EOF\n");
  const CORPO_PDF = { registroId: REGISTRO_PDF, ultimoSeq: 90, hash: "a".repeat(64), pdf: PDF };

  it("limiti: 5 MiB di byte e il base64 corrispondente", () => {
    expect(DIMENSIONE_MASSIMA_PDF_REFERTO).toBe(5 * 1024 * 1024);
    expect(LUNGHEZZA_MASSIMA_PDF_BASE64).toBe(6990508);
  });

  it("legge la richiesta, senza campi in piu'", () => {
    expect(leggiRichiestaPdfReferto({ ...CORPO_PDF, altro: 1 })).toEqual(CORPO_PDF);
  });

  it.each([
    ["registroId", { registroId: "x" }],
    ["ultimoSeq", { ultimoSeq: 0 }],
    ["hash maiuscolo", { hash: "A".repeat(64) }],
    ["hash corto", { hash: "a" }],
    ["pdf assente", { pdf: undefined }],
    ["pdf vuoto", { pdf: "" }],
    ["non un PDF", { pdf: btoa("ciao mondo!!") }],
    ["lunghezza non multipla di 4", { pdf: `${PDF}A` }],
    ["caratteri fuori dal base64", { pdf: `JVBERi0!${PDF.slice(8)}` }],
    ["base64 url", { pdf: `JVBERi0_${PDF.slice(8)}` }],
    ["spazi", { pdf: `JVBERi0 ${PDF.slice(8)}` }],
    ["troppo lungo", { pdf: `JVBERi0${"A".repeat(LUNGHEZZA_MASSIMA_PDF_BASE64 - 3)}` }],
  ])("rifiuta %s", (_caso, campi) => {
    expect(leggiRichiestaPdfReferto({ ...CORPO_PDF, ...campi })).toBeUndefined();
  });

  it("accetta la lunghezza massima", () => {
    const pdf = `JVBERi0${"A".repeat(LUNGHEZZA_MASSIMA_PDF_BASE64 - 7)}`;
    expect(leggiRichiestaPdfReferto({ ...CORPO_PDF, pdf })).toBeDefined();
  });

  it("corpo non oggetto", () => {
    expect(leggiRichiestaPdfReferto(null)).toBeUndefined();
    expect(leggiRispostaPdfReferto([])).toBeUndefined();
  });

  it("legge la risposta", () => {
    expect(leggiRispostaPdfReferto({ registroId: REGISTRO_PDF, ultimoSeq: 3 })).toEqual({
      registroId: REGISTRO_PDF,
      ultimoSeq: 3,
    });
    expect(leggiRispostaPdfReferto({ registroId: REGISTRO_PDF })).toBeUndefined();
    expect(leggiRispostaPdfReferto({ registroId: "x", ultimoSeq: 3 })).toBeUndefined();
  });
});
