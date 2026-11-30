import { revalidatePath } from "next/cache";
import type { NextResponse } from "next/server";
import {
  leggiRichiestaChiusura,
  type RichiestaChiusura,
  type RispostaChiusura,
} from "@/lib/api-tablet/contratto";
import { autorizzaRichiestaGara, leggiCorpoJson } from "@/lib/api-tablet/richiesta-gara";
import {
  erroreInternoTablet,
  rispostaErroreTablet,
  rispostaGaraChiusa,
  rispostaJsonTablet,
} from "@/lib/api-tablet/risposta-errore";
import { backupConfermato } from "@/lib/referto-in-corso";
import {
  completaFinaliPartitaRegistrata,
  registraRisultatoReferto,
} from "@/lib/registrazione-risultato-torneo";
import { trovaPartitaTorneoPerId } from "@/lib/torneo";

// PUT /api/tablet/v1/gare/{garaId}/chiusura?epoca=N: registra in Societa'
// Manager il risultato di un referto firmato (story 5.2; AD-7, AD-9, AD-10,
// AD-11). Ripetibile: la stessa chiusura (registroId, ultimoSeq) risponde 200.
// Il refertista e' un nome: mai nei log ne' nei messaggi.

type Partita = NonNullable<Awaited<ReturnType<typeof trovaPartitaTorneoPerId>>>;

// Le stesse pagine del form del risultato (salvaRisultatoPartitaTorneoAction).
function rivalida(edizioneTorneoId: string, categoriaTorneoId: string): void {
  revalidatePath(`/app/torneo/${edizioneTorneoId}/${categoriaTorneoId}/risultati`);
  revalidatePath(`/app/torneo/${edizioneTorneoId}/${categoriaTorneoId}/tabellone`);
}

function confermata({ registroId, ultimoSeq }: RichiestaChiusura): NextResponse {
  const corpo: RispostaChiusura = { registroId, ultimoSeq };
  return rispostaJsonTablet(corpo);
}

// Gara con il marcatore: la stessa chiusura completa cio' che puo' mancare (le
// finali) e conferma; un altro registro o un altro seq non cambiano nulla.
async function giaRegistrata(partita: Partita, richiesta: RichiestaChiusura): Promise<NextResponse> {
  if (
    partita.refertoRegistroId !== richiesta.registroId ||
    partita.refertoUltimoSeq !== richiesta.ultimoSeq
  ) {
    return rispostaGaraChiusa();
  }
  const completata = await completaFinaliPartitaRegistrata(partita);
  if (completata) rivalida(completata.edizioneTorneoId, partita.categoriaTorneoId);
  return confermata(richiesta);
}

export async function PUT(request: Request, { params }: { params: Promise<{ garaId: string }> }) {
  const preambolo = await autorizzaRichiestaGara(request, params);
  if (!preambolo.ok) return preambolo.risposta;
  const { garaId } = preambolo.params;
  const { epoca } = preambolo;

  const corpoJson = await leggiCorpoJson(request);
  if (!corpoJson.ok) return corpoJson.risposta;
  const richiesta = leggiRichiestaChiusura(corpoJson.json);
  if (richiesta === undefined) {
    return rispostaErroreTablet("VALIDATION", "Dati della chiusura non validi.", 400);
  }
  const { registroId, ultimoSeq, set, refertista } = richiesta;

  try {
    const partita = await trovaPartitaTorneoPerId(garaId);
    if (!partita) return rispostaErroreTablet("VALIDATION", "Incontro non trovato.", 400);
    if (partita.refertoRegistroId != null) return await giaRegistrata(partita, richiesta);

    if (!(await backupConfermato(garaId, epoca, registroId, ultimoSeq))) {
      return rispostaErroreTablet(
        "CONFLITTO",
        "Il backup di questa gara non è ancora arrivato sul server.",
        409
      );
    }

    const esito = await registraRisultatoReferto({
      id: garaId,
      categoriaTorneoId: partita.categoriaTorneoId,
      set,
      referto: { registroId, ultimoSeq, refertista },
    });
    if ("error" in esito) {
      // Un'altra richiesta puo' aver registrato nel frattempo: vale il marcatore.
      const dopo = await trovaPartitaTorneoPerId(garaId);
      if (dopo?.refertoRegistroId != null) return await giaRegistrata(dopo, richiesta);
      return rispostaErroreTablet("VALIDATION", esito.error.message, 400);
    }

    rivalida(esito.edizioneTorneoId, partita.categoriaTorneoId);
    return confermata(richiesta);
  } catch {
    console.error("api-tablet INTERNAL motivo=CHIUSURA_GARA");
    return erroreInternoTablet();
  }
}
