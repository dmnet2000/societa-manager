"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { MESSAGGIO_RIPROVA, bloccoNonOttenuto } from "@/lib/blocco-db";
import { creaRichiesta, violazioneUnicita } from "@/lib/iscrizioni-torneo";
import { compilatoTroppoInFretta, descriviErrore, validaModulo } from "@/lib/iscrizioni-torneo-regole";
import { inviaEmail } from "@/lib/email/invia-email";

// Epic 29: unica azione pubblica (senza accesso). Input ostile: nessun valore
// del modulo e' dato per buono, e gli errori non raccontano nulla di interno.

export type IscrizioneState =
  | undefined
  | { success: true; codice: string }
  | { error: { code: string; message: string } };

const CHIAVE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function errore(code: string, message: string): IscrizioneState {
  return { error: { code, message } };
}

const MESSAGGIO_GENERICO = "Non è stato possibile inviare la richiesta. Ricarica la pagina e riprova.";

export async function inviaIscrizioneAction(
  _prevState: IscrizioneState,
  formData: FormData
): Promise<IscrizioneState> {
  if (!(formData instanceof FormData)) return errore("VALIDATION", MESSAGGIO_GENERICO);

  // Campo esca: invisibile alle persone, i programmi automatici lo riempiono.
  if (formData.get("campoControllo") !== "") return errore("RIFIUTATA", MESSAGGIO_GENERICO);

  const chiave = formData.get("chiaveInvio");
  if (typeof chiave !== "string" || !CHIAVE.test(chiave)) {
    return errore("VALIDATION", MESSAGGIO_GENERICO);
  }

  const adesso = new Date();
  if (compilatoTroppoInFretta(Number(formData.get("apertoAlle") ?? NaN), adesso)) {
    return errore("TROPPO_VELOCE", "Hai inviato molto in fretta: aspetta qualche secondo e premi di nuovo.");
  }

  const validazione = validaModulo(formData);
  if ("errore" in validazione) return errore("VALIDATION", validazione.errore);
  const { dati } = validazione;

  let risultato;
  try {
    try {
      risultato = await creaRichiesta(chiave, dati, adesso);
    } catch (err) {
      // Due invii con la stessa chiave nello stesso istante: si rilegge.
      if (!violazioneUnicita(err)) throw err;
      risultato = await creaRichiesta(chiave, dati, adesso);
    }
  } catch (err) {
    // Solo tipo e codice: il messaggio puo' contenere i dati scritti.
    console.error("inviaIscrizione", descriviErrore(err));
    if (bloccoNonOttenuto(err)) return errore("OCCUPATO", MESSAGGIO_RIPROVA);
    return errore("INTERNAL", "Non siamo riusciti a salvare la richiesta. Riprova tra poco.");
  }

  switch (risultato.esito) {
    case "chiuse":
      return errore("CHIUSE", "Le iscrizioni sono chiuse: la richiesta non è stata inviata.");
    case "categoria":
      // Aggiorna i posti disponibili nel modulo, senza perdere quanto scritto.
      revalidatePath("/torneo/iscrizione");
      return errore("CATEGORIA", risultato.messaggio);
    case "troppe-email":
      return errore("LIMITE", "Hai già inviato diverse richieste con questa email: riprova tra un'ora.");
    case "troppe-in-attesa":
      return errore(
        "LIMITE",
        "In questo momento non possiamo ricevere altre richieste. Contatta l'organizzazione."
      );
    case "gia-ricevuta":
      if (!risultato.identica) {
        return errore(
          "GIA_RICEVUTA",
          `Avevamo già ricevuto una richiesta da questo modulo (codice ${risultato.codice}), senza le ultime modifiche. Per cambiarla contatta l'organizzazione.`
        );
      }
      return { success: true, codice: risultato.codice };
  }

  // Avviso all'organizzazione, dopo la risposta. Nessuna email all'indirizzo
  // scritto nel modulo.
  const { emailIscrizioni, avvisa } = risultato;
  if (emailIscrizioni && avvisa) {
    after(async () => {
      try {
        await inviaEmail({
          destinatario: emailIscrizioni,
          oggetto: "Torneo: nuova richiesta di iscrizione",
          testo: [
            "C'è una nuova richiesta di iscrizione al Torneo.",
            "",
            `Società: ${dati.societa}`,
            `Squadre richieste: ${dati.squadre.length}`,
            "",
            "Per vederla entra nel gestionale: Torneo, apri l'Edizione, poi «Richieste di iscrizione».",
          ].join("\n"),
        });
      } catch (err) {
        console.error("avvisoIscrizione", descriviErrore(err));
      }
    });
  }

  return { success: true, codice: risultato.codice };
}
