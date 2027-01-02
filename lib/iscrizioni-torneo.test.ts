import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// Transazione finta: si prova l'ordine blocco-controlli-scrittura.
const passi: string[] = [];
const riga = {
  categoriaTorneoId: "cat-1",
  nome: "Rossa",
  stato: "IN_ATTESA",
  squadraTorneoId: null as string | null,
  iscrizione: { referenteNome: "M", referenteEmail: "m@x.it", referenteTelefono: "123456" },
};
const tx = {
  $executeRaw: vi.fn(async () => 0),
  $queryRaw: vi.fn(async () => {
    passi.push("blocco");
    return [];
  }),
  squadraIscrizioneTorneo: { findFirst: vi.fn(), updateMany: vi.fn() },
  categoriaTorneo: { findUnique: vi.fn(async () => ({ numeroMassimoSquadre: 2 })) },
  squadraTorneo: {
    count: vi.fn(async () => {
      passi.push("conta");
      return 1;
    }),
    create: vi.fn(async () => ({ id: "squadra-1" })),
  },
  partitaTorneo: { count: vi.fn(async () => 0) },
};
vi.mock("@/lib/prisma", () => ({
  prisma: {},
  clientPrisma: () => ({ $transaction: (f: (t: typeof tx) => unknown) => f(tx) }),
}));

const { confermaSquadraIscritta } = await import("./iscrizioni-torneo");
const conferma = () => confermaSquadraIscritta("s-1", "ed-1", "GIRONE_A");

beforeEach(() => {
  passi.length = 0;
  vi.clearAllMocks();
  tx.squadraIscrizioneTorneo.findFirst.mockResolvedValue(riga);
  tx.squadraIscrizioneTorneo.updateMany.mockResolvedValue({ count: 1 });
});

describe("confermaSquadraIscritta", () => {
  it("blocca la Categoria prima di contare i posti, poi crea e collega", async () => {
    expect(await conferma()).toEqual({ esito: "ok", categoriaTorneoId: "cat-1" });
    expect(passi).toEqual(["blocco", "conta"]);
    expect(tx.squadraIscrizioneTorneo.updateMany.mock.calls[0][0].data).toEqual({
      stato: "CONFERMATA",
      squadraTorneoId: "squadra-1",
    });
  });

  it("non crea una seconda squadra se dopo il blocco risulta gia' confermata", async () => {
    tx.squadraIscrizioneTorneo.findFirst
      .mockResolvedValueOnce(riga)
      .mockResolvedValueOnce({ ...riga, stato: "CONFERMATA", squadraTorneoId: "altra" });
    expect(await conferma()).toEqual({ esito: "gia-decisa" });
    expect(tx.squadraTorneo.create).not.toHaveBeenCalled();
  });

  it("rispetta posti e calendario", async () => {
    tx.squadraTorneo.count.mockResolvedValueOnce(2);
    expect(await conferma()).toEqual({ esito: "piena", massimo: 2 });
    tx.partitaTorneo.count.mockResolvedValueOnce(1);
    expect(await conferma()).toEqual({ esito: "calendario" });
    expect(tx.squadraTorneo.create).not.toHaveBeenCalled();
  });

  it("se la richiesta viene decisa nel frattempo annulla tutto", async () => {
    tx.squadraIscrizioneTorneo.updateMany.mockResolvedValueOnce({ count: 0 });
    expect(await conferma()).toEqual({ esito: "gia-decisa" });
  });
});
