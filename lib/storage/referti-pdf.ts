import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

// Referto elettronico, story 5.7 (AD-17, AD-18): PDF dei referti firmati nel
// bucket privato "referti-pdf". Carica solo la rotta del tablet, con la chiave
// di servizio; lettura e cancellazione passano dalla sessione di Admin e
// Dirigente e dalle policy su storage.objects. I PDF contengono nomi di
// minori: mai byte ne' contenuti nei log o nei messaggi di errore.

export const BUCKET = "referti-pdf";

const PAGINA = 100;
const GIRI_MASSIMI = 100;

/** Errore dello Storage senza dettagli: il messaggio non riporta nulla del file. */
export class ErroreArchivioPdf extends Error {
  constructor(operazione: string) {
    super(`Storage dei PDF dei referti: ${operazione}`);
    this.name = "ErroreArchivioPdf";
  }
}

export function percorsoPdfReferto(edizioneId: string, garaId: string): string {
  return `${edizioneId}/${garaId}.pdf`;
}

/** Carica il PDF (client di servizio). Sovrascrive un upload rimasto senza riga nel database. */
export async function caricaPdfReferto(
  admin: SupabaseClient,
  percorso: string,
  byte: Uint8Array
): Promise<void> {
  const { error } = await admin.storage
    .from(BUCKET)
    .upload(percorso, byte, { contentType: "application/pdf", upsert: true });
  if (error) throw new ErroreArchivioPdf("caricamento");
}

/**
 * Rimuove i percorsi indicati. Con `verificaNumero` (sessione di un utente) e'
 * un fallimento anche una risposta con meno file cancellati di quelli chiesti:
 * con una DELETE negata dalla RLS lo Storage risponde senza errore.
 */
export async function rimuoviPdfReferti(
  supabase: SupabaseClient,
  percorsi: readonly string[],
  { verificaNumero = false }: { verificaNumero?: boolean } = {}
): Promise<void> {
  let incompleta = false;
  for (let i = 0; i < percorsi.length; i += PAGINA) {
    const blocco = percorsi.slice(i, i + PAGINA);
    const { data, error } = await supabase.storage.from(BUCKET).remove(blocco);
    if (error) throw new ErroreArchivioPdf("cancellazione");
    if (verificaNumero && (data?.length ?? 0) < blocco.length) incompleta = true;
  }
  if (incompleta) throw new ErroreArchivioPdf("cancellazione incompleta");
}

/**
 * Cancella tutti i file sotto il prefisso dell'Edizione, anche quelli senza
 * riga nel database. Restituisce il numero di file cancellati; lancia se lo
 * Storage fallisce o se dopo i giri consentiti il prefisso non e' vuoto.
 * Ripetibile: riprende da quello che e' rimasto.
 */
export async function cancellaPdfEdizione(
  supabase: SupabaseClient,
  edizioneId: string
): Promise<number> {
  // Un prefisso vuoto vorrebbe dire la radice del bucket: mai.
  if (!edizioneId || edizioneId.includes("/")) throw new ErroreArchivioPdf("prefisso");
  const bucket = supabase.storage.from(BUCKET);
  let cancellati = 0;
  for (let giro = 0; giro < GIRI_MASSIMI; giro++) {
    const { data, error } = await bucket.list(edizioneId, { limit: PAGINA });
    if (error || !data) throw new ErroreArchivioPdf("elenco");
    if (data.length === 0) return cancellati;
    const esito = await bucket.remove(data.map((f) => `${edizioneId}/${f.name}`));
    // Con una policy che nega la DELETE lo Storage risponde senza errore e
    // senza cancellare nulla.
    if (esito.error || !esito.data || esito.data.length === 0) {
      throw new ErroreArchivioPdf("cancellazione");
    }
    cancellati += esito.data.length;
  }
  throw new ErroreArchivioPdf("troppi file");
}

/** URL firmato a scadenza breve; decide la RLS della sessione. */
export async function generaUrlFirmatoPdfReferto(
  supabase: SupabaseClient,
  percorso: string,
  nomeFile: string,
  scadenzaSecondi = 300
): Promise<string> {
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(percorso, scadenzaSecondi, { download: nomeFile });
  if (error || !data) throw new ErroreArchivioPdf("url firmato");
  return data.signedUrl;
}
