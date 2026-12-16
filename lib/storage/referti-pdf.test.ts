import { describe, expect, it, vi, beforeEach } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("server-only", () => ({}));

const {
  BUCKET,
  cancellaPdfEdizione,
  caricaPdfReferto,
  generaUrlFirmatoPdfReferto,
  percorsoPdfReferto,
  rimuoviPdfReferti,
} = await import("./referti-pdf");

const upload = vi.fn();
const list = vi.fn();
const remove = vi.fn();
const createSignedUrl = vi.fn();
const from = vi.fn(() => ({ upload, list, remove, createSignedUrl }));
const client = { storage: { from } } as unknown as SupabaseClient;

/** File finti nel bucket, con list e remove coerenti. */
function bucketCon(percorsi: string[]) {
  const file = new Set(percorsi);
  list.mockImplementation(async (prefisso: string, { limit }: { limit: number }) => ({
    data: [...file]
      .filter((p) => p.startsWith(`${prefisso}/`))
      .slice(0, limit)
      .map((p) => ({ name: p.slice(prefisso.length + 1) })),
    error: null,
  }));
  remove.mockImplementation(async (daTogliere: string[]) => {
    const tolti = daTogliere.filter((p) => file.delete(p));
    return { data: tolti.map((name) => ({ name })), error: null };
  });
  return file;
}

beforeEach(() => {
  vi.clearAllMocks();
  list.mockReset();
  remove.mockReset();
});

