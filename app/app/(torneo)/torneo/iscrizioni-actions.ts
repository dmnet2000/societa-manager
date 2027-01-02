"use server";

import { revalidatePath } from "next/cache";
import { requireRuolo } from "@/lib/auth/require-ruolo";
import { elencaCategorieTorneo, trovaEdizioneTorneoPerId } from "@/lib/torneo";
import {
  confermaSquadraIscritta,
  eliminaRichiesta,
  eliminaRichieste,
  rifiutaSquadraIscritta,
  salvaApertura,
  trovaAltraEdizioneAperta,
  violazioneUnicita,
} from "@/lib/iscrizioni-torneo";
import {
  ELIMINA_MAX_PER_VOLTA,
  descriviErrore,
  validaApertura,
} from "@/lib/iscrizioni-torneo-regole";
import { MESSAGGIO_RIPROVA, bloccoNonOttenuto } from "@/lib/blocco-db";
import { isGironeTorneoValido } from "@/lib/girone-torneo";
import type { TorneoActionState } from "./actions";

// Epic 29: apertura delle iscrizioni (solo ADMIN) e gestione delle richieste
// (ADMIN e DIRIGENTE). I log non contengono dati personali.

function nonValido(message: string): TorneoActionState {
  return { error: { code: "VALIDATION", message } };
}

function interno(contesto: string, err: unknown, message: string): TorneoActionState {
  console.error(contesto, descriviErrore(err));
  if (bloccoNonOttenuto(err)) return { error: { code: "OCCUPATO", message: MESSAGGIO_RIPROVA } };
  return { error: { code: "INTERNAL", message } };
}

function rivalidaRichieste(edizioneTorneoId: string) {
  revalidatePath(`/app/torneo/${edizioneTorneoId}`);
  revalidatePath(`/app/torneo/${edizioneTorneoId}/iscrizioni`);
}

export async function salvaAperturaIscrizioniAction(
  _prevState: TorneoActionState,
  formData: FormData
): Promise<TorneoActionState> {
  const forbidden = await requireRuolo(["ADMIN"]);
  if (forbidden) return forbidden;

  const edizioneTorneoId = String(formData.get("edizioneTorneoId") ?? "");
  if (!edizioneTorneoId) return nonValido("Edizione non specificata.");

  const validazione = validaApertura(formData, new Date());
  if ("errore" in validazione) return nonValido(validazione.errore);
  const { dati } = validazione;

  const giaAperta = (altra: { nome: string; anno: number } | null) =>
    nonValido(
      altra
        ? `Le iscrizioni sono già attive su «${altra.nome} ${altra.anno}»: disattivale prima lì.`
        : "Le iscrizioni sono già attive su un'altra Edizione: disattivale prima lì."
    );

  try {
    if (!(await trovaEdizioneTorneoPerId(edizioneTorneoId))) return nonValido("Edizione non trovata.");
    if (dati.iscrizioniAperte) {
      if ((await elencaCategorieTorneo(edizioneTorneoId)).length === 0) {
        return nonValido("Per aprire le iscrizioni serve almeno una Categoria.");
      }
      const altra = await trovaAltraEdizioneAperta(edizioneTorneoId);
      if (altra) return giaAperta(altra);
    }
    await salvaApertura(edizioneTorneoId, dati);
  } catch (err) {
    // Indice unico parziale: un'altra Edizione aperta nello stesso momento.
    if (violazioneUnicita(err)) return giaAperta(null);
    return interno("salvaApertura", err, "Impossibile salvare le iscrizioni. Riprova.");
  }

  revalidatePath(`/app/torneo/${edizioneTorneoId}`);
  revalidatePath("/torneo");
  revalidatePath("/torneo/iscrizione");
  return { success: true };
}

function leggiId(formData: FormData) {
  return {
    id: String(formData.get("id") ?? ""),
    edizioneTorneoId: String(formData.get("edizioneTorneoId") ?? ""),
  };
}

