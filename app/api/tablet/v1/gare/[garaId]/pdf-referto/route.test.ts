import { afterEach, describe, expect, it, vi, beforeEach } from "vitest";
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import {
  HEADER_VERSIONE_APP,
  LUNGHEZZA_MASSIMA_PDF_BASE64,
  leggiRichiestaPdfReferto,
} from "@/lib/api-tablet/contratto";

// Story 5.7: la rotta con contratto, preambolo e modulo dello Storage veri;
// finti l'autorizzazione, il database delle partite, il client di servizio e
// la rivalidazione.
vi.mock("server-only", () => ({}));

const autorizzaMock = vi.fn();
const revalidatePathMock = vi.fn();
const uploadMock = vi.fn();
const removeMock = vi.fn();
const fromMock = vi.fn(() => ({ upload: uploadMock, remove: removeMock }));
const torneo = vi.hoisted(() => ({
  trovaGaraPerPdfReferto: vi.fn(),
  segnaPdfArchiviato: vi.fn(),
}));

const pulisciMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/referto-in-corso", () => ({ pulisciRefertoInCorso: pulisciMock }));
vi.mock("@/lib/api-tablet/gare-tablet", () => ({ autorizzaGaraTablet: autorizzaMock }));
vi.mock("@/lib/torneo", () => torneo);
vi.mock("@/lib/auth-admin/client", () => ({
  createAdminClient: () => ({ storage: { from: fromMock } }),
}));
vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));

const { PUT } = await import("./route");

const REGISTRO = "123e4567-e89b-42d3-a456-426614174000";
const ALTRO = "223e4567-e89b-42d3-a456-426614174000";
const BYTE = Buffer.from("%PDF-1.7\nSEGRETO-NOME-MINORE\n%%EOF\n", "latin1");
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
const corpoPer = (b: Buffer) => ({
  registroId: REGISTRO,
  ultimoSeq: 90,
  hash: sha(b),
  pdf: b.toString("base64"),
});
const CORPO = corpoPer(BYTE);

type Gara = {
  numero: number;
  edizioneTorneoId: string;
  refertoRegistroId: string | null;
  refertoUltimoSeq: number | null;
  refertoStatoChiusura: string | null;
  refertoPdfPercorso: string | null;
  refertoPdfArchiviatoIl: Date | null;
  edizioneTorneo: { datiRefertoCancellatiIl: Date | null };
};

let gara: Gara | null;
const garaChiusa = (altro: Partial<Gara> = {}): Gara => ({
  numero: 7,
  edizioneTorneoId: "e-1",
  refertoRegistroId: REGISTRO,
  refertoUltimoSeq: 90,
  refertoStatoChiusura: "REGISTRATA",
  refertoPdfPercorso: null,
  refertoPdfArchiviatoIl: null,
  edizioneTorneo: { datiRefertoCancellatiIl: null },
  ...altro,
});

function richiesta(opzioni: { query?: string; corpo?: unknown; testo?: string; header?: Record<string, string> } = {}) {
  const { query = "?epoca=2", corpo = CORPO, testo, header = {} } = opzioni;
  return new Request(`https://example.test/api/tablet/v1/gare/p-1/pdf-referto${query}`, {
    method: "PUT",
    headers: {
      authorization: "Bearer a.b.c",
      [HEADER_VERSIONE_APP]: "1",
      "content-type": "application/json",
      ...header,
    },
    body: testo ?? JSON.stringify(corpo),
  });
}
const invia = (request: Request) => PUT(request, { params: Promise.resolve({ garaId: "p-1" }) });
const chiama = (opzioni: Parameters<typeof richiesta>[0] = {}) => invia(richiesta(opzioni));

async function esito(risposta: Response) {
  const corpo = await risposta.json();
  return { status: risposta.status, codice: corpo.error?.code, messaggio: corpo.error?.message };
}

let spie: ReturnType<typeof vi.spyOn>[] = [];

