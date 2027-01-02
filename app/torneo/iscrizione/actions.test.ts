import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const creaRichiestaMock = vi.fn();
const inviaEmailMock = vi.fn();
vi.mock("@/lib/iscrizioni-torneo", () => ({
  creaRichiesta: creaRichiestaMock,
  violazioneUnicita: () => false,
}));
vi.mock("@/lib/email/invia-email", () => ({ inviaEmail: inviaEmailMock }));
// after(): eseguito subito, cosi' si vede cosa farebbe dopo la risposta.
const rimandati: Promise<unknown>[] = [];
vi.mock("next/server", () => ({ after: (f: () => Promise<unknown>) => rimandati.push(f()) }));
vi.mock("@/lib/blocco-db", () => ({
  bloccoNonOttenuto: (e: { code?: string }) => e.code === "P2028",
  MESSAGGIO_RIPROVA: "riprova tra poco",
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const { inviaIscrizioneAction } = await import("./actions");

function modulo(campi: Record<string, string> = {}) {
  const formData = new FormData();
  const base = {
    campoControllo: "",
    chiaveInvio: "11111111-2222-3333-4444-555555555555",
    apertoAlle: String(Date.now() - 60_000),
    societa: "Volley Prova",
    referenteNome: "Maria Rossi",
    referenteEmail: "maria@esempio.it",
    referenteTelefono: "3331234567",
    squadraCategoria0: "cat-1",
    squadraNome0: "Rossa",
    privacy: "on",
    ...campi,
  };
  for (const [k, v] of Object.entries(base)) formData.set(k, v);
  return formData;
}

const creata = {
  esito: "creata",
  codice: "ABCD2345",
  edizioneTorneoId: "ed-1",
  emailIscrizioni: "org@esempio.it",
  avvisa: true,
};

beforeEach(() => {
  vi.clearAllMocks();
  creaRichiestaMock.mockResolvedValue(creata);
});

describe("inviaIscrizioneAction", () => {
  it.each<Record<string, string>>([{ campoControllo: "spam" }, { chiaveInvio: "x" }, { apertoAlle: String(Date.now()) }])(
    "non salva nulla con %o",
    async (campi) => {
      const risultato = await inviaIscrizioneAction(undefined, modulo(campi));
      expect(risultato).toHaveProperty("error");
      expect(creaRichiestaMock).not.toHaveBeenCalled();
    }
  );

  it("avvisa solo l'organizzazione, senza i dati del referente", async () => {
    expect(await inviaIscrizioneAction(undefined, modulo())).toEqual({
      success: true,
      codice: "ABCD2345",
    });
    expect(inviaEmailMock).toHaveBeenCalledTimes(1);
    const email = inviaEmailMock.mock.calls[0][0];
    expect(email.destinatario).toBe("org@esempio.it");
    expect(email.testo).not.toMatch(/maria|3331234567|\/app\//i);
  });

  it("un errore di invio non cambia l'esito e non finisce nei log con dati", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    inviaEmailMock.mockRejectedValue(new Error("rifiutato maria@esempio.it"));
    expect(await inviaIscrizioneAction(undefined, modulo())).toHaveProperty("success");
    expect(JSON.stringify(log.mock.calls)).not.toContain("maria");
    log.mockRestore();
  });

  it("un errore del database non mostra dettagli interni", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    creaRichiestaMock.mockRejectedValue(new Error("tabella iscrizioni_torneo"));
    expect(await inviaIscrizioneAction(undefined, modulo())).toEqual({
      error: { code: "INTERNAL", message: expect.not.stringContaining("iscrizioni_torneo") },
    });
    log.mockRestore();
  });

  it("oltre il limite di richieste in un'ora non avvisa", async () => {
    creaRichiestaMock.mockResolvedValue({ ...creata, avvisa: false });
    expect(await inviaIscrizioneAction(undefined, modulo())).toHaveProperty("success");
    expect(inviaEmailMock).not.toHaveBeenCalled();
  });

  it("blocco non ottenuto: riprova tra poco, senza dettagli", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    creaRichiestaMock.mockRejectedValue({ code: "P2028", message: "interno" });
    expect(await inviaIscrizioneAction(undefined, modulo())).toEqual({
      error: { code: "OCCUPATO", message: "riprova tra poco" },
    });
    log.mockRestore();
  });

  it("stessa chiave: stessa conferma, senza un secondo avviso", async () => {
    creaRichiestaMock.mockResolvedValue({ esito: "gia-ricevuta", codice: "ABCD2345", identica: true });
    expect(await inviaIscrizioneAction(undefined, modulo())).toEqual({
      success: true,
      codice: "ABCD2345",
    });
    expect(inviaEmailMock).not.toHaveBeenCalled();
  });

  it("a iscrizioni chiuse lo dice", async () => {
    creaRichiestaMock.mockResolvedValue({ esito: "chiuse" });
    expect(await inviaIscrizioneAction(undefined, modulo())).toMatchObject({
      error: { code: "CHIUSE" },
    });
  });
});
