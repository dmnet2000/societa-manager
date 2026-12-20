import { describe, expect, it, vi, beforeEach } from "vitest";
import { NextResponse } from "next/server";
import { HEADER_VERSIONE_APP } from "@/lib/api-tablet/contratto";

// Story 5.2: la rotta con il servizio di registrazione vero; finti solo
// l'autorizzazione, il backup, il database delle partite e la rivalidazione.
vi.mock("server-only", () => ({}));

const autorizzaMock = vi.fn();
const backupConfermatoMock = vi.fn();
const revalidatePathMock = vi.fn();

const torneo = vi.hoisted(() => ({
  trovaCategoriaTorneoPerId: vi.fn(),
  contaPartiteTorneoTabellone: vi.fn(),
  prossimoNumeroPartitaTorneo: vi.fn(),
  creaPartiteTorneo: vi.fn(),
  elencaPartiteTorneo: vi.fn(),
  aggiornaRisultatoPartitaTorneo: vi.fn(),
  aggiornaRisultatoRefertoPartitaTorneo: vi.fn(),
  segnaChiusuraNonRegistrata: vi.fn(),
  segnaRegistrataAMano: vi.fn(),
  trovaPartitaTorneoPerId: vi.fn(),
  assegnaSlotPartitaTorneo: vi.fn(),
  elencaSlotTorneoLiberi: vi.fn(),
  rimuoviPrenotazioneSlotTorneo: vi.fn(),
  trovaSlotPrenotato: vi.fn(),
}));

vi.mock("@/lib/api-tablet/gare-tablet", () => ({ autorizzaGaraTablet: autorizzaMock }));
vi.mock("@/lib/referto-in-corso", () => ({ backupConfermato: backupConfermatoMock }));
vi.mock("@/lib/torneo", () => torneo);
vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));

const { PUT } = await import("./route");

const REGISTRO = "123e4567-e89b-42d3-a456-426614174000";
const ALTRO = "223e4567-e89b-42d3-a456-426614174000";
const CORPO = {
  registroId: REGISTRO,
  ultimoSeq: 90,
  set: [
    { casa: 25, ospite: 20 },
    { casa: 25, ospite: 18 },
  ],
  refertista: "SEGRETO-NOME",
};

type Partita = {
  id: string;
  categoriaTorneoId: string;
  fase: string;
  tabellone: string | null;
  squadraCasaId: string;
  squadraOspiteId: string;
  set1Casa: number | null;
  set1Ospite: number | null;
  set2Casa: number | null;
  set2Ospite: number | null;
  set3Casa: number | null;
  set3Ospite: number | null;
  refertista: string | null;
  refertoRegistroId: string | null;
  refertoUltimoSeq: number | null;
  refertoStatoChiusura: string | null;
  refertoMotivoRifiuto: string | null;
  refertoRespinto: unknown;
};

function partita(id: string, casa: string, ospite: string, altro: Partial<Partita> = {}): Partita {
  return {
    id,
    categoriaTorneoId: "c-1",
    fase: "GIRONE",
    tabellone: null,
    squadraCasaId: casa,
    squadraOspiteId: ospite,
    set1Casa: null,
    set1Ospite: null,
    set2Casa: null,
    set2Ospite: null,
    set3Casa: null,
    set3Ospite: null,
    refertista: null,
    refertoRegistroId: null,
    refertoUltimoSeq: null,
    refertoStatoChiusura: null,
    refertoMotivoRifiuto: null,
    refertoRespinto: null,
    ...altro,
  };
}

/** Le partite del database finto. */
let partite: Partita[] = [];
const trova = (id: string) => partite.find((p) => p.id === id);

const SEMI = { fase: "SEMIFINALE", tabellone: "POSIZIONI_1_4" };
/** La gara e' la seconda semifinale: l'altra ha gia' il risultato. */
function secondaSemifinale() {
  partite = [
    partita("p-1", "a1", "b2", SEMI),
    partita("p-2", "b1", "a2", { ...SEMI, set1Casa: 25, set1Ospite: 20, set2Casa: 25, set2Ospite: 18 }),
  ];
}

