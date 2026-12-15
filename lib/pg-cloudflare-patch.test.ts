import { createRequire } from "node:module";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

// Verifica patches/pg-cloudflare+1.4.0.patch: senza, una scrittura Postgres
// grande passa in un solo pezzo al socket di Cloudflare e la connessione si
// chiude (vedi docs/deploy-produzione.md).

// Percorso del file e non nome del pacchetto: su Node gli "exports" di
// pg-cloudflare darebbero dist/empty.js, il worker usa invece dist/index.js.
const { CloudflareSocket } = createRequire(import.meta.url)(
  "../node_modules/pg-cloudflare/dist/index.js",
);

const PEZZO = 16384;

type Scrittura = {
  pezzo: Uint8Array;
  risolvi: () => void;
  rifiuta: (errore: Error) => void;
};

function creaSocket() {
  const scritture: Scrittura[] = [];
  const socket = new CloudflareSocket(false);
  socket._cfWriter = {
    write(pezzo: Uint8Array) {
      return new Promise<void>((risolvi, rifiuta) => {
        scritture.push({ pezzo, risolvi: () => risolvi(), rifiuta });
      });
    },
  };
  return { socket, scritture };
}

// Un giro completo dell'event loop: le promise sono assestate e Node ha gia'
// segnalato eventuali rifiuti non gestiti.
const assesta = () => new Promise<void>((fine) => setTimeout(fine, 0));

describe("pg-cloudflare: scritture spezzate in pezzi da 16 KB", () => {
  const nonGestite: unknown[] = [];
  const annota = (motivo: unknown) => {
    nonGestite.push(motivo);
  };

  beforeEach(() => {
    nonGestite.length = 0;
    process.on("unhandledRejection", annota);
  });

  afterEach(() => {
    process.off("unhandledRejection", annota);
  });

  it("spezza un buffer da 100 KB e chiama la callback una volta, alla fine", async () => {
    const { socket, scritture } = creaSocket();
    const dati = Buffer.from(Array.from({ length: 100 * 1024 }, (_, i) => i % 251));
    const chiamate: unknown[][] = [];

    socket.write(dati, "utf8", (...argomenti: unknown[]) => chiamate.push(argomenti));

    expect(scritture).toHaveLength(Math.ceil(dati.length / PEZZO));
    expect(scritture.every(({ pezzo }) => pezzo.length <= PEZZO)).toBe(true);
    expect(Buffer.concat(scritture.map(({ pezzo }) => pezzo)).equals(dati)).toBe(true);

    scritture.slice(0, -1).forEach(({ risolvi }) => risolvi());
    await assesta();
    expect(chiamate).toHaveLength(0);

    scritture[scritture.length - 1].risolvi();
    await assesta();
    expect(chiamate).toEqual([[]]);
  });

  it("lascia in un solo pezzo un buffer da 1 KB", async () => {
    const { socket, scritture } = creaSocket();
    const dati = Buffer.alloc(1024, 7);
    const chiamate: unknown[][] = [];

    socket.write(dati, "utf8", (...argomenti: unknown[]) => chiamate.push(argomenti));

    expect(scritture).toHaveLength(1);
    expect(Buffer.from(scritture[0].pezzo).equals(dati)).toBe(true);

    scritture[0].risolvi();
    await assesta();
    expect(chiamate).toEqual([[]]);
  });

  it("passa l'errore di un pezzo alla callback una volta sola, senza rifiuti non gestiti", async () => {
    const { socket, scritture } = creaSocket();
    const chiamate: unknown[][] = [];
    const errore = new Error("socket chiuso");

    socket.write(Buffer.alloc(3 * PEZZO), "utf8", (...argomenti: unknown[]) =>
      chiamate.push(argomenti),
    );
    expect(scritture).toHaveLength(3);

    scritture[0].risolvi();
    scritture[1].rifiuta(errore);
    scritture[2].rifiuta(new Error("errore successivo"));
    await assesta();

    expect(chiamate).toEqual([[errore]]);
    expect(nonGestite).toEqual([]);
  });

  it("converte e spezza allo stesso modo una stringa", async () => {
    const { socket, scritture } = creaSocket();
    const testo = "à".repeat(20000); // 40000 byte in UTF-8
    let chiamate = 0;

    socket.write(testo, "utf8", () => chiamate++);

    expect(scritture).toHaveLength(3);
    expect(scritture.every(({ pezzo }) => pezzo.length <= PEZZO)).toBe(true);
    expect(Buffer.concat(scritture.map(({ pezzo }) => pezzo)).toString("utf8")).toBe(testo);

    scritture.forEach(({ risolvi }) => risolvi());
    await assesta();
    expect(chiamate).toBe(1);
  });
});
