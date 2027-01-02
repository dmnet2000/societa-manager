import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// creaRichiesta: letture senza blocco ("fuori") e transazione finta ("tx").
function finto() {
  return {
    edizioneTorneo: { findFirst: vi.fn(), findUnique: vi.fn() },
    categoriaTorneo: { findMany: vi.fn() },
    iscrizioneTorneo: { findUnique: vi.fn(), count: vi.fn(), create: vi.fn() },
  };
}
const fuori = finto();
const tx = { ...finto(), $executeRaw: vi.fn(), $queryRaw: vi.fn() };
const transazione = vi.fn((f: (t: typeof tx) => unknown) => f(tx));
vi.mock("@/lib/prisma", () => ({
  prisma: fuori,
  clientPrisma: () => ({ $transaction: transazione }),
}));

const { creaRichiesta } = await import("./iscrizioni-torneo");

const ADESSO = new Date("2027-01-02T10:00:00Z");
const EDIZIONE = {
  id: "ed-1",
  iscrizioniAperte: true,
  chiusuraIscrizioni: null,
  emailIscrizioni: "org@esempio.it",
};
const dati = {
  societa: "Volley Prova",
  referenteNome: "Maria Rossi",
  referenteEmail: "maria@esempio.it",
  referenteTelefono: "3331234567",
  note: null,
  squadre: [{ categoriaTorneoId: "cat-1", nome: "Rossa" }],
};
const salvata = { ...dati, codice: "ABCD2345", squadre: [{ ...dati.squadre[0], ordine: 0 }] };
const categoria = (squadre = 0, id = "cat-1") => ({
  id,
  nome: "U14",
  numeroMassimoSquadre: 4,
  _count: { squadre, partite: 0 },
});

// Quanti risultati dare a ciascun tipo di conteggio.
let perEmail = 0;
let inAttesa = 0;
let nellOra = 0;
const conta = async ({ where }: { where: Record<string, unknown> }) =>
  "referenteEmail" in where ? perEmail : "squadre" in where ? inAttesa : nellOra;

beforeEach(() => {
  vi.resetAllMocks();
  perEmail = inAttesa = nellOra = 0;
  transazione.mockImplementation((f) => f(tx));
  tx.$queryRaw.mockResolvedValue([{ id: "ed-1" }]);
  for (const db of [fuori, tx]) {
    db.edizioneTorneo.findFirst.mockResolvedValue(EDIZIONE);
    db.edizioneTorneo.findUnique.mockResolvedValue(EDIZIONE);
    db.categoriaTorneo.findMany.mockResolvedValue([categoria()]);
    db.iscrizioneTorneo.findUnique.mockResolvedValue(null);
    db.iscrizioneTorneo.count.mockImplementation(conta);
  }
});

const invia = () => creaRichiesta("chiave-1", dati, ADESSO);

describe("creaRichiesta", () => {
  it("salva richiesta e squadre sotto blocco e chiede l'avviso", async () => {
    expect(await invia()).toMatchObject({
      esito: "creata",
      edizioneTorneoId: "ed-1",
      emailIscrizioni: "org@esempio.it",
      avvisa: true,
    });
    expect(String(tx.$executeRaw.mock.calls[0][0])).toContain("lock_timeout");
    expect(tx.iscrizioneTorneo.create.mock.calls[0][0].data).toMatchObject({
      chiaveInvio: "chiave-1",
      squadre: { create: [{ categoriaTorneoId: "cat-1", nome: "Rossa", ordine: 0 }] },
    });
  });

  it.each([
    [10, true],
    [11, false],
  ])("con %i richieste nell'ultima ora avvisa=%s", async (numero, avvisa) => {
    nellOra = numero;
    expect(await invia()).toMatchObject({ esito: "creata", avvisa });
  });

  it.each([
    ["identica", salvata, true],
    ["diversa", { ...salvata, societa: "Altra" }, false],
  ])("chiave gia' presente, richiesta %s: nessuna transazione", async (_caso, riga, identica) => {
    fuori.iscrizioneTorneo.findUnique.mockResolvedValue(riga);
    expect(await invia()).toEqual({ esito: "gia-ricevuta", codice: "ABCD2345", identica });
    expect(transazione).not.toHaveBeenCalled();
  });

  it("chiave comparsa mentre si aspettava il blocco", async () => {
    tx.iscrizioneTorneo.findUnique.mockResolvedValue(salvata);
    expect(await invia()).toMatchObject({ esito: "gia-ricevuta", identica: true });
    expect(tx.iscrizioneTorneo.create).not.toHaveBeenCalled();
  });

  it.each([
    ["nessuna Edizione aperta", null],
    ["chiusura passata", { ...EDIZIONE, chiusuraIscrizioni: new Date("2027-01-01T00:00:00Z") }],
  ])("%s: chiuse senza transazione", async (_caso, edizione) => {
    fuori.edizioneTorneo.findFirst.mockResolvedValue(edizione);
    expect(await invia()).toEqual({ esito: "chiuse" });
    expect(transazione).not.toHaveBeenCalled();
  });

  it("chiusura durante l'invio", async () => {
    tx.$queryRaw.mockResolvedValue([]);
    expect(await invia()).toEqual({ esito: "chiuse" });
    expect(tx.iscrizioneTorneo.create).not.toHaveBeenCalled();
  });

  it.each([
    ["di un'altra Edizione", categoria(0, "cat-9"), "non è disponibile"],
    ["piena", categoria(4), "Posti esauriti"],
  ])("categoria %s", async (_caso, trovata, testo) => {
    fuori.categoriaTorneo.findMany.mockResolvedValue([trovata]);
    expect(await invia()).toMatchObject({
      esito: "categoria",
      messaggio: expect.stringContaining(testo),
    });
    expect(transazione).not.toHaveBeenCalled();
  });

  it("limite per email", async () => {
    perEmail = 5;
    expect(await invia()).toEqual({ esito: "troppe-email" });
    expect(transazione).not.toHaveBeenCalled();
  });

  it("tetto delle richieste in attesa", async () => {
    inAttesa = 300;
    expect(await invia()).toEqual({ esito: "troppe-in-attesa" });
    expect(transazione).not.toHaveBeenCalled();
  });

  it("limite raggiunto da un invio arrivato prima del blocco", async () => {
    tx.iscrizioneTorneo.count.mockResolvedValue(5);
    expect(await invia()).toEqual({ esito: "troppe-email" });
    expect(tx.iscrizioneTorneo.create).not.toHaveBeenCalled();
  });
});