function chiama(opzioni: { query?: string; corpo?: unknown; testo?: string } = {}) {
  const { query = "?epoca=2", corpo = CORPO, testo } = opzioni;
  const request = new Request(`https://example.test/api/tablet/v1/gare/p-1/chiusura${query}`, {
    method: "PUT",
    headers: { authorization: "Bearer a.b.c", [HEADER_VERSIONE_APP]: "1", "content-type": "application/json" },
    body: testo ?? JSON.stringify(corpo),
  });
  return PUT(request, { params: Promise.resolve({ garaId: "p-1" }) });
}

async function esito(risposta: Response) {
  const corpo = await risposta.json();
  return { status: risposta.status, codice: corpo.error?.code, messaggio: corpo.error?.message };
}

beforeEach(() => {
  vi.resetAllMocks();
  partite = [partita("p-1", "a1", "b2")];
  autorizzaMock.mockResolvedValue({ ok: true, utente: {}, utenteId: "ut-1", jwt: "a.b.c", garaId: "p-1", epoca: 2 });
  backupConfermatoMock.mockResolvedValue(true);
  torneo.trovaPartitaTorneoPerId.mockImplementation(async (id: string) => {
    const p = trova(id);
    return p ? { ...p } : null;
  });
  torneo.trovaCategoriaTorneoPerId.mockResolvedValue({ id: "c-1", edizioneTorneoId: "e-1" });
  torneo.contaPartiteTorneoTabellone.mockResolvedValue(0);
  torneo.elencaPartiteTorneo.mockImplementation(async () => partite.map((p) => ({ ...p })));
  torneo.aggiornaRisultatoRefertoPartitaTorneo.mockImplementation(async (id, _c, dati, referto) => {
    Object.assign(trova(id)!, dati, {
      refertista: referto.refertista,
      refertoRegistroId: referto.registroId,
      refertoUltimoSeq: referto.ultimoSeq,
      refertoStatoChiusura: "REGISTRATA",
    });
    return { count: 1 };
  });
  torneo.segnaChiusuraNonRegistrata.mockImplementation(async (id, referto, set, motivo) => {
    const p = trova(id)!;
    if (p.refertoRegistroId !== null) return { count: 0 };
    Object.assign(p, {
      refertoRegistroId: referto.registroId,
      refertoUltimoSeq: referto.ultimoSeq,
      refertoStatoChiusura: "CHIUSA_NON_REGISTRATA",
      refertoMotivoRifiuto: motivo,
      refertoRespinto: { set, refertista: referto.refertista },
    });
    return { count: 1 };
  });
  torneo.creaPartiteTorneo.mockImplementation(async (righe: { fase: string; tabellone: string }[]) => {
    partite.push(...righe.map((r, i) => partita(`finale-${i}`, "x", "y", r)));
    return { count: righe.length };
  });
  torneo.prossimoNumeroPartitaTorneo.mockResolvedValue(10);
  torneo.elencaSlotTorneoLiberi.mockResolvedValue([]);
  torneo.trovaSlotPrenotato.mockResolvedValue(null);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("PUT /api/tablet/v1/gare/{garaId}/chiusura", () => {
  it("registra parziali, refertista e marcatore e rivalida le pagine del form", async () => {
    const risposta = await chiama();
    expect(risposta.status).toBe(200);
    expect(await risposta.json()).toEqual({ registroId: REGISTRO, ultimoSeq: 90 });
    expect(risposta.headers.get("cache-control")).toBe("no-store");
    expect(backupConfermatoMock).toHaveBeenCalledWith("p-1", 2, REGISTRO, 90);
    expect(torneo.aggiornaRisultatoRefertoPartitaTorneo).toHaveBeenCalledWith(
      "p-1",
      "c-1",
      { set1Casa: 25, set1Ospite: 20, set2Casa: 25, set2Ospite: 18, set3Casa: null, set3Ospite: null },
      { registroId: REGISTRO, ultimoSeq: 90, refertista: "SEGRETO-NOME" }
    );
    expect(torneo.aggiornaRisultatoPartitaTorneo).not.toHaveBeenCalled();
    expect(revalidatePathMock.mock.calls).toEqual([
      ["/app/torneo/e-1/c-1/risultati"],
      ["/app/torneo/e-1/c-1/tabellone"],
    ]);
  });

  it("risposta persa: la stessa chiusura due volte da' 200 e scrive una volta sola", async () => {
    expect((await chiama()).status).toBe(200);
    // Alla seconda il backup non si controlla nemmeno.
    backupConfermatoMock.mockResolvedValue(false);
    expect((await chiama()).status).toBe(200);
    expect(torneo.aggiornaRisultatoRefertoPartitaTorneo).toHaveBeenCalledTimes(1);
  });

  it("finali fallite al primo giro: 500, il ritentativo le genera e da' 200", async () => {
    secondaSemifinale();
    torneo.creaPartiteTorneo.mockRejectedValueOnce(new Error("db down"));
    expect((await chiama()).status).toBe(500);
    expect(trova("p-1")!.refertoRegistroId).toBe(REGISTRO);
    expect((await chiama()).status).toBe(200);
    expect(torneo.creaPartiteTorneo).toHaveBeenCalledTimes(2);
    expect(partite).toHaveLength(4);
    expect(torneo.aggiornaRisultatoRefertoPartitaTorneo).toHaveBeenCalledTimes(1);
    // Una terza chiamata non genera altre finali.
    expect((await chiama()).status).toBe(200);
    expect(torneo.creaPartiteTorneo).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["un altro registro", { registroId: ALTRO }],
    ["un altro seq", { ultimoSeq: 91 }],
  ])("%s su una gara registrata: 409 GARA_CHIUSA, nulla cambia", async (_caso, campi) => {
    await chiama();
    expect(await esito(await chiama({ corpo: { ...CORPO, ...campi } }))).toMatchObject({
      status: 409,
      codice: "GARA_CHIUSA",
    });
    expect(torneo.aggiornaRisultatoRefertoPartitaTorneo).toHaveBeenCalledTimes(1);
  });

  it("backup non ancora arrivato: 409 CONFLITTO, nulla scritto", async () => {
    backupConfermatoMock.mockResolvedValue(false);
    expect(await esito(await chiama())).toMatchObject({ status: 409, codice: "CONFLITTO" });
    expect(torneo.aggiornaRisultatoRefertoPartitaTorneo).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  const MESSAGGIO_FINALI = "Non puoi modificare questo risultato: le finali sono già state generate.";
  const MESSAGGIO_PUNTEGGIO =
    "Il punteggio inserito non è coerente con il regolamento (al meglio dei 3 set).";

  it("semifinale con le finali gia' generate: 400, la gara resta chiusa non registrata", async () => {
    secondaSemifinale();
    partite.push(partita("f", "x", "y", { fase: "FINALE_VINCENTI", tabellone: "POSIZIONI_1_4" }));
    expect(await esito(await chiama())).toEqual({
      status: 400,
      codice: "VALIDATION",
      messaggio: MESSAGGIO_FINALI,
    });
    expect(torneo.aggiornaRisultatoRefertoPartitaTorneo).not.toHaveBeenCalled();
    expect(torneo.segnaChiusuraNonRegistrata).toHaveBeenCalledWith(
      "p-1",
      { registroId: REGISTRO, ultimoSeq: 90, refertista: "SEGRETO-NOME" },
      CORPO.set,
      MESSAGGIO_FINALI
    );
    // Parziali e risultato della gara non si toccano; il referto respinto resta per l'Admin.
    expect(trova("p-1")).toMatchObject({
      set1Casa: null,
      refertista: null,
      refertoStatoChiusura: "CHIUSA_NON_REGISTRATA",
      refertoMotivoRifiuto: MESSAGGIO_FINALI,
      refertoRespinto: { set: CORPO.set, refertista: "SEGRETO-NOME" },
    });
  });

  it("stessa chiusura ripetuta su una non registrata: 400 col messaggio salvato, nulla cambia", async () => {
    secondaSemifinale();
    partite.push(partita("f", "x", "y", { fase: "FINALE_VINCENTI", tabellone: "POSIZIONI_1_4" }));
    await chiama();
    backupConfermatoMock.mockResolvedValue(false);
    expect(await esito(await chiama())).toEqual({
      status: 400,
      codice: "VALIDATION",
      messaggio: MESSAGGIO_FINALI,
    });
    expect(torneo.segnaChiusuraNonRegistrata).toHaveBeenCalledTimes(1);
    expect(torneo.aggiornaRisultatoRefertoPartitaTorneo).not.toHaveBeenCalled();
  });

  it("stessa coppia su una gara registrata a mano: 400 col messaggio salvato", async () => {
    partite = [
      partita("p-1", "a1", "b2", {
        refertoRegistroId: REGISTRO,
        refertoUltimoSeq: 90,
        refertoStatoChiusura: "REGISTRATA_A_MANO",
        refertoMotivoRifiuto: MESSAGGIO_PUNTEGGIO,
      }),
    ];
    expect(await esito(await chiama())).toEqual({
      status: 400,
      codice: "VALIDATION",
      messaggio: MESSAGGIO_PUNTEGGIO,
    });
  });

  it.each([
    ["CHIUSA_NON_REGISTRATA", { registroId: ALTRO }],
    ["CHIUSA_NON_REGISTRATA", { ultimoSeq: 91 }],
    ["REGISTRATA_A_MANO", { registroId: ALTRO }],
  ])("altra coppia su una gara %s: 409 GARA_CHIUSA, nulla cambia", async (stato, campi) => {
    partite = [
      partita("p-1", "a1", "b2", {
        refertoRegistroId: REGISTRO,
        refertoUltimoSeq: 90,
        refertoStatoChiusura: stato,
        refertoMotivoRifiuto: "x",
      }),
    ];
    expect(await esito(await chiama({ corpo: { ...CORPO, ...campi } }))).toMatchObject({
      status: 409,
      codice: "GARA_CHIUSA",
    });
    expect(torneo.segnaChiusuraNonRegistrata).not.toHaveBeenCalled();
  });

  it("rifiuto mentre un'altra richiesta scrive il marcatore: vale il marcatore", async () => {
    secondaSemifinale();
    partite.push(partita("f", "x", "y", { fase: "FINALE_VINCENTI", tabellone: "POSIZIONI_1_4" }));
    torneo.segnaChiusuraNonRegistrata.mockImplementation(async () => {
      Object.assign(trova("p-1")!, {
        refertoRegistroId: ALTRO,
        refertoUltimoSeq: 5,
        refertoStatoChiusura: "REGISTRATA",
      });
      return { count: 0 };
    });
    expect(await esito(await chiama())).toMatchObject({ status: 409, codice: "GARA_CHIUSA" });
  });

  it.each([
    ["punteggio non al meglio dei 3", [{ casa: 25, ospite: 20 }, { casa: 18, ospite: 25 }]],
    ["piu' di 3 set", Array(4).fill({ casa: 25, ospite: 20 })],
  ])("%s: 400 VALIDATION, gara chiusa non registrata senza risultato", async (_caso, set) => {
    expect(await esito(await chiama({ corpo: { ...CORPO, set } }))).toEqual({
      status: 400,
      codice: "VALIDATION",
      messaggio: MESSAGGIO_PUNTEGGIO,
    });
    expect(torneo.aggiornaRisultatoRefertoPartitaTorneo).not.toHaveBeenCalled();
    expect(trova("p-1")).toMatchObject({
      set1Casa: null,
      refertoStatoChiusura: "CHIUSA_NON_REGISTRATA",
      refertoMotivoRifiuto: MESSAGGIO_PUNTEGGIO,
    });
  });

  it("dopo il rifiuto un altro registro trova la gara chiusa (come per set e backup)", async () => {
    await chiama({ corpo: { ...CORPO, set: Array(4).fill({ casa: 25, ospite: 20 }) } });
    expect(await esito(await chiama({ corpo: { ...CORPO, registroId: ALTRO } }))).toMatchObject({
      status: 409,
      codice: "GARA_CHIUSA",
    });
  });

  it("corpo non valido, gara inesistente, backup mancante: nulla scritto", async () => {
    expect((await chiama({ corpo: { ...CORPO, set: "x" } })).status).toBe(400);
    partite = [];
    expect(await esito(await chiama())).toMatchObject({ status: 400, codice: "VALIDATION" });
    partite = [partita("p-1", "a1", "b2")];
    backupConfermatoMock.mockResolvedValue(false);
    expect(await esito(await chiama({ corpo: { ...CORPO, set: Array(4).fill({ casa: 25, ospite: 20 }) } }))).toMatchObject({
      status: 409,
      codice: "CONFLITTO",
    });
    expect(torneo.segnaChiusuraNonRegistrata).not.toHaveBeenCalled();
  });

  it("gara non trovata: 400 VALIDATION «Incontro non trovato.», nulla scritto", async () => {
    torneo.trovaPartitaTorneoPerId.mockResolvedValue(null);
    const risposta = await chiama();
    expect(risposta.headers.get("cache-control")).toBe("no-store");
    expect(await esito(risposta)).toEqual({
      status: 400,
      codice: "VALIDATION",
      messaggio: "Incontro non trovato.",
    });
    expect(backupConfermatoMock).not.toHaveBeenCalled();
    expect(torneo.aggiornaRisultatoRefertoPartitaTorneo).not.toHaveBeenCalled();
    expect(torneo.segnaChiusuraNonRegistrata).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("un'altra richiesta registra nel frattempo: vale il marcatore", async () => {
    torneo.aggiornaRisultatoRefertoPartitaTorneo.mockImplementation(async () => {
      Object.assign(trova("p-1")!, { refertoRegistroId: ALTRO, refertoUltimoSeq: 5 });
      return { count: 0 };
    });
    expect(await esito(await chiama())).toMatchObject({ status: 409, codice: "GARA_CHIUSA" });
  });

  it("epoca vecchia o gara altrui: 409 RIASSEGNATA prima di leggere il corpo", async () => {
    autorizzaMock.mockResolvedValue({
      ok: false,
      risposta: NextResponse.json({ error: { code: "RIASSEGNATA", message: "x" } }, { status: 409 }),
    });
    expect(await esito(await chiama({ testo: "{rotto" }))).toMatchObject({ status: 409, codice: "RIASSEGNATA" });
    expect(torneo.trovaPartitaTorneoPerId).not.toHaveBeenCalled();
  });

  it("426 senza versione, 400 senza epoca o con corpo non valido", async () => {
    const senzaVersione = new Request("https://example.test/x?epoca=2", { method: "PUT", body: "{}" });
    expect((await PUT(senzaVersione, { params: Promise.resolve({ garaId: "p-1" }) })).status).toBe(426);
    expect((await chiama({ query: "" })).status).toBe(400);
    expect((await chiama({ testo: "{rotto" })).status).toBe(400);
    expect((await chiama({ corpo: { ...CORPO, refertista: " " } })).status).toBe(400);
    expect(torneo.trovaPartitaTorneoPerId).not.toHaveBeenCalled();
  });

  it("500 INTERNAL senza dettagli ne' nomi nei log", async () => {
    torneo.aggiornaRisultatoRefertoPartitaTorneo.mockRejectedValue(new Error("password SEGRETO-NOME"));
    const risposta = await chiama();
    expect(risposta.status).toBe(500);
    expect(JSON.stringify(await risposta.json())).not.toContain("SEGRETO-NOME");
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("SEGRETO-NOME");
  });
});
