import { describe, expect, it, vi, beforeEach } from "vitest";
import { createHash } from "node:crypto";
// @ts-expect-error @types/node 20 non ha i tipi di node:sqlite (a runtime c'e': Node 22.13+).
import { DatabaseSync } from "node:sqlite";

vi.mock("server-only", () => ({}));

const queryRawMock = vi.fn();
const findUniqueMock = vi.fn();
vi.mock("@/lib/prisma", () => ({
  prisma: { $queryRaw: queryRawMock, partitaTorneo: { findUnique: findUniqueMock } },
}));

const { salvaRisultatoSet, salvaBackup, leggiBackup, garaRegistrata, backupConfermato } = await import(
  "./referto-in-corso"
);

const RICHIESTA = {
  registroId: "123e4567-e89b-42d3-a456-426614174000",
  casa: 25,
  ospite: 20,
  seqFinale: 50,
};

describe("salvaRisultatoSet", () => {
  beforeEach(() => vi.resetAllMocks());

  it("restituisce la riga scritta dall'upsert, con parametri e non testo concatenato", async () => {
    queryRawMock.mockResolvedValueOnce([{ numeroSet: 1, casa: 25, ospite: 20, seqFinale: 50 }]);

    await expect(salvaRisultatoSet("p-1", 2, 1, RICHIESTA)).resolves.toEqual({
      numeroSet: 1,
      casa: 25,
      ospite: 20,
      seqFinale: 50,
    });

    expect(queryRawMock).toHaveBeenCalledTimes(1);
    const [stringhe, ...valori] = queryRawMock.mock.calls[0] as [string[], ...unknown[]];
    expect(valori).toEqual(["p-1", 1, 25, 20, 50, RICHIESTA.registroId, 2]);
    const sql = stringhe.join("?");
    expect(sql).toContain("ON CONFLICT");
    expect(sql).toContain('"risultati_set_referto"."epoca" < EXCLUDED."epoca"');
    expect(sql).toContain('"risultati_set_referto"."epoca" = EXCLUDED."epoca"');
    expect(sql).toContain('"risultati_set_referto"."seqFinale" < EXCLUDED."seqFinale"');
  });

  it("con un invio vecchio legge e restituisce la riga salvata", async () => {
    queryRawMock
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ numeroSet: 1, casa: 25, ospite: 23, seqFinale: 90 }]);

    await expect(salvaRisultatoSet("p-1", 2, 1, RICHIESTA)).resolves.toEqual({
      numeroSet: 1,
      casa: 25,
      ospite: 23,
      seqFinale: 90,
    });
    expect(queryRawMock).toHaveBeenCalledTimes(2);
  });

  it("lancia se la riga non esiste nemmeno dopo l'upsert", async () => {
    queryRawMock.mockResolvedValue([]);
    await expect(salvaRisultatoSet("p-1", 2, 1, RICHIESTA)).rejects.toThrow();
  });
});

// La regola dell'upsert eseguita davvero: l'SQL di salvaRisultatoSet su SQLite
// in memoria (stessa forma ON CONFLICT ... WHERE ... RETURNING di Postgres, a
// parte le due funzioni sostituite qui sotto). Nessun database vero.
describe("salvaRisultatoSet: regola per epoca e seqFinale", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    const db = new DatabaseSync(":memory:");
    db.exec(`CREATE TABLE "risultati_set_referto" (
      "id" TEXT, "partitaTorneoId" TEXT, "numeroSet" INTEGER, "casa" INTEGER, "ospite" INTEGER,
      "seqFinale" INTEGER, "registroId" TEXT, "epoca" INTEGER, "createdAt" TEXT, "updatedAt" TEXT,
      UNIQUE ("partitaTorneoId", "numeroSet"))`);
    queryRawMock.mockImplementation(async (stringhe: readonly string[], ...valori: (string | number)[]) => {
      const sql = stringhe
        .join("?")
        .replace("gen_random_uuid()::text", "hex(randomblob(16))")
        .replaceAll("now()", "CURRENT_TIMESTAMP");
      return db.prepare(sql).all(...valori);
    });
  });

  const salva = (epoca: number, casa: number, seqFinale: number) =>
    salvaRisultatoSet("p-1", epoca, 1, { ...RICHIESTA, casa, seqFinale });

  it.each([
    ["epoca nuova, seqFinale minore: si aggiorna", 3, 10, true],
    ["epoca nuova, seqFinale uguale: si aggiorna", 3, 50, true],
    ["epoca nuova, seqFinale maggiore: si aggiorna", 3, 90, true],
    ["stessa epoca, seqFinale maggiore: si aggiorna", 2, 90, true],
    ["stessa epoca, seqFinale uguale: invariata", 2, 50, false],
    ["stessa epoca, seqFinale minore: invariata", 2, 10, false],
    ["epoca vecchia, seqFinale maggiore: invariata", 1, 90, false],
    ["epoca vecchia, seqFinale minore: invariata", 1, 10, false],
  ])("%s", async (_caso, epoca, seqFinale, scritta) => {
    await salva(2, 25, 50);
    const salvato = await salva(epoca, 27, seqFinale);
    expect(salvato).toMatchObject(scritta ? { casa: 27, seqFinale } : { casa: 25, seqFinale: 50 });
  });
});

