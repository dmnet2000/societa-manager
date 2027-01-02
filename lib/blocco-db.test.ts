import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const passi: unknown[] = [];
const tx = {
  $executeRaw: vi.fn(async (sql: TemplateStringsArray) => passi.push(sql.join("?"))),
  $queryRaw: vi.fn(async (sql: TemplateStringsArray) => passi.push(sql.join("?"))),
};
const transazione = vi.fn((f: (t: typeof tx) => unknown, opzioni: unknown) => {
  void opzioni;
  return f(tx);
});
vi.mock("@/lib/prisma", () => ({ clientPrisma: () => ({ $transaction: transazione }) }));

const { bloccoNonOttenuto, conBloccoCategoria } = await import("./blocco-db");

describe("blocco-db", () => {
  it("imposta il tempo massimo di attesa, poi blocca, poi opera", async () => {
    await conBloccoCategoria("cat-1", async () => passi.push("operazione"));
    expect(passi[0]).toBe("SET LOCAL lock_timeout = '2s'");
    expect(passi[1]).toContain("FOR UPDATE");
    expect(passi[2]).toBe("operazione");
    expect(transazione.mock.calls[0][1]).toEqual({ maxWait: 5000, timeout: 10000 });
  });

  it("riconosce il blocco non ottenuto", () => {
    expect(bloccoNonOttenuto({ code: "P2010", meta: { code: "55P03" } })).toBe(true);
    expect(bloccoNonOttenuto({ code: "P2028" })).toBe(true);
    expect(bloccoNonOttenuto(new Error("canceling statement due to lock timeout"))).toBe(true);
    expect(bloccoNonOttenuto({ code: "P2002" })).toBe(false);
    expect(bloccoNonOttenuto(null)).toBe(false);
  });
});
