import {
  leggiRichiestaBackup,
  type RispostaLeggiBackup,
} from "@/lib/api-tablet/contratto";
import { autorizzaRichiestaGara, leggiCorpoJson } from "@/lib/api-tablet/richiesta-gara";
import {
  erroreInternoTablet,
  rispostaErroreTablet,
  rispostaGaraChiusa,
  rispostaJsonTablet,
} from "@/lib/api-tablet/risposta-errore";
import { garaRegistrata, leggiBackup, salvaBackup } from "@/lib/referto-in-corso";

// PUT /api/tablet/v1/gare/{garaId}/backup?epoca=N: salva il backup opaco del
// registro degli eventi (AD-7, AD-11, AD-15). Il blob non si interpreta e non
// si scrive mai nei log (contiene nomi).
export async function PUT(request: Request, { params }: { params: Promise<{ garaId: string }> }) {
  const preambolo = await autorizzaRichiestaGara(request, params);
  if (!preambolo.ok) return preambolo.risposta;
  const { garaId } = preambolo.params;
  const { epoca } = preambolo;

  const corpoJson = await leggiCorpoJson(request);
  if (!corpoJson.ok) return corpoJson.risposta;
  const richiesta = leggiRichiestaBackup(corpoJson.json);
  if (richiesta === undefined) {
    return rispostaErroreTablet("VALIDATION", "Dati del backup non validi.", 400);
  }

  try {
    // Story 5.2 e 5.7: gara registrata dal referto o Edizione con i dati del
    // referto cancellati (garaRegistrata copre entrambi), controllo dopo il corpo.
    if (await garaRegistrata(garaId)) return rispostaGaraChiusa();
    const esito = await salvaBackup(garaId, epoca, richiesta);
    // Story 5.7: "Cancella le rose" arrivato dopo il controllo qui sopra.
    if (esito.esito === "chiusa") return rispostaGaraChiusa();
    if (esito.esito === "hash-errato") {
      return rispostaErroreTablet("VALIDATION", "Il codice di controllo del backup non coincide.", 400);
    }
    if (esito.esito === "conflitto") {
      return rispostaErroreTablet(
        "CONFLITTO",
        "Sul server c'e' gia' il backup di un altro registro per questa gara.",
        409
      );
    }
    return rispostaJsonTablet(esito.salvato);
  } catch {
    console.error("api-tablet INTERNAL motivo=SALVA_BACKUP");
    return erroreInternoTablet();
  }
}

// GET /api/tablet/v1/gare/{garaId}/backup?epoca=N: il backup salvato della
// gara, o { backup: null } se non c'e' (serve alla ripresa, story 4.10).
export async function GET(request: Request, { params }: { params: Promise<{ garaId: string }> }) {
  const preambolo = await autorizzaRichiestaGara(request, params);
  if (!preambolo.ok) return preambolo.risposta;
  const { garaId } = preambolo.params;

  try {
    // Story 5.8: su una gara chiusa niente blob e niente `null`, che per un
    // tablet senza registro e con l'elenco vecchio vorrebbe dire pre-gara.
    if (await garaRegistrata(garaId)) return rispostaGaraChiusa();
    const backup = await leggiBackup(garaId);
    const corpo: RispostaLeggiBackup = { backup };
    return rispostaJsonTablet(corpo);
  } catch {
    console.error("api-tablet INTERNAL motivo=LEGGI_BACKUP");
    return erroreInternoTablet();
  }
}