beforeEach(() => {
  vi.resetAllMocks();
  fromMock.mockImplementation(() => ({ upload: uploadMock, remove: removeMock }));
  gara = garaChiusa();
  autorizzaMock.mockResolvedValue({ ok: true });
  pulisciMock.mockResolvedValue({ backup: 1, set: 2 });
  uploadMock.mockResolvedValue({ error: null });
  removeMock.mockResolvedValue({ data: [], error: null });
  torneo.trovaGaraPerPdfReferto.mockImplementation(async () => (gara ? structuredClone(gara) : null));
  torneo.segnaPdfArchiviato.mockImplementation(async (_id, registroId, ultimoSeq, percorso) => {
    if (
      !gara ||
      gara.refertoRegistroId !== registroId ||
      gara.refertoUltimoSeq !== ultimoSeq ||
      gara.refertoPdfPercorso !== null ||
      gara.edizioneTorneo.datiRefertoCancellatiIl !== null
    ) {
      return { count: 0 };
    }
    gara.refertoPdfPercorso = percorso;
    gara.refertoPdfArchiviatoIl = new Date();
    return { count: 1 };
  });
  spie = (["log", "info", "warn", "error", "debug"] as const).map((m) =>
    vi.spyOn(console, m).mockImplementation(() => {})
  );
});

afterEach(() => {
  for (const spia of spie) spia.mockRestore();
});

function nullaScritto() {
  expect(uploadMock).not.toHaveBeenCalled();
  expect(torneo.segnaPdfArchiviato).not.toHaveBeenCalled();
  expect(revalidatePathMock).not.toHaveBeenCalled();
}

