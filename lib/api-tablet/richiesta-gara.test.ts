import { describe, expect, it, vi, beforeEach } from "vitest";
import { NextResponse } from "next/server";
import { HEADER_VERSIONE_APP } from "./contratto";

vi.mock("server-only", () => ({}));

const autorizzaMock = vi.fn();
vi.mock("./gare-tablet", () => ({ autorizzaGaraTablet: autorizzaMock }));

const { autorizzaRichiestaGara, leggiCorpoJson } = await import("./richiesta-gara");

function richiesta(corpo = "{}", query = "?epoca=2") {
  return new Request(`https://example.test/api/tablet/v1/gare/p-1/backup${query}`, {
    method: "PUT",
    headers: { authorization: "Bearer a.b.c", [HEADER_VERSIONE_APP]: "1" },
    body: corpo,
  });
}

describe("preambolo delle rotte di una gara", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    autorizzaMock.mockResolvedValue({ ok: true });
  });

  it("autorizza sulla gara e sull'epoca senza leggere il corpo", async () => {
    const request = richiesta();
    const esito = await autorizzaRichiestaGara(request, Promise.resolve({ garaId: "p-1" }));
    expect(esito).toEqual({ ok: true, params: { garaId: "p-1" }, epoca: 2 });
    expect(autorizzaMock).toHaveBeenCalledWith(request, "p-1", 2);
    expect(request.bodyUsed).toBe(false);
  });

  it("senza autorizzazione restituisce la sua risposta e il corpo resta non letto", async () => {
    const rifiuto = NextResponse.json({}, { status: 401 });
    autorizzaMock.mockResolvedValue({ ok: false, risposta: rifiuto });
    const request = richiesta("{rotto");
    const esito = await autorizzaRichiestaGara(request, Promise.resolve({ garaId: "p-1" }));
    expect(esito.ok === false && esito.risposta).toBe(rifiuto);
    expect(request.bodyUsed).toBe(false);
  });

  it("legge il corpo JSON, o risponde 400 VALIDATION se non lo e'", async () => {
    expect(await leggiCorpoJson(richiesta('{"a":1}'))).toEqual({ ok: true, json: { a: 1 } });
    const esito = await leggiCorpoJson(richiesta("{rotto"));
    if (esito.ok) throw new Error("atteso un errore");
    expect(esito.risposta.status).toBe(400);
    expect((await esito.risposta.json()).error.code).toBe("VALIDATION");
  });
});