export async function confermaSquadraIscrittaAction(
  _prevState: TorneoActionState,
  formData: FormData
): Promise<TorneoActionState> {
  const forbidden = await requireRuolo(["ADMIN", "DIRIGENTE"]);
  if (forbidden) return forbidden;

  const { id, edizioneTorneoId } = leggiId(formData);
  if (!id || !edizioneTorneoId) return nonValido("Richiesta non specificata.");
  const girone = String(formData.get("girone") ?? "");
  if (!isGironeTorneoValido(girone)) return nonValido("Scegli il girone.");

  try {
    const risultato = await confermaSquadraIscritta(id, edizioneTorneoId, girone);
    switch (risultato.esito) {
      case "non-trovata":
        return nonValido("Richiesta non trovata: ricarica la pagina.");
      case "gia-decisa":
        return nonValido("Questa squadra è già stata confermata o rifiutata: ricarica la pagina.");
      case "piena":
        return nonValido(`Numero massimo di squadre raggiunto (${risultato.massimo}).`);
      case "calendario":
        return nonValido(
          "Non puoi iscrivere una nuova Squadra: il calendario è già stato generato per questa Categoria."
        );
      case "ok":
        rivalidaRichieste(edizioneTorneoId);
        revalidatePath(`/app/torneo/${edizioneTorneoId}/${risultato.categoriaTorneoId}`);
        revalidatePath("/torneo");
        return { success: true };
    }
  } catch (err) {
    return interno("confermaSquadraIscritta", err, "Impossibile confermare la squadra. Riprova.");
  }
}

export async function rifiutaSquadraIscrittaAction(
  _prevState: TorneoActionState,
  formData: FormData
): Promise<TorneoActionState> {
  const forbidden = await requireRuolo(["ADMIN", "DIRIGENTE"]);
  if (forbidden) return forbidden;

  const { id, edizioneTorneoId } = leggiId(formData);
  if (!id || !edizioneTorneoId) return nonValido("Richiesta non specificata.");

  try {
    if (!(await rifiutaSquadraIscritta(id, edizioneTorneoId))) {
      return nonValido("Questa squadra è già stata confermata o rifiutata: ricarica la pagina.");
    }
  } catch (err) {
    return interno("rifiutaSquadraIscritta", err, "Impossibile rifiutare la squadra. Riprova.");
  }
  rivalidaRichieste(edizioneTorneoId);
  return { success: true };
}

export async function eliminaRichiestaIscrizioneAction(
  _prevState: TorneoActionState,
  formData: FormData
): Promise<TorneoActionState> {
  const forbidden = await requireRuolo(["ADMIN"]);
  if (forbidden) return forbidden;

  const { id, edizioneTorneoId } = leggiId(formData);
  if (!id || !edizioneTorneoId) return nonValido("Richiesta non specificata.");

  try {
    if (!(await eliminaRichiesta(id, edizioneTorneoId))) {
      return nonValido("Richiesta non trovata: ricarica la pagina.");
    }
  } catch (err) {
    return interno("eliminaRichiesta", err, "Impossibile eliminare la richiesta. Riprova.");
  }
  rivalidaRichieste(edizioneTorneoId);
  return { success: true };
}

export async function eliminaRichiesteIscrizioneAction(
  _prevState: TorneoActionState,
  formData: FormData
): Promise<TorneoActionState> {
  const forbidden = await requireRuolo(["ADMIN"]);
  if (forbidden) return forbidden;

  const edizioneTorneoId = String(formData.get("edizioneTorneoId") ?? "");
  const ids = [...new Set(formData.getAll("id").map(String).filter(Boolean))];
  if (!edizioneTorneoId || ids.length === 0) return nonValido("Nessuna richiesta selezionata.");
  if (ids.length > ELIMINA_MAX_PER_VOLTA) {
    return nonValido(`Puoi eliminare al massimo ${ELIMINA_MAX_PER_VOLTA} richieste per volta.`);
  }

  try {
    if ((await eliminaRichieste(ids, edizioneTorneoId)) === 0) {
      return nonValido("Richieste non trovate: ricarica la pagina.");
    }
  } catch (err) {
    return interno("eliminaRichieste", err, "Impossibile eliminare le richieste. Riprova.");
  }
  rivalidaRichieste(edizioneTorneoId);
  return { success: true };
}
