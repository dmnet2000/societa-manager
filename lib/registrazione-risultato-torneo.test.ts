import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

// Story 5.1 (referto elettronico): il servizio chiamato direttamente, senza
// Server Action - esiti tipizzati ed eccezioni propagate al chiamante. Il
// comportamento di dettaglio (blocchi, finali, Slot) e' coperto da
// app/app/(torneo)/torneo/actions.test.ts attraverso l'azione.
vi.mock("server-only", () => ({}));

const torneo = vi.hoisted(() => ({
  trovaCategoriaTorneoPerId: vi.fn(),
  contaPartiteTorneoTabellone: vi.fn(),
  prossimoNumeroPartitaTorneo: vi.fn(),
  creaPartiteTorneo: vi.fn(),
  elencaPartiteTorneo: vi.fn(),
  aggiornaRisultatoPartitaTorneo: vi.fn(),
  aggiornaRisultatoRefertoPartitaTorneo: vi.fn(),
  segnaRegistrataAMano: vi.fn(),
  trovaPartitaTorneoPerId: vi.fn(),
  assegnaSlotPartitaTorneo: vi.fn(),
  elencaSlotTorneoLiberi: vi.fn(),
  rimuoviPrenotazioneSlotTorneo: vi.fn(),
  trovaSlotPrenotato: vi.fn(),
}));

vi.mock("@/lib/torneo", () => torneo);
const pulisciMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/referto-in-corso", () => ({ pulisciRefertoInCorsoSenzaErrori: pulisciMock }));

const { registraRisultatoPartitaTorneo } = await import("./registrazione-risultato-torneo");

const risultato = {
  id: "partita-1",
  categoriaTorneoId: "categoria-1",
  set1: { casa: 25, ospite: 20 },
  set2: { casa: 25, ospite: 18 },
};

function semifinale(id: string, casa: string, ospite: string) {
  return {
    id,
    squadraCasaId: casa,
    squadraOspiteId: ospite,
    fase: "SEMIFINALE",
    tabellone: "POSIZIONI_1_4",
    set1Casa: 25,
    set1Ospite: 20,
    set2Casa: 25,
    set2Ospite: 18,
    set3Casa: null,
    set3Ospite: null,
  };
}

function secondaSemifinale() {
  torneo.trovaPartitaTorneoPerId.mockResolvedValue(semifinale("partita-1", "a1", "b2"));
  torneo.elencaPartiteTorneo.mockResolvedValue([
    semifinale("partita-1", "a1", "b2"),
    semifinale("partita-2", "b1", "a2"),
  ]);
}

beforeEach(() => {
  for (const mock of Object.values(torneo)) mock.mockReset();
  pulisciMock.mockReset();
  pulisciMock.mockResolvedValue(true);
  torneo.trovaCategoriaTorneoPerId.mockResolvedValue({
    id: "categoria-1",
    edizioneTorneoId: "edizione-1",
  });
  torneo.trovaPartitaTorneoPerId.mockResolvedValue({
    id: "partita-1",
    categoriaTorneoId: "categoria-1",
    fase: "GIRONE",
    tabellone: null,
  });
  torneo.contaPartiteTorneoTabellone.mockResolvedValue(0);
  torneo.aggiornaRisultatoPartitaTorneo.mockResolvedValue({ count: 1 });
  torneo.aggiornaRisultatoRefertoPartitaTorneo.mockResolvedValue({ count: 1 });
  torneo.segnaRegistrataAMano.mockResolvedValue({ count: 0 });
  torneo.elencaPartiteTorneo.mockResolvedValue([]);
  torneo.prossimoNumeroPartitaTorneo.mockResolvedValue(1);
  torneo.elencaSlotTorneoLiberi.mockResolvedValue([]);
  torneo.trovaSlotPrenotato.mockResolvedValue(null);
});

