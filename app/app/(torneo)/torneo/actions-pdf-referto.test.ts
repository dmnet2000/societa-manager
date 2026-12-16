import { describe, expect, it, vi, beforeEach } from "vitest";

// Referto elettronico, story 5.7: download del PDF del referto firmato.
vi.mock("server-only", () => ({}));

const requireRuoloMock = vi.fn();
const trovaPdfRefertoMock = vi.fn();
const generaUrlMock = vi.fn();
const supabaseFinto = { marker: "sessione" };
const createClientMock = vi.fn(async () => supabaseFinto);

class Rinvio extends Error {
  constructor(readonly destinazione: string) {
    super("NEXT_REDIRECT");
  }
}
const redirectMock = vi.fn((destinazione: string): never => {
  throw new Rinvio(destinazione);
});

vi.mock("next/navigation", () => ({ redirect: redirectMock }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/require-ruolo", () => ({ requireRuolo: requireRuoloMock }));
vi.mock("@/lib/supabase/server", () => ({ createClient: createClientMock }));
vi.mock("@/lib/storage/volantino-torneo", () => ({ caricaVolantinoTorneo: vi.fn() }));
vi.mock("@/lib/storage/referti-pdf", () => ({ generaUrlFirmatoPdfReferto: generaUrlMock }));
vi.mock("@/lib/torneo", () => ({ trovaPdfReferto: trovaPdfRefertoMock }));
vi.mock("@/lib/assegnazioni-tablet", () => ({}));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));

const { scaricaRefertoPdfAction } = await import("./actions");

async function destinazione(): Promise<string> {
  const errore = await scaricaRefertoPdfAction("g-1").then(
    () => null,
    (e: unknown) => e
  );
  expect(errore).toBeInstanceOf(Rinvio);
  expect(redirectMock).toHaveBeenCalledTimes(1);
  return (errore as Rinvio).destinazione;
}

beforeEach(() => {
  vi.clearAllMocks();
  requireRuoloMock.mockResolvedValue(null);
  trovaPdfRefertoMock.mockResolvedValue({
    refertoPdfPercorso: "ed-1/g-1.pdf",
    numero: 7,
    edizioneTorneoId: "ed-1",
  });
  generaUrlMock.mockResolvedValue("https://storage.test/firmato");
});

describe("scaricaRefertoPdfAction", () => {
  it("Admin o Dirigente: redirect all'URL firmato, con la sessione e il nome referto-gara-N.pdf", async () => {
    expect(await destinazione()).toBe("https://storage.test/firmato");
    expect(requireRuoloMock).toHaveBeenCalledWith(["ADMIN", "DIRIGENTE"]);
    expect(generaUrlMock).toHaveBeenCalledWith(supabaseFinto, "ed-1/g-1.pdf", "referto-gara-7.pdf");
  });

  it("altro Ruolo: nessuna lettura e nessun URL", async () => {
    requireRuoloMock.mockResolvedValue({ error: { code: "FORBIDDEN", message: "Non autorizzato." } });
    expect(await destinazione()).toBe("/app/torneo");
    expect(trovaPdfRefertoMock).not.toHaveBeenCalled();
    expect(generaUrlMock).not.toHaveBeenCalled();
  });

  it("gara senza PDF: si torna alla pagina tablet", async () => {
    trovaPdfRefertoMock.mockResolvedValue({ refertoPdfPercorso: null, numero: 7, edizioneTorneoId: "ed-1" });
    expect(await destinazione()).toBe("/app/torneo/ed-1/tablet");
    expect(generaUrlMock).not.toHaveBeenCalled();
  });

  it("gara inesistente: elenco dei tornei", async () => {
    trovaPdfRefertoMock.mockResolvedValue(null);
    expect(await destinazione()).toBe("/app/torneo");
  });

  it("URL negato dalla RLS o Storage giu': si torna alla pagina tablet, log con solo id e nome", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    generaUrlMock.mockRejectedValue(new Error("ed-1/g-1.pdf negato"));
    expect(await destinazione()).toBe("/app/torneo/ed-1/tablet");
    expect(spy.mock.calls).toEqual([["scaricaRefertoPdfAction", "g-1", "Error"]]);
    spy.mockRestore();
  });

  it("database giu': elenco dei tornei", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    trovaPdfRefertoMock.mockRejectedValue(new Error("db down"));
    expect(await destinazione()).toBe("/app/torneo");
    spy.mockRestore();
  });
});
