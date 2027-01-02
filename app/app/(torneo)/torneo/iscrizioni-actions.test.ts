import { beforeEach, describe, expect, it, vi } from "vitest";

const requireRuoloMock = vi.fn();
const salvaAperturaMock = vi.fn();
const trovaAltraMock = vi.fn();
const confermaMock = vi.fn();
const eliminaMock = vi.fn();
const eliminaMolteMock = vi.fn();
const categorieMock = vi.fn();

vi.mock("@/lib/auth/require-ruolo", () => ({ requireRuolo: requireRuoloMock }));
vi.mock("@/lib/torneo", () => ({
  trovaEdizioneTorneoPerId: async () => ({ id: "ed-1" }),
  elencaCategorieTorneo: categorieMock,
}));
vi.mock("@/lib/iscrizioni-torneo", () => ({
  salvaApertura: salvaAperturaMock,
  trovaAltraEdizioneAperta: trovaAltraMock,
  confermaSquadraIscritta: confermaMock,
  rifiutaSquadraIscritta: vi.fn(),
  eliminaRichiesta: eliminaMock,
  eliminaRichieste: eliminaMolteMock,
  violazioneUnicita: (e: { code?: string }) => e.code === "P2002",
}));
vi.mock("@/lib/blocco-db", () => ({
  bloccoNonOttenuto: (e: { code?: string }) => e.code === "P2028",
  MESSAGGIO_RIPROVA: "riprova tra poco",
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const azioni = await import("./iscrizioni-actions");

function dati(campi: Record<string, string>) {
  const formData = new FormData();
  for (const [k, v] of Object.entries(campi)) formData.set(k, v);
  return formData;
}
const apri = () => dati({ edizioneTorneoId: "ed-1", iscrizioniAperte: "on" });

beforeEach(() => {
  vi.clearAllMocks();
  requireRuoloMock.mockResolvedValue(null);
  categorieMock.mockResolvedValue([{ id: "cat-1" }]);
  trovaAltraMock.mockResolvedValue(null);
});

describe("apertura iscrizioni", () => {
  it("e' riservata all'ADMIN", async () => {
    requireRuoloMock.mockResolvedValue({ error: { code: "FORBIDDEN", message: "no" } });
    await azioni.salvaAperturaIscrizioniAction(undefined, apri());
    expect(requireRuoloMock).toHaveBeenCalledWith(["ADMIN"]);
    expect(salvaAperturaMock).not.toHaveBeenCalled();
  });

  it("richiede una Categoria e nessun'altra Edizione aperta", async () => {
    categorieMock.mockResolvedValueOnce([]);
    expect(await azioni.salvaAperturaIscrizioniAction(undefined, apri())).toHaveProperty("error");
    trovaAltraMock.mockResolvedValue({ nome: "Memorial", anno: 2026 });
    const risultato = await azioni.salvaAperturaIscrizioniAction(undefined, apri());
    expect(risultato).toMatchObject({ error: { message: expect.stringContaining("Memorial 2026") } });
    expect(salvaAperturaMock).not.toHaveBeenCalled();
  });

  it("spiega la violazione dell'indice unico", async () => {
    salvaAperturaMock.mockRejectedValue({ code: "P2002" });
    expect(await azioni.salvaAperturaIscrizioniAction(undefined, apri())).toMatchObject({
      error: { code: "VALIDATION", message: expect.stringContaining("già attive") },
    });
  });
});

describe("richieste", () => {
  it("la conferma richiede un girone valido", async () => {
    const senza = dati({ id: "s-1", edizioneTorneoId: "ed-1", girone: "Z" });
    expect(await azioni.confermaSquadraIscrittaAction(undefined, senza)).toHaveProperty("error");
    expect(confermaMock).not.toHaveBeenCalled();
  });

  it("riporta i posti esauriti", async () => {
    confermaMock.mockResolvedValue({ esito: "piena", massimo: 4 });
    const richiesta = dati({ id: "s-1", edizioneTorneoId: "ed-1", girone: "GIRONE_A" });
    expect(await azioni.confermaSquadraIscrittaAction(undefined, richiesta)).toMatchObject({
      error: { message: expect.stringContaining("(4)") },
    });
  });

  it("l'eliminazione e' solo ADMIN", async () => {
    eliminaMock.mockResolvedValue(true);
    await azioni.eliminaRichiestaIscrizioneAction(undefined, dati({ id: "r", edizioneTorneoId: "ed-1" }));
    expect(requireRuoloMock).toHaveBeenCalledWith(["ADMIN"]);
  });
});

describe("eliminazione di piu' richieste", () => {
  const molte = (ids: string[]) => {
    const formData = dati({ edizioneTorneoId: "ed-1" });
    for (const id of ids) formData.append("id", id);
    return formData;
  };

  it("e' solo ADMIN, senza doppioni e al massimo 100", async () => {
    eliminaMolteMock.mockResolvedValue(2);
    expect(await azioni.eliminaRichiesteIscrizioneAction(undefined, molte(["a", "b", "a"]))).toEqual({
      success: true,
    });
    expect(requireRuoloMock).toHaveBeenCalledWith(["ADMIN"]);
    expect(eliminaMolteMock).toHaveBeenCalledWith(["a", "b"], "ed-1");

    eliminaMolteMock.mockClear();
    const troppe = Array.from({ length: 101 }, (_, i) => `r-${i}`);
    expect(await azioni.eliminaRichiesteIscrizioneAction(undefined, molte(troppe))).toHaveProperty("error");
    expect(await azioni.eliminaRichiesteIscrizioneAction(undefined, molte([]))).toHaveProperty("error");
    expect(eliminaMolteMock).not.toHaveBeenCalled();
  });

  it("il blocco non ottenuto dice di riprovare", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    confermaMock.mockRejectedValue({ name: "Errore", code: "P2028", message: "segreto" });
    const richiesta = dati({ id: "s-1", edizioneTorneoId: "ed-1", girone: "GIRONE_A" });
    expect(await azioni.confermaSquadraIscrittaAction(undefined, richiesta)).toEqual({
      error: { code: "OCCUPATO", message: "riprova tra poco" },
    });
    expect(log).toHaveBeenCalledWith("confermaSquadraIscritta", "Errore P2028");
    log.mockRestore();
  });
});