describe("registraRisultatoPartitaTorneo", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("writes the result and returns the edizioneTorneoId on success", async () => {
    await expect(registraRisultatoPartitaTorneo(risultato)).resolves.toEqual({
      success: true,
      edizioneTorneoId: "edizione-1",
    });
    expect(torneo.aggiornaRisultatoPartitaTorneo).toHaveBeenCalledWith(
      "partita-1",
      "categoria-1",
      {
        set1Casa: 25,
        set1Ospite: 20,
        set2Casa: 25,
        set2Ospite: 18,
        set3Casa: null,
        set3Ospite: null,
      }
    );
  });

  it("story 5.3: dopo una scrittura del form riuscita chiede la transizione a registrata a mano", async () => {
    await registraRisultatoPartitaTorneo(risultato);
    expect(torneo.segnaRegistrataAMano).toHaveBeenCalledWith("partita-1");
  });

  it("story 5.3: il referto firmato non passa da registrata a mano", async () => {
    await registraRisultatoPartitaTorneo({
      ...risultato,
      referto: { registroId: "r", ultimoSeq: 1, refertista: "x" },
    });
    expect(torneo.aggiornaRisultatoRefertoPartitaTorneo).toHaveBeenCalledTimes(1);
    expect(torneo.segnaRegistrataAMano).not.toHaveBeenCalled();
  });

  it("story 5.3: nessuna transizione se il form e' rifiutato (blocco o nessuna riga)", async () => {
    torneo.contaPartiteTorneoTabellone.mockResolvedValue(4);
    await registraRisultatoPartitaTorneo(risultato);
    torneo.contaPartiteTorneoTabellone.mockResolvedValue(0);
    torneo.aggiornaRisultatoPartitaTorneo.mockResolvedValue({ count: 0 });
    await registraRisultatoPartitaTorneo(risultato);
    expect(torneo.segnaRegistrataAMano).not.toHaveBeenCalled();
  });

  it("story 5.8: dopo il form si chiama la pulizia, dopo la transizione", async () => {
    await registraRisultatoPartitaTorneo(risultato);
    expect(pulisciMock).toHaveBeenCalledTimes(1);
    expect(pulisciMock).toHaveBeenCalledWith("partita-1");
    expect(torneo.segnaRegistrataAMano.mock.invocationCallOrder[0]!).toBeLessThan(
      pulisciMock.mock.invocationCallOrder[0]!
    );
  });

  it("story 5.8: mai con il referto", async () => {
    await registraRisultatoPartitaTorneo({
      ...risultato,
      referto: { registroId: "r", ultimoSeq: 1, refertista: "x" },
    });
    expect(pulisciMock).not.toHaveBeenCalled();
  });

  it("story 5.8: mai su validazione, blocco o nessuna riga", async () => {
    await registraRisultatoPartitaTorneo({ ...risultato, set1: { casa: 25, ospite: 25 } });
    torneo.contaPartiteTorneoTabellone.mockResolvedValue(4);
    await registraRisultatoPartitaTorneo(risultato);
    torneo.contaPartiteTorneoTabellone.mockResolvedValue(0);
    torneo.aggiornaRisultatoPartitaTorneo.mockResolvedValue({ count: 0 });
    await registraRisultatoPartitaTorneo(risultato);
    expect(pulisciMock).not.toHaveBeenCalled();
  });

  it("story 5.8: una pulizia che fallisce non cambia l'esito", async () => {
    pulisciMock.mockResolvedValue(false);
    await expect(registraRisultatoPartitaTorneo(risultato)).resolves.toEqual({
      success: true,
      edizioneTorneoId: "edizione-1",
    });
  });

  it.each([
    ["a tied set", { set1: { casa: 25, ospite: 25 } }],
    ["an unneeded third set", { set3: { casa: 15, ospite: 10 } }],
    ["a missing third set", { set2: { casa: 18, ospite: 25 } }],
  ])("returns VALIDATION without reading anything for %s", async (_descrizione, campi) => {
    await expect(registraRisultatoPartitaTorneo({ ...risultato, ...campi })).resolves.toEqual({
      error: {
        code: "VALIDATION",
        message:
          "Il punteggio inserito non è coerente con il regolamento (al meglio dei 3 set).",
      },
    });
    for (const mock of Object.values(torneo)) expect(mock).not.toHaveBeenCalled();
  });

  it("returns VALIDATION when the Categoria does not exist", async () => {
    torneo.trovaCategoriaTorneoPerId.mockResolvedValue(null);

    await expect(registraRisultatoPartitaTorneo(risultato)).resolves.toEqual({
      error: { code: "VALIDATION", message: "Categoria non trovata." },
    });
    expect(torneo.aggiornaRisultatoPartitaTorneo).not.toHaveBeenCalled();
  });

  it("returns VALIDATION without writing when the result is locked", async () => {
    torneo.contaPartiteTorneoTabellone.mockResolvedValue(4);

    await expect(registraRisultatoPartitaTorneo(risultato)).resolves.toEqual({
      error: {
        code: "VALIDATION",
        message:
          "Non puoi modificare un risultato di girone: il tabellone è già stato generato per questa Categoria.",
      },
    });
    expect(torneo.aggiornaRisultatoPartitaTorneo).not.toHaveBeenCalled();
  });

  it("returns VALIDATION when no row is updated", async () => {
    torneo.aggiornaRisultatoPartitaTorneo.mockResolvedValue({ count: 0 });

    await expect(registraRisultatoPartitaTorneo(risultato)).resolves.toEqual({
      error: { code: "VALIDATION", message: "Incontro non trovato in questa Categoria." },
    });
  });

  it.each([
    ["reading the Categoria", torneo.trovaCategoriaTorneoPerId],
    ["reading the Partita", torneo.trovaPartitaTorneoPerId],
    ["checking the lock", torneo.contaPartiteTorneoTabellone],
    ["writing the result", torneo.aggiornaRisultatoPartitaTorneo],
  ])("propagates the exception thrown while %s", async (_descrizione, mock) => {
    const errore = new Error("db down");
    mock.mockRejectedValue(errore);

    await expect(registraRisultatoPartitaTorneo(risultato)).rejects.toBe(errore);
  });

  it("propagates a failure creating the finali, after the result was written", async () => {
    secondaSemifinale();
    const errore = new Error("db down");
    torneo.creaPartiteTorneo.mockRejectedValue(errore);

    await expect(registraRisultatoPartitaTorneo(risultato)).rejects.toBe(errore);
    expect(torneo.aggiornaRisultatoPartitaTorneo).toHaveBeenCalledTimes(1);
  });

  it("swallows a failure on the Slots of the finali and still succeeds", async () => {
    secondaSemifinale();
    const errore = new Error("slot down");
    torneo.elencaSlotTorneoLiberi.mockRejectedValue(errore);
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(registraRisultatoPartitaTorneo(risultato)).resolves.toEqual({
      success: true,
      edizioneTorneoId: "edizione-1",
    });
    expect(torneo.creaPartiteTorneo).toHaveBeenCalledTimes(1);
    expect(consoleErrorSpy).toHaveBeenCalledWith(errore);
  });
});
