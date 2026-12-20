import "server-only";
import type { NextResponse } from "next/server";
import { leggiEpocaRichiesta } from "./epoca-richiesta";
import { autorizzaGaraTablet } from "./gare-tablet";
import { rispostaErroreTablet } from "./risposta-errore";
import { verificaVersioneApp } from "./versione-app";

// Preambolo comune delle rotte di una gara (`risultati-set`, `backup`,
// `chiusura`, `pdf-referto`), in due passi da chiamare in quest'ordine: prima
// autorizzaRichiestaGara, poi la lettura del corpo: leggiCorpoJson per
// `risultati-set`, `backup` e `chiusura`, leggiCorpoLimitato (nella rotta, con
// un limite di dimensione) per `pdf-referto`. L'ordine conta: chi non e'
// autorizzato non fa leggere il corpo.

export type EsitoRichiestaGara<P> =
  | { ok: true; params: P; epoca: number }
  | { ok: false; risposta: NextResponse };

// Versione dell'app (426), epoca della query (400), poi autorizzazione sulla gara.
export async function autorizzaRichiestaGara<P extends { garaId: string }>(
  request: Request,
  params: Promise<P>
): Promise<EsitoRichiestaGara<P>> {
  const versione = verificaVersioneApp(request);
  if (!versione.ok) return versione;

  const letti = await params;
  const esitoEpoca = leggiEpocaRichiesta(request);
  if (!esitoEpoca.ok) return esitoEpoca;
  const { epoca } = esitoEpoca;

  const autorizzazione = await autorizzaGaraTablet(request, letti.garaId, epoca);
  if (!autorizzazione.ok) return autorizzazione;

  return { ok: true, params: letti, epoca };
}

export type EsitoCorpoJson = { ok: true; json: unknown } | { ok: false; risposta: NextResponse };

// Corpo della richiesta come JSON, ancora da validare.
export async function leggiCorpoJson(request: Request): Promise<EsitoCorpoJson> {
  try {
    return { ok: true, json: await request.json() };
  } catch {
    return {
      ok: false,
      risposta: rispostaErroreTablet("VALIDATION", "Corpo della richiesta non valido.", 400),
    };
  }
}