describe("PUT /api/tablet/v1/gare/{garaId}/pdf-referto", () => {
  it.each(["REGISTRATA", "CHIUSA_NON_REGISTRATA", "REGISTRATA_A_MANO"])(
    "gara %s, primo invio: oggetto nel bucket, percorso e data sulla gara, 200",
    async (stato) => {
      gara = garaChiusa({ refertoStatoChiusura: stato });
      const risposta = await chiama();
      expect(risposta.status).toBe(200);
      expect(await risposta.json()).toEqual({ registroId: REGISTRO, ultimoSeq: 90 });
      expect(risposta.headers.get("cache-control")).toBe("no-store");
      expect(fromMock).toHaveBeenCalledWith("referti-pdf");
      expect(uploadMock).toHaveBeenCalledTimes(1);
      const [percorso, byte, opzioni] = uploadMock.mock.calls[0]!;
      expect(percorso).toBe("e-1/p-1.pdf");
      expect(Buffer.from(byte).equals(BYTE)).toBe(true);
      expect(opzioni).toEqual({ contentType: "application/pdf", upsert: true });
      expect(torneo.segnaPdfArchiviato).toHaveBeenCalledWith("p-1", REGISTRO, 90, "e-1/p-1.pdf");
      expect(gara!.refertoPdfArchiviatoIl).toBeInstanceOf(Date);
      expect(revalidatePathMock).toHaveBeenCalledWith("/app/torneo/e-1/tablet");
    }
  );

  it("risposta persa: la ripetizione da' 200 senza un secondo upload", async () => {
    expect((await chiama()).status).toBe(200);
    expect((await chiama()).status).toBe(200);
    expect(uploadMock).toHaveBeenCalledTimes(1);
  });

  it("PDF con byte diversi per lo stesso marcatore: 200, vince il primo", async () => {
    expect((await chiama()).status).toBe(200);
    const altro = Buffer.from("%PDF-1.7\naltra impaginazione\n%%EOF\n", "latin1");
    expect((await chiama({ corpo: corpoPer(altro) })).status).toBe(200);
    expect(uploadMock).toHaveBeenCalledTimes(1);
  });

  it("gia' archiviato anche se l'Edizione risulta poi cancellata: 200 senza upload", async () => {
    gara = garaChiusa({ refertoPdfPercorso: "e-1/p-1.pdf", edizioneTorneo: { datiRefertoCancellatiIl: new Date() } });
    expect((await chiama()).status).toBe(200);
    nullaScritto();
  });

  it("gara non chiusa sul server: 409 CONFLITTO", async () => {
    gara = garaChiusa({ refertoRegistroId: null, refertoUltimoSeq: null, refertoStatoChiusura: null });
    expect(await esito(await chiama())).toEqual({
      status: 409,
      codice: "CONFLITTO",
      messaggio: "La gara non è ancora chiusa sul server.",
    });
    nullaScritto();
  });

  it.each([
    ["altro registro", { registroId: ALTRO }],
    ["altro seq", { ultimoSeq: 91 }],
  ])("%s: 409 GARA_CHIUSA, nulla scritto", async (_caso, campi) => {
    expect(await esito(await chiama({ corpo: { ...CORPO, ...campi } }))).toMatchObject({
      status: 409,
      codice: "GARA_CHIUSA",
    });
    nullaScritto();
  });

  it("Edizione con dati cancellati: 409 GARA_CHIUSA, nessun upload", async () => {
    gara = garaChiusa({ edizioneTorneo: { datiRefertoCancellatiIl: new Date() } });
    expect(await esito(await chiama())).toEqual({
      status: 409,
      codice: "GARA_CHIUSA",
      messaggio: "I dati del referto di questa edizione sono stati cancellati.",
    });
    nullaScritto();
  });

  it("cancellazione durante l'upload: oggetto rimosso, 409 GARA_CHIUSA", async () => {
    uploadMock.mockImplementation(async () => {
      gara!.edizioneTorneo.datiRefertoCancellatiIl = new Date();
      return { error: null };
    });
    expect(await esito(await chiama())).toMatchObject({ status: 409, codice: "GARA_CHIUSA" });
    expect(removeMock).toHaveBeenCalledWith(["e-1/p-1.pdf"]);
    expect(gara!.refertoPdfPercorso).toBeNull();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("cancellazione durante l'upload e rimozione fallita: resta 409, log senza dettagli", async () => {
    uploadMock.mockImplementation(async () => {
      gara!.edizioneTorneo.datiRefertoCancellatiIl = new Date();
      return { error: null };
    });
    removeMock.mockResolvedValue({ data: null, error: { message: "giu'" } });
    expect((await chiama()).status).toBe(409);
    expect(console.error).toHaveBeenCalledWith("api-tablet motivo=PDF_REFERTO_RIMOZIONE");
  });

  it("un'altra richiesta archivia durante l'upload: 200, l'oggetto non si rimuove", async () => {
    uploadMock.mockImplementation(async () => {
      gara!.refertoPdfPercorso = "e-1/p-1.pdf";
      return { error: null };
    });
    expect((await chiama()).status).toBe(200);
    expect(removeMock).not.toHaveBeenCalled();
  });

  it("count 0 senza un motivo noto: 500", async () => {
    torneo.segnaPdfArchiviato.mockResolvedValue({ count: 0 });
    expect(await esito(await chiama())).toMatchObject({ status: 500, codice: "INTERNAL" });
    expect(removeMock).not.toHaveBeenCalled();
  });

  it("Storage giu': 500 INTERNAL e nessuna scrittura nel database", async () => {
    uploadMock.mockResolvedValue({ error: { message: "giu'" } });
    expect(await esito(await chiama())).toMatchObject({ status: 500, codice: "INTERNAL" });
    expect(torneo.segnaPdfArchiviato).not.toHaveBeenCalled();
    expect(gara!.refertoPdfPercorso).toBeNull();
  });

  describe("pulizia (story 5.8)", () => {
    it.each(["REGISTRATA", "CHIUSA_NON_REGISTRATA"])(
      "gara %s: chiamata dopo l'archiviazione (decide l'SQL)",
      async (stato) => {
        gara = garaChiusa({ refertoStatoChiusura: stato });
        pulisciMock.mockImplementation(async () => {
          expect(gara!.refertoPdfPercorso).toBe("e-1/p-1.pdf");
          return { backup: 0, set: 0 };
        });
        expect((await chiama()).status).toBe(200);
        expect(pulisciMock).toHaveBeenCalledTimes(1);
        expect(pulisciMock).toHaveBeenCalledWith("p-1");
      }
    );

    it("gia' archiviato prima della scrittura: chiamata, nessun upload", async () => {
      gara = garaChiusa({ refertoPdfPercorso: "e-1/p-1.pdf", refertoPdfArchiviatoIl: new Date() });
      expect((await chiama()).status).toBe(200);
      expect(pulisciMock).toHaveBeenCalledWith("p-1");
      nullaScritto();
    });

    it("gia' archiviato dopo count 0: chiamata", async () => {
      uploadMock.mockImplementation(async () => {
        gara!.refertoPdfPercorso = "e-1/p-1.pdf";
        return { error: null };
      });
      expect((await chiama()).status).toBe(200);
      expect(pulisciMock).toHaveBeenCalledTimes(1);
    });

    it.each([
      ["non valido", { corpo: { ...CORPO, hash: "0".repeat(64) } }, 400],
      ["altro registro", { corpo: { ...CORPO, registroId: ALTRO } }, 409],
    ])("rifiuto (%s): non chiamata", async (_caso, opzioni, status) => {
      expect((await chiama(opzioni)).status).toBe(status);
      expect(pulisciMock).not.toHaveBeenCalled();
    });

    it("Edizione cancellata durante l'upload: non chiamata", async () => {
      uploadMock.mockImplementation(async () => {
        gara!.edizioneTorneo.datiRefertoCancellatiIl = new Date();
        return { error: null };
      });
      expect((await chiama()).status).toBe(409);
      expect(pulisciMock).not.toHaveBeenCalled();
    });

    it("se la pulizia fallisce: 500 INTERNAL, il PDF resta; il nuovo tentativo pulisce e da' 200", async () => {
      pulisciMock.mockRejectedValueOnce(new Error("SEGRETO-NOME-MINORE"));
      expect(await esito(await chiama())).toMatchObject({ status: 500, codice: "INTERNAL" });
      expect(console.error).toHaveBeenCalledWith("api-tablet INTERNAL motivo=PULIZIA_REFERTO");
      expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("SEGRETO");
      expect(removeMock).not.toHaveBeenCalled();
      expect(gara!.refertoPdfPercorso).toBe("e-1/p-1.pdf");
      expect((await chiama()).status).toBe(200);
      expect(pulisciMock).toHaveBeenCalledTimes(2);
      expect(uploadMock).toHaveBeenCalledTimes(1);
    });
  });

  it("Content-Length oltre il limite: 400 senza leggere il corpo", async () => {
    const request = richiesta({ header: { "content-length": String(LUNGHEZZA_MASSIMA_PDF_BASE64 + 1025) } });
    expect(await esito(await invia(request))).toEqual({
      status: 400,
      codice: "VALIDATION",
      messaggio: "PDF troppo grande.",
    });
    expect(request.bodyUsed).toBe(false);
    expect(torneo.trovaGaraPerPdfReferto).not.toHaveBeenCalled();
  });

  describe.each([
    ["senza Content-Length", undefined],
    ["Content-Length non numerico", "abc"],
    ["Content-Length vuoto", ""],
    ["Content-Length falso, piu' piccolo del corpo", "10"],
  ])("%s", (_caso, lunghezza) => {
    function aBlocchi(sorgente: UnderlyingDefaultSource<Uint8Array>) {
      return new Request("https://example.test/api/tablet/v1/gare/p-1/pdf-referto?epoca=2", {
        method: "PUT",
        headers: {
          authorization: "Bearer a.b.c",
          [HEADER_VERSIONE_APP]: "1",
          ...(lunghezza === undefined ? {} : { "content-length": lunghezza }),
        },
        body: new ReadableStream(sorgente),
        duplex: "half",
      } as RequestInit);
    }

    it("un corpo oltre il limite si smette di leggere: 400, nulla scritto", async () => {
      // Sorgente senza fine: il test finisce solo se la rotta smette di leggere.
      let prodotti = 0;
      let annullato = false;
      const blocco = new Uint8Array(256 * 1024).fill(0x20);
      const request = aBlocchi({
        pull(controllo) {
          prodotti += blocco.byteLength;
          controllo.enqueue(blocco);
        },
        cancel() {
          annullato = true;
        },
      });
      expect(await esito(await invia(request))).toEqual({
        status: 400,
        codice: "VALIDATION",
        messaggio: "PDF troppo grande.",
      });
      expect(prodotti).toBeLessThan(LUNGHEZZA_MASSIMA_PDF_BASE64 + 1024 * 1024);
      expect(annullato).toBe(true);
      nullaScritto();
    });

    it("un PDF valido arrivato in piu' blocchi si archivia", async () => {
      const byteCorpo = new TextEncoder().encode(JSON.stringify(CORPO));
      const request = aBlocchi({
        start(controllo) {
          for (let i = 0; i < byteCorpo.length; i += 7) controllo.enqueue(byteCorpo.slice(i, i + 7));
          controllo.close();
        },
      });
      expect((await invia(request)).status).toBe(200);
      expect(uploadMock).toHaveBeenCalledTimes(1);
    });
  });

  it.each([
    ["JSON rotto", { testo: "{rotto" }],
    ["non un PDF", { corpo: corpoPer(Buffer.from("ciao, non sono un pdf %%EOF")) }],
    ["base64 rovinato", { corpo: { ...CORPO, pdf: `${CORPO.pdf.slice(0, 12)}!!!!${CORPO.pdf.slice(16)}` } }],
    ["hash diverso", { corpo: { ...CORPO, hash: "0".repeat(64) } }],
    ["senza %%EOF", { corpo: corpoPer(Buffer.from("%PDF-1.7\ntroncato", "latin1")) }],
    [
      "%%EOF prima degli ultimi 1024 byte",
      { corpo: corpoPer(Buffer.from(`%PDF-1.7\n%%EOF\n${"x".repeat(2000)}`, "latin1")) },
    ],
    [
      "oltre i 5 MiB dopo la decodifica",
      {
        corpo: corpoPer(
          Buffer.concat([Buffer.from("%PDF-"), Buffer.alloc(5 * 1024 * 1024 - 8), Buffer.from("%%EOF")])
        ),
      },
    ],
  ])("%s: 400 VALIDATION, nulla scritto", async (_caso, opzioni) => {
    expect(await esito(await chiama(opzioni))).toEqual({
      status: 400,
      codice: "VALIDATION",
      messaggio: "Dati del PDF non validi.",
    });
    expect(torneo.trovaGaraPerPdfReferto).not.toHaveBeenCalled();
    nullaScritto();
  });

  // 5242880 e 5242881 byte hanno la stessa lunghezza in base64: il contratto li
  // lascia passare entrambi, e il secondo lo ferma solo il controllo dopo la decodifica.
  it.each([
    [5 * 1024 * 1024, 200],
    [5 * 1024 * 1024 + 1, 400],
  ])("PDF di %i byte: %i, deciso dopo la decodifica", async (lunghezza, status) => {
    const byte = Buffer.alloc(lunghezza, 0x20);
    byte.write("%PDF-", 0, "latin1");
    byte.write("%%EOF", lunghezza - 5, "latin1");
    const corpo = corpoPer(byte);
    expect(corpo.pdf.length).toBe(LUNGHEZZA_MASSIMA_PDF_BASE64);
    expect(leggiRichiestaPdfReferto(corpo)).toBeDefined();
    const risposta = await chiama({ corpo });
    expect(risposta.status).toBe(status);
    expect(uploadMock).toHaveBeenCalledTimes(status === 200 ? 1 : 0);
  });

  it.each([
    ["tablet altrui o epoca vecchia", "RIASSEGNATA", 409],
    ["tablet disattivato", "NON_AUTENTICATO", 401],
  ])("%s: il corpo non si legge", async (_caso, code, status) => {
    autorizzaMock.mockResolvedValue({
      ok: false,
      risposta: NextResponse.json({ error: { code, message: "x" } }, { status }),
    });
    const request = richiesta();
    expect(await esito(await invia(request))).toMatchObject({ status, codice: code });
    expect(request.bodyUsed).toBe(false);
    nullaScritto();
  });

  it("app vecchia: 426 senza leggere il corpo", async () => {
    const request = new Request("https://example.test/x?epoca=2", { method: "PUT", body: JSON.stringify(CORPO) });
    expect((await invia(request)).status).toBe(426);
    expect(request.bodyUsed).toBe(false);
    nullaScritto();
  });

  it("senza epoca: 400, nulla scritto", async () => {
    expect((await chiama({ query: "" })).status).toBe(400);
    nullaScritto();
  });

  it("gara inesistente: 400", async () => {
    gara = null;
    expect(await esito(await chiama())).toMatchObject({ status: 400, codice: "VALIDATION" });
    nullaScritto();
  });

  it("gara non trovata: 400 VALIDATION «Incontro non trovato.», nulla scritto", async () => {
    torneo.trovaGaraPerPdfReferto.mockResolvedValue(null);
    const risposta = await chiama();
    expect(risposta.headers.get("cache-control")).toBe("no-store");
    expect(await esito(risposta)).toEqual({
      status: 400,
      codice: "VALIDATION",
      messaggio: "Incontro non trovato.",
    });
    nullaScritto();
    expect(pulisciMock).not.toHaveBeenCalled();
  });

  it("byte, base64, nomi e hash non compaiono nei log ne' nelle risposte", async () => {
    const risposte: string[] = [];
    risposte.push(await (await chiama({ corpo: { ...CORPO, hash: "0".repeat(64) } })).text());
    uploadMock.mockResolvedValueOnce({ error: { message: `SEGRETO-NOME-MINORE ${CORPO.hash}` } });
    risposte.push(await (await chiama()).text());
    torneo.segnaPdfArchiviato.mockRejectedValueOnce(new Error(`${CORPO.pdf} SEGRETO-NOME-MINORE`));
    risposte.push(await (await chiama()).text());
    risposte.push(await (await chiama()).text());
    const tutto = JSON.stringify([risposte, spie.map((s) => s.mock.calls)]);
    expect(tutto).not.toContain("SEGRETO-NOME-MINORE");
    expect(tutto).not.toContain(CORPO.pdf);
    expect(tutto).not.toContain(CORPO.hash);
  });
});