describe("salvaBackup", () => {
  const BLOB = '{"v":1,"eventi":[]}';
  const HASH = createHash("sha256").update(BLOB, "utf8").digest("hex");
  const REGISTRO = "123e4567-e89b-42d3-a456-426614174000";
  const RICHIESTA = { registroId: REGISTRO, ultimoSeq: 10, hash: HASH, blob: BLOB };

  beforeEach(() => vi.resetAllMocks());

  it("con hash sbagliato non tocca il database", async () => {
    await expect(salvaBackup("p-1", 2, { ...RICHIESTA, hash: "0".repeat(64) })).resolves.toEqual({
      esito: "hash-errato",
    });
    expect(queryRawMock).not.toHaveBeenCalled();
  });

  it("restituisce la riga scritta, con parametri e regola di accettazione nell'SQL", async () => {
    queryRawMock.mockResolvedValueOnce([{ registroId: REGISTRO, ultimoSeq: 10 }]);

    await expect(salvaBackup("p-1", 2, RICHIESTA)).resolves.toEqual({
      esito: "ok",
      salvato: { registroId: REGISTRO, ultimoSeq: 10 },
    });

    expect(queryRawMock).toHaveBeenCalledTimes(1);
    const [stringhe, ...valori] = queryRawMock.mock.calls[0] as [string[], ...unknown[]];
    expect(valori).toEqual(["p-1", REGISTRO, 2, 10, HASH, BLOB]);
    const sql = stringhe.join("?");
    expect(sql).toContain('ON CONFLICT ("partitaTorneoId") DO UPDATE');
    expect(sql).toContain('"backup_referto"."epoca" < EXCLUDED."epoca"');
    expect(sql).toContain('"backup_referto"."registroId" = EXCLUDED."registroId"');
    expect(sql).toContain('"backup_referto"."ultimoSeq" < EXCLUDED."ultimoSeq"');
  });

  it("con un invio vecchio o ripetuto (stesso registro) restituisce il salvato", async () => {
    queryRawMock
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ registroId: REGISTRO, epoca: 2, ultimoSeq: 90 }]);
    await expect(salvaBackup("p-1", 2, RICHIESTA)).resolves.toEqual({
      esito: "ok",
      salvato: { registroId: REGISTRO, ultimoSeq: 90 },
    });
    expect(queryRawMock).toHaveBeenCalledTimes(2);
  });

  it("con un altro registro nella stessa epoca e' conflitto", async () => {
    queryRawMock
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ registroId: "223e4567-e89b-42d3-a456-426614174000", epoca: 2, ultimoSeq: 90 }]);
    await expect(salvaBackup("p-1", 2, RICHIESTA)).resolves.toEqual({ esito: "conflitto" });
  });

  it("lancia se la riga non esiste nemmeno dopo l'upsert", async () => {
    queryRawMock.mockResolvedValue([]);
    await expect(salvaBackup("p-1", 2, RICHIESTA)).rejects.toThrow();
  });
});

describe("leggiBackup", () => {
  beforeEach(() => vi.resetAllMocks());

  it("restituisce null senza riga", async () => {
    queryRawMock.mockResolvedValueOnce([]);
    await expect(leggiBackup("p-1")).resolves.toBeNull();
  });

  it("restituisce il backup salvato", async () => {
    queryRawMock.mockResolvedValueOnce([
      { registroId: "r", epoca: 2, ultimoSeq: 5, hash: "h", blob: "b" },
    ]);
    await expect(leggiBackup("p-1")).resolves.toEqual({
      registroId: "r",
      epoca: 2,
      ultimoSeq: 5,
      hash: "h",
      blob: "b",
    });
  });
});

describe("garaRegistrata (story 5.2)", () => {
  beforeEach(() => vi.resetAllMocks());

  it.each([
    ["senza marcatore", { refertoRegistroId: null }, false],
    ["con il marcatore", { refertoRegistroId: "r" }, true],
    ["partita inesistente", null, false],
    [
      "Edizione con i dati del referto cancellati (story 5.7)",
      { refertoRegistroId: null, edizioneTorneo: { datiRefertoCancellatiIl: new Date() } },
      true,
    ],
    [
      "Edizione senza cancellazione (story 5.7)",
      { refertoRegistroId: null, edizioneTorneo: { datiRefertoCancellatiIl: null } },
      false,
    ],
  ])("%s", async (_caso, riga, attesa) => {
    findUniqueMock.mockResolvedValue(riga);
    await expect(garaRegistrata("p-1")).resolves.toBe(attesa);
    expect(findUniqueMock).toHaveBeenCalledTimes(1);
    expect(findUniqueMock).toHaveBeenCalledWith({
      where: { id: "p-1" },
      select: {
        refertoRegistroId: true,
        edizioneTorneo: { select: { datiRefertoCancellatiIl: true } },
      },
    });
  });
});

describe("backupConfermato (story 5.2)", () => {
  beforeEach(() => vi.resetAllMocks());

  it.each([
    ["stesso registro, epoca e seq", { registroId: "r", epoca: 2, ultimoSeq: 10 }, true],
    ["altro registro", { registroId: "altro", epoca: 2, ultimoSeq: 10 }, false],
    ["altra epoca", { registroId: "r", epoca: 1, ultimoSeq: 10 }, false],
    ["seq indietro", { registroId: "r", epoca: 2, ultimoSeq: 9 }, false],
    ["seq avanti", { registroId: "r", epoca: 2, ultimoSeq: 11 }, false],
    ["nessun backup", undefined, false],
  ])("%s", async (_caso, riga, attesa) => {
    queryRawMock.mockResolvedValueOnce(riga === undefined ? [] : [riga]);
    await expect(backupConfermato("p-1", 2, "r", 10)).resolves.toBe(attesa);
  });
});