describe("referti-pdf", () => {
  it("percorso con i soli id", () => {
    expect(percorsoPdfReferto("ed-1", "g-1")).toBe("ed-1/g-1.pdf");
  });

  it("carica come application/pdf con upsert, nel bucket giusto", async () => {
    upload.mockResolvedValue({ error: null });
    const byte = new Uint8Array([1, 2]);
    await caricaPdfReferto(client, "ed-1/g-1.pdf", byte);
    expect(from).toHaveBeenCalledWith("referti-pdf");
    expect(BUCKET).toBe("referti-pdf");
    expect(upload).toHaveBeenCalledWith("ed-1/g-1.pdf", byte, {
      contentType: "application/pdf",
      upsert: true,
    });
  });

  it("caricamento fallito: lancia senza il messaggio dello Storage", async () => {
    upload.mockResolvedValue({ error: { message: "SEGRETO" } });
    const errore = await caricaPdfReferto(client, "p", new Uint8Array()).catch((e: Error) => e);
    expect(errore).toBeInstanceOf(Error);
    expect((errore as Error).message).not.toContain("SEGRETO");
  });

  it("rimuoviPdfReferti: nulla senza percorsi, a blocchi di 100, lancia sull'errore", async () => {
    remove.mockResolvedValue({ data: [], error: null });
    await rimuoviPdfReferti(client, []);
    expect(remove).not.toHaveBeenCalled();
    await rimuoviPdfReferti(client, Array.from({ length: 150 }, (_, i) => `e/${i}.pdf`));
    expect(remove).toHaveBeenCalledTimes(2);
    remove.mockResolvedValue({ data: null, error: { message: "giu'" } });
    await expect(rimuoviPdfReferti(client, ["e/1.pdf"])).rejects.toThrow();
  });

  describe("rimuoviPdfReferti con la sessione dell'utente", () => {
    const sessione = { verificaNumero: true };
    it.each([
      ["nessun file cancellato", []],
      ["solo uno dei due", [{ name: "e/1.pdf" }]],
      ["data assente", null],
    ])("%s: lancia", async (_caso, data) => {
      remove.mockResolvedValue({ data, error: null });
      await expect(rimuoviPdfReferti(client, ["e/1.pdf", "e/2.pdf"], sessione)).rejects.toThrow();
    });

    it("tutti cancellati: non lancia", async () => {
      bucketCon(["e/1.pdf", "e/2.pdf"]);
      await expect(rimuoviPdfReferti(client, ["e/1.pdf", "e/2.pdf"], sessione)).resolves.toBeUndefined();
    });

    it("un blocco incompleto non ferma i successivi", async () => {
      const percorsi = Array.from({ length: 150 }, (_, i) => `e/${i}.pdf`);
      const file = bucketCon(percorsi.slice(1));
      await expect(rimuoviPdfReferti(client, percorsi, sessione)).rejects.toThrow();
      expect(file.size).toBe(0);
    });

    it("client di servizio (senza opzione): invariato", async () => {
      remove.mockResolvedValue({ data: [], error: null });
      await expect(rimuoviPdfReferti(client, ["e/1.pdf"])).resolves.toBeUndefined();
    });
  });

  describe("cancellaPdfEdizione", () => {
    it("prefisso vuoto: nessun file", async () => {
      bucketCon([]);
      await expect(cancellaPdfEdizione(client, "ed-1")).resolves.toBe(0);
      expect(remove).not.toHaveBeenCalled();
    });

    it("150 file in 2 pagine, e solo quelli del prefisso dell'Edizione", async () => {
      const miei = Array.from({ length: 150 }, (_, i) => `ed-1/g-${i}.pdf`);
      const file = bucketCon([...miei, "ed-2/g-1.pdf", "ed-10/g-1.pdf"]);
      await expect(cancellaPdfEdizione(client, "ed-1")).resolves.toBe(150);
      expect(remove).toHaveBeenCalledTimes(2);
      expect(remove.mock.calls[0]![0]).toHaveLength(100);
      expect(remove.mock.calls[1]![0]).toHaveLength(50);
      expect([...file].sort()).toEqual(["ed-10/g-1.pdf", "ed-2/g-1.pdf"]);
      expect(list).toHaveBeenCalledWith("ed-1", { limit: 100 });
    });

    it("errore a meta': lancia, e la ripetizione finisce il lavoro", async () => {
      const file = bucketCon(Array.from({ length: 150 }, (_, i) => `ed-1/g-${i}.pdf`));
      const vero = remove.getMockImplementation()!;
      remove
        .mockImplementationOnce(vero)
        .mockImplementationOnce(async () => ({ data: null, error: { message: "giu'" } }));
      await expect(cancellaPdfEdizione(client, "ed-1")).rejects.toThrow();
      expect(file.size).toBe(50);
      await expect(cancellaPdfEdizione(client, "ed-1")).resolves.toBe(50);
      expect(file.size).toBe(0);
    });

    it("elenco fallito: lancia", async () => {
      list.mockResolvedValue({ data: null, error: { message: "giu'" } });
      await expect(cancellaPdfEdizione(client, "ed-1")).rejects.toThrow();
    });

    it("remove senza errore ma che non cancella nulla (RLS): lancia al primo giro", async () => {
      list.mockResolvedValue({ data: [{ name: "a.pdf" }], error: null });
      remove.mockResolvedValue({ data: [], error: null });
      await expect(cancellaPdfEdizione(client, "ed-1")).rejects.toThrow();
      expect(remove).toHaveBeenCalledTimes(1);
    });

    it("si ferma dopo 100 giri", async () => {
      list.mockResolvedValue({ data: [{ name: "a.pdf" }], error: null });
      remove.mockResolvedValue({ data: [{ name: "a.pdf" }], error: null });
      await expect(cancellaPdfEdizione(client, "ed-1")).rejects.toThrow();
      expect(remove).toHaveBeenCalledTimes(100);
    });

    it.each(["", "a/b"])("prefisso %j rifiutato senza toccare lo Storage", async (id) => {
      await expect(cancellaPdfEdizione(client, id)).rejects.toThrow();
      expect(list).not.toHaveBeenCalled();
    });
  });

  it("URL firmato di 5 minuti con il nome del file", async () => {
    createSignedUrl.mockResolvedValue({ data: { signedUrl: "https://x/firmato" }, error: null });
    await expect(
      generaUrlFirmatoPdfReferto(client, "ed-1/g-1.pdf", "referto-gara-7.pdf")
    ).resolves.toBe("https://x/firmato");
    expect(createSignedUrl).toHaveBeenCalledWith("ed-1/g-1.pdf", 300, { download: "referto-gara-7.pdf" });
    createSignedUrl.mockResolvedValue({ data: null, error: { message: "negato" } });
    await expect(generaUrlFirmatoPdfReferto(client, "p", "f")).rejects.toThrow();
  });
});
