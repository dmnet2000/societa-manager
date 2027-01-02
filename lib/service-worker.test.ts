import { readFileSync } from "node:fs";
import path from "node:path";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

// public/sw.js eseguito con un "self" finto: si prova solo la navigazione.
const codice = readFileSync(path.resolve(__dirname, "../public/sw.js"), "utf8");

async function naviga(rispostaRete: { ok: boolean; type: string } | Error) {
  const ascoltatori: Record<string, (evento: unknown) => void> = {};
  const offline = { pagina: "offline" };
  runInNewContext(codice, {
    self: {
      addEventListener: (nome: string, f: (evento: unknown) => void) => {
        ascoltatori[nome] = f;
      },
    },
    caches: { match: async () => offline },
    fetch: async () => {
      if (rispostaRete instanceof Error) throw rispostaRete;
      return rispostaRete;
    },
  });
  let risposta: Promise<unknown> | undefined;
  ascoltatori.fetch({
    request: { mode: "navigate", url: "https://esempio.test/app" },
    respondWith: (p: Promise<unknown>) => {
      risposta = p;
    },
  });
  return { risposta: await risposta, offline };
}

describe("service worker, navigazioni", () => {
  it("restituisce un redirect com'era", async () => {
    const redirect = { ok: false, type: "opaqueredirect" };
    expect((await naviga(redirect)).risposta).toBe(redirect);
  });

  it("restituisce una risposta riuscita", async () => {
    const ok = { ok: true, type: "basic" };
    expect((await naviga(ok)).risposta).toBe(ok);
  });

  it("mostra la pagina offline su errore del server o rete assente", async () => {
    for (const caso of [{ ok: false, type: "basic" }, new Error("rete")]) {
      const { risposta, offline } = await naviga(caso);
      expect(risposta).toBe(offline);
    }
  });

  it("ha una cache con versione nuova", () => {
    expect(codice).toContain('"societa-manager-v2"');
  });
});
