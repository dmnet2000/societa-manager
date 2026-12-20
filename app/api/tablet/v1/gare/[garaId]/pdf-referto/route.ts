import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import type { NextResponse } from "next/server";
import {
  DIMENSIONE_MASSIMA_PDF_REFERTO,
  LUNGHEZZA_MASSIMA_PDF_BASE64,
  leggiRichiestaPdfReferto,
  type RichiestaPdfReferto,
  type RispostaPdfReferto,
} from "@/lib/api-tablet/contratto";
import { autorizzaRichiestaGara } from "@/lib/api-tablet/richiesta-gara";
import {
  erroreInternoTablet,
  rispostaErroreTablet,
  rispostaGaraChiusa,
  rispostaJsonTablet,
} from "@/lib/api-tablet/risposta-errore";
import { createAdminClient } from "@/lib/auth-admin/client";
import {
  caricaPdfReferto,
  percorsoPdfReferto,
  rimuoviPdfReferti,
} from "@/lib/storage/referti-pdf";
import { pulisciRefertoInCorso } from "@/lib/referto-in-corso";
import { segnaPdfArchiviato, trovaGaraPerPdfReferto } from "@/lib/torneo";

// PUT /api/tablet/v1/gare/{garaId}/pdf-referto?epoca=N: archivia il PDF del
// referto firmato nel bucket privato (story 5.7; AD-17, AD-18). Idempotente sul
// marcatore della chiusura (registroId, ultimoSeq): vince il primo PDF
// arrivato. Non legge e non richiede il backup. Il PDF contiene nomi: byte,
// base64 e hash mai nei log ne' nei messaggi.

// Margine per gli altri campi del JSON attorno al base64.
const MARGINE_CORPO = 1024;
const CORPO_MASSIMO = LUNGHEZZA_MASSIMA_PDF_BASE64 + MARGINE_CORPO;

function troppoGrande(): NextResponse {
  return rispostaErroreTablet("VALIDATION", "PDF troppo grande.", 400);
}

// Il corpo come JSON, letto al piu' fino a CORPO_MASSIMO byte. Content-Length
// serve solo a rifiutare prima di leggere: se manca o non e' un numero (corpo a
// blocchi, altro client) la richiesta si accetta e il limite vale sui byte letti.
async function leggiCorpoLimitato(
  request: Request
): Promise<{ ok: true; json: unknown } | { ok: false; risposta: NextResponse }> {
  const dichiarata = request.headers.get("content-length")?.trim();
  if (dichiarata !== undefined && /^[0-9]+$/.test(dichiarata) && Number(dichiarata) > CORPO_MASSIMO) {
    return { ok: false, risposta: troppoGrande() };
  }
  if (request.body === null) return { ok: false, risposta: nonValido() };
  const lettore = request.body.getReader();
  const decodifica = new TextDecoder();
  let testo = "";
  let letti = 0;
  try {
    for (;;) {
      const { done, value } = await lettore.read();
      if (done) break;
      letti += value.byteLength;
      if (letti > CORPO_MASSIMO) {
        void lettore.cancel().catch(() => {});
        return { ok: false, risposta: troppoGrande() };
      }
      testo += decodifica.decode(value, { stream: true });
    }
    return { ok: true, json: JSON.parse(testo + decodifica.decode()) as unknown };
  } catch {
    return { ok: false, risposta: nonValido() };
  }
}

function confermato({ registroId, ultimoSeq }: RichiestaPdfReferto): NextResponse {
  const corpo: RispostaPdfReferto = { registroId, ultimoSeq };
  return rispostaJsonTablet(corpo);
}

// Story 5.8 (AD-14): con il PDF al sicuro si cancellano backup e risultati dei
// set, se la gara e' registrata (decide l'SQL). Se la pulizia fallisce si
// risponde 500: il tablet ritenta e ripassa dal ramo "gia' archiviato".
async function confermatoDopoPulizia(garaId: string, richiesta: RichiestaPdfReferto): Promise<NextResponse> {
  try {
    await pulisciRefertoInCorso(garaId);
  } catch {
    console.error("api-tablet INTERNAL motivo=PULIZIA_REFERTO");
    return erroreInternoTablet();
  }
  return confermato(richiesta);
}

