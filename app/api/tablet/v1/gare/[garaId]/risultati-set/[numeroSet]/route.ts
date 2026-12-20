import {
  leggiRichiestaRisultatoSet,
  type RispostaRisultatoSet,
} from "@/lib/api-tablet/contratto";
import { autorizzaRichiestaGara, leggiCorpoJson } from "@/lib/api-tablet/richiesta-gara";
import {
  erroreInternoTablet,
  rispostaErroreTablet,
  rispostaGaraChiusa,
  rispostaJsonTablet,
} from "@/lib/api-tablet/risposta-errore";
import { garaRegistrata, salvaRisultatoSet } from "@/lib/referto-in-corso";

// PUT /api/tablet/v1/gare/{garaId}/risultati-set/{numeroSet}?epoca=N: salva il
// risultato di un set chiuso nel referto in corso (AD-7, AD-8, AD-11). Upsert
// monotono su seqFinale: la risposta e' sempre la riga salvata sul server.
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ garaId: string; numeroSet: string }> }
) {
  const preambolo = await autorizzaRichiestaGara(request, params);
  if (!preambolo.ok) return preambolo.risposta;
  const { garaId, numeroSet: numeroSetTesto } = preambolo.params;
  const { epoca } = preambolo;

  const numeroSet = /^[1-5]$/.test(numeroSetTesto) ? Number(numeroSetTesto) : undefined;
  if (numeroSet === undefined) {
    return rispostaErroreTablet("VALIDATION", "Numero del set non valido.", 400);
  }

  const corpoJson = await leggiCorpoJson(request);
  if (!corpoJson.ok) return corpoJson.risposta;
  const richiesta = leggiRichiestaRisultatoSet(corpoJson.json);
  if (richiesta === undefined) {
    return rispostaErroreTablet("VALIDATION", "Dati del risultato non validi.", 400);
  }

  try {
    // Story 5.2 e 5.7: gara registrata dal referto o Edizione con i dati del
    // referto cancellati (garaRegistrata copre entrambi), controllo dopo il corpo.
    if (await garaRegistrata(garaId)) return rispostaGaraChiusa();
    const riga = await salvaRisultatoSet(garaId, epoca, numeroSet, richiesta);
    // Story 5.7: "Cancella le rose" arrivato dopo il controllo qui sopra.
    if (riga === null) return rispostaGaraChiusa();
    const corpo: RispostaRisultatoSet = riga;
    return rispostaJsonTablet(corpo);
  } catch {
    console.error("api-tablet INTERNAL motivo=SALVA_RISULTATO_SET");
    return erroreInternoTablet();
  }
}