function nonValido(): NextResponse {
  return rispostaErroreTablet("VALIDATION", "Dati del PDF non validi.", 400);
}

function rispostaDatiCancellati(): NextResponse {
  return rispostaErroreTablet(
    "GARA_CHIUSA",
    "I dati del referto di questa edizione sono stati cancellati.",
    409
  );
}

/** I byte del PDF, o `undefined` se non sono un PDF intero con l'hash dichiarato. */
function byteDelPdf({ pdf, hash }: RichiestaPdfReferto): Buffer | undefined {
  const byte = Buffer.from(pdf, "base64");
  if (byte.length < 1 || byte.length > DIMENSIONE_MASSIMA_PDF_REFERTO) return undefined;
  if (byte.subarray(0, 5).toString("latin1") !== "%PDF-") return undefined;
  if (!byte.subarray(-1024).toString("latin1").includes("%%EOF")) return undefined;
  if (createHash("sha256").update(byte).digest("hex") !== hash) return undefined;
  return byte;
}

export async function PUT(request: Request, { params }: { params: Promise<{ garaId: string }> }) {
  const preambolo = await autorizzaRichiestaGara(request, params);
  if (!preambolo.ok) return preambolo.risposta;
  const { garaId } = preambolo.params;

  const corpoJson = await leggiCorpoLimitato(request);
  if (!corpoJson.ok) return corpoJson.risposta;
  const richiesta = leggiRichiestaPdfReferto(corpoJson.json);
  if (richiesta === undefined) return nonValido();
  const byte = byteDelPdf(richiesta);
  if (byte === undefined) return nonValido();
  const { registroId, ultimoSeq } = richiesta;

  try {
    const gara = await trovaGaraPerPdfReferto(garaId);
    if (!gara) return rispostaErroreTablet("VALIDATION", "Incontro non trovato.", 400);
    if (gara.refertoRegistroId == null) {
      return rispostaErroreTablet("CONFLITTO", "La gara non è ancora chiusa sul server.", 409);
    }
    if (gara.refertoRegistroId !== registroId || gara.refertoUltimoSeq !== ultimoSeq) {
      return rispostaGaraChiusa();
    }
    if (gara.refertoPdfPercorso != null) return await confermatoDopoPulizia(garaId, richiesta);
    if (gara.edizioneTorneo.datiRefertoCancellatiIl != null) return rispostaDatiCancellati();

    const admin = createAdminClient();
    const percorso = percorsoPdfReferto(gara.edizioneTorneoId, garaId);
    await caricaPdfReferto(admin, percorso, byte);

    const { count } = await segnaPdfArchiviato(garaId, registroId, ultimoSeq, percorso);
    if (count === 0) {
      const dopo = await trovaGaraPerPdfReferto(garaId);
      if (
        dopo?.refertoPdfPercorso != null &&
        dopo.refertoRegistroId === registroId &&
        dopo.refertoUltimoSeq === ultimoSeq
      ) {
        return await confermatoDopoPulizia(garaId, richiesta);
      }
      if (dopo?.edizioneTorneo.datiRefertoCancellatiIl != null) {
        // "Cancella le rose" durante l'upload: l'oggetto appena caricato va via.
        try {
          await rimuoviPdfReferti(admin, [percorso]);
        } catch {
          console.error("api-tablet motivo=PDF_REFERTO_RIMOZIONE");
        }
        return rispostaDatiCancellati();
      }
      console.error("api-tablet INTERNAL motivo=PDF_REFERTO_NON_SEGNATO");
      return erroreInternoTablet();
    }

    revalidatePath(`/app/torneo/${gara.edizioneTorneoId}/tablet`);
    return await confermatoDopoPulizia(garaId, richiesta);
  } catch {
    console.error("api-tablet INTERNAL motivo=PDF_REFERTO");
    return erroreInternoTablet();
  }
}
