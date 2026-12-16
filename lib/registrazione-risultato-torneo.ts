import "server-only";
import {
  trovaCategoriaTorneoPerId,
  contaPartiteTorneoTabellone,
  prossimoNumeroPartitaTorneo,
  creaPartiteTorneo,
  elencaPartiteTorneo,
  aggiornaRisultatoPartitaTorneo,
  aggiornaRisultatoRefertoPartitaTorneo,
  segnaRegistrataAMano,
  trovaPartitaTorneoPerId,
  assegnaSlotPartitaTorneo,
  elencaSlotTorneoLiberi,
  rimuoviPrenotazioneSlotTorneo,
  trovaSlotPrenotato,
} from "@/lib/torneo";
import { pulisciRefertoInCorsoSenzaErrori } from "@/lib/referto-in-corso";
import {
  risultatoValido,
  esitoPartita,
  haRisultatoCompleto,
  type RisultatoSet,
} from "@/lib/risultato-partita-torneo";
import type { TabelloneTorneo, FaseTorneo } from "@prisma/client";

// Referto elettronico, story 5.1 (AD-8): unica copia della registrazione del
// risultato di una PartitaTorneo (validazione, blocco modifiche, scrittura,
// finali, Slot). Non conosce FormData, ruoli, revalidatePath ne' React:
// l'autorizzazione, la lettura dei campi, la rivalidazione delle pagine e la
// traduzione delle eccezioni in INTERNAL restano al chiamante.

// Story 20.11 (Epic 20, Torneo Memorial): distingue le due cause possibili
// di un P2002 sollevato da creaPartiteTorneo, ora che PartitaTorneo ha DUE
// vincoli unici indipendenti: (categoriaTorneoId, squadraCasaId,
// squadraOspiteId) (preesistente, Story 20.3) e (edizioneTorneoId, numero)
// (questa story). Prisma su Postgres popola err.meta.target con l'elenco dei
// nomi colonna del vincolo violato - se contiene "numero" e' sempre l'indice
// unico nuovo (l'altro vincolo non ha mai una colonna "numero" tra i suoi
// target). A differenza del vincolo preesistente (una violazione li'
// significa quasi sempre "questa esatta generazione e' gia' avvenuta",
// idempotenza), una violazione qui significa quasi sempre l'opposto: QUESTA
// generazione non e' mai avvenuta, e' un'altra generazione CONCORRENTE (di
// un'altra Categoria, o della stessa in un'altra richiesta) ad aver preso
// nel frattempo lo stesso numero (spec-20-11 Design Notes) - trattarla come
// idempotenza restituirebbe un messaggio falso ("gia' generato") su una
// Categoria che in realta' non ha ricevuto nessuna partita. Usata nei 3 punti
// di generazione (calendario e tabellone in torneo/actions.ts, finali qui
// sotto), PRIMA di ogni controllo P2002 esistente.
export function erroreNumeroPartitaTorneoDuplicato(err: unknown): boolean {
  if ((err as { code?: string }).code !== "P2002") return false;
  const target = (err as { meta?: { target?: unknown } }).meta?.target;
  return Array.isArray(target) && target.includes("numero");
}

// Deriva vincitore/perdente id di una PartitaTorneo gia' completa (chiamante
// verifica haRisultatoCompleto prima) - riusa esitoPartita
// (lib/risultato-partita-torneo.ts), nessuna seconda implementazione.
function vincitorePerdenteId(partita: {
  squadraCasaId: string;
  squadraOspiteId: string;
  set1Casa: number | null;
  set1Ospite: number | null;
  set2Casa: number | null;
  set2Ospite: number | null;
  set3Casa: number | null;
  set3Ospite: number | null;
}): { vincitoreId: string; perdenteId: string } {
  const { setVintiCasa, setVintiOspite } = esitoPartita(
    { casa: partita.set1Casa as number, ospite: partita.set1Ospite as number },
    { casa: partita.set2Casa as number, ospite: partita.set2Ospite as number },
    partita.set3Casa !== null && partita.set3Ospite !== null
      ? { casa: partita.set3Casa, ospite: partita.set3Ospite }
      : undefined
  );

  return setVintiCasa > setVintiOspite
    ? { vincitoreId: partita.squadraCasaId, perdenteId: partita.squadraOspiteId }
    : { vincitoreId: partita.squadraOspiteId, perdenteId: partita.squadraCasaId };
}

// Story 20.9 (Epic 20, Torneo Memorial): auto-assegnazione best-effort di
// uno Slot libero a ogni Partita appena generata di una data fase/tabellone
// - chiamata da generaTabelloneAction (le 4 semifinali) e
// generaFinaliSeCompletate (le 2 finali) subito dopo la creazione. Mai un
// errore che blocchi la generazione (spec-20-9 Boundaries "Never", Design
// Notes): un fallimento qui (nessuno Slot libero, o un errore DB
// transitorio) e' loggato e ignorato in silenzio, la Partita resta
// semplicemente senza Slot assegnato come oggi. Ordine deterministico
// semplice (data/ora crescenti, via elencaSlotTorneoLiberi) - nessuna
// logica di abbinamento intelligente tra specifiche Partite e specifici
// Slot (mai richiesto da alcun AC).
// Story 20.21: PRIMA del pool generico sotto, ogni Partita ancora senza
// Slot prova la corrispondenza ESATTA con una prenotazione anticipata per
// la sua stessa riga del prospetto ipotetico (Categoria + fase/tabellone +
// ordinale - spec-20-21 Boundaries "Always": "per ciascuna semifinale/
// finale si cerca prima uno Slot prenotato per quella riga esatta").
// L'ordinale non e' un campo di PartitaTorneo: le Partite di una stessa
// fase/tabellone sono ordinate per "numero" (elencaPartiteTorneo, Story
// 20.11), che riflette sempre l'ordine di creazione - la prima e' quindi
// sempre l'ordinale 1, la seconda (solo per SEMIFINALE, le uniche con due
// righe per tabellone) l'ordinale 2; le finali hanno un solo ordinale
// (null, nessuna ambiguita'). Una singola lettura di elencaPartiteTorneo
// (non due) - il pool generico riusa lo stesso "partite" gia' letto qui,
// mai una seconda query ridondante.
// Review fix (3-layer review, Story 20.21 - Patch C): l'ordinale e' la
// posizione della Partita nell'array COMPLETO "partiteDellaRiga" (tutte le
// Partite di questa fase/tabellone, ordinate per numero), MAI nell'array
// gia' filtrato per "senza Slot" - derivarlo da quest'ultimo sarebbe
// fragile: se una fosse gia' assegnata e l'altra no, la posizione nel
// filtrato non corrisponderebbe piu' all'ordinale reale della riga.
// Review fix (Patch D): la ricerca+assegnazione della corrispondenza esatta
// e' avvolta in un try/catch PER ITERAZIONE (mirror del blocco del pool
// generico sotto) - un errore su una singola Partita (es. trovaSlotPrenotato
// che fallisce) non deve piu' interrompere l'intera funzione saltando sia
// le Partite restanti sia il fallback sul pool generico. Se
// assegnaSlotPartitaTorneo risolve con count 0 (nessuna riga aggiornata,
// mai un throw) la Partita finisce comunque in "rimaste", per ritentare sul
// pool generico invece di restare silenziosamente senza Slot.
export async function assegnaSlotAutomaticamente(
  categoriaTorneoId: string,
  edizioneTorneoId: string,
  fase: FaseTorneo,
  tabellone: TabelloneTorneo
): Promise<void> {
  try {
    const partite = await elencaPartiteTorneo(categoriaTorneoId);
    const partiteDellaRiga = partite.filter((p) => p.fase === fase && p.tabellone === tabellone);

    const ordinali: (number | null)[] = fase === "SEMIFINALE" ? [1, 2] : [null];
    const rimaste: typeof partiteDellaRiga = [];
    for (let i = 0; i < partiteDellaRiga.length; i++) {
      const partita = partiteDellaRiga[i];
      if (partita.slotTorneoId) continue; // gia' assegnata, nulla da fare qui

      let assegnata = false;
      // Story 20.21 (Patch G, review fix): dichiarato FUORI dal try cosi'
      // resta visibile per la pulizia sotto anche se assegnaSlotPartitaTorneo
      // lancia un'eccezione (non solo se risolve con count 0).
      let slotPrenotato: Awaited<ReturnType<typeof trovaSlotPrenotato>> = null;
      try {
        const ordinale = i < ordinali.length ? ordinali[i] : undefined;
        slotPrenotato =
          ordinale !== undefined
            ? await trovaSlotPrenotato(categoriaTorneoId, fase, tabellone, ordinale)
            : null;
        if (slotPrenotato) {
          const risultato = await assegnaSlotPartitaTorneo(
            partita.id,
            categoriaTorneoId,
            slotPrenotato.id
          );
          if (risultato.count > 0) {
            assegnata = true;
          }
        }
      } catch (err) {
        console.error(err);
      }
      // Review fix (Patch G, terzo giro di review): la pulizia della
      // prenotazione trovata deve avvenire SEMPRE, indipendentemente dal
      // successo della assegnaSlotPartitaTorneo sopra (count 0 o
      // un'eccezione inclusi) - prima la Patch A la liberava SOLO nel ramo
      // di successo, riaprendo esattamente il rischio di blocco permanente
      // che doveva chiudere: questa funzione gira una sola volta al momento
      // della generazione (mai ritentata), quindi una prenotazione il cui
      // tentativo di consumo e' fallito non verrebbe MAI piu' liberata,
      // bloccando per sempre sia quello Slot sia (tramite la guardia
      // "slotPrenotati: { none: {} } }" di cancellaCategoriaTorneo) la
      // cancellazione della Categoria. Se l'assegnazione specifica e'
      // fallita, la Partita ricade comunque su "rimaste" sotto, per il
      // pool generico - che ora include anche questo Slot appena liberato
      // (elencaSlotTorneoLiberi lo rivede libero, prenotazioneCategoriaTorneoId
      // di nuovo null).
      if (slotPrenotato) {
        try {
          await rimuoviPrenotazioneSlotTorneo(slotPrenotato.id, edizioneTorneoId);
        } catch (err) {
          console.error(err);
        }
      }
      if (!assegnata) {
        rimaste.push(partita);
      }
    }

    const slotLiberi = await elencaSlotTorneoLiberi(edizioneTorneoId, fase, tabellone);
    const numeroAssegnazioni = Math.min(rimaste.length, slotLiberi.length);
    // Review fix (Blind Hunter + Verification Gap Reviewer): un try/catch
    // unico attorno all'intero ciclo interrompeva silenziosamente TUTTE le
    // assegnazioni successive al primo fallimento (es. un errore DB
    // transitorio sulla seconda iterazione lasciava la terza/quarta Partita
    // senza Slot, pur essendocene ancora di liberi) - ogni iterazione ora
    // fallisce in isolamento, coerente con "best-effort per singola
    // assegnazione", non "tutto o niente" sull'intero batch.
    for (let i = 0; i < numeroAssegnazioni; i++) {
      try {
        await assegnaSlotPartitaTorneo(rimaste[i].id, categoriaTorneoId, slotLiberi[i].id);
      } catch (err) {
        console.error(err);
      }
    }
  } catch (err) {
    // Best-effort: un fallimento qui (es. le due letture iniziali) non deve
    // mai impedire la generazione del tabellone/delle finali (spec-20-9
    // Design Notes) - solo loggato.
    console.error(err);
  }
}

// spec-20-4 Design Notes: side-effect di registraRisultatoPartitaTorneo
// sotto, MAI un'azione manuale separata (l'AC di epics.md dice
// esplicitamente "vengono generate", voce passiva/automatica). Le due
// semifinali sorelle dello stesso tabellone decidono le due finali:
// vincitori vs vincitori (FINALE_VINCENTI, 1°/2° o 5°/6° posto), perdenti
// vs perdenti (FINALE_PERDENTI, 3°/4° o 7°/8° posto). No-op silenzioso
// (nessun errore, spec-20-4 I/O matrix) se l'altra semifinale non ha ancora
// un risultato, o se le finali di questo tabellone esistono gia'.
// Story 20.9: prende ora anche edizioneTorneoId (dal chiamante, che lo ha
// gia' risolto) - serve alla nuova auto-assegnazione best-effort dello Slot
// delle 2 finali appena generate, chiamata SOLO sul percorso di successo
// (mai sui rami "no-op"/idempotenza sotto, che non hanno creato nulla).
async function generaFinaliSeCompletate(
  categoriaTorneoId: string,
  edizioneTorneoId: string,
  tabellone: TabelloneTorneo
): Promise<void> {
  const partite = await elencaPartiteTorneo(categoriaTorneoId);
  const semifinali = partite.filter((p) => p.fase === "SEMIFINALE" && p.tabellone === tabellone);
  if (semifinali.length !== 2 || !semifinali.every(haRisultatoCompleto)) {
    return;
  }

  const finaliEsistenti = partite.some(
    (p) =>
      p.tabellone === tabellone && (p.fase === "FINALE_VINCENTI" || p.fase === "FINALE_PERDENTI")
  );
  if (finaliEsistenti) {
    return;
  }

  const [semi1, semi2] = semifinali;
  const { vincitoreId: vincitore1, perdenteId: perdente1 } = vincitorePerdenteId(semi1);
  const { vincitoreId: vincitore2, perdenteId: perdente2 } = vincitorePerdenteId(semi2);

  // Story 20.11: numero di gara progressivo per l'intera Edizione - stesso
  // schema di generaCalendarioGironiAction/generaTabelloneAction, una sola
  // lettura del massimo attuale, poi i 2 numeri consecutivi per le finali.
  const prossimoNumero = await prossimoNumeroPartitaTorneo(edizioneTorneoId);
  const righe = [
    {
      categoriaTorneoId,
      squadraCasaId: vincitore1,
      squadraOspiteId: vincitore2,
      fase: "FINALE_VINCENTI" as const,
      tabellone,
      edizioneTorneoId,
      numero: prossimoNumero,
    },
    {
      categoriaTorneoId,
      squadraCasaId: perdente1,
      squadraOspiteId: perdente2,
      fase: "FINALE_PERDENTI" as const,
      tabellone,
      edizioneTorneoId,
      numero: prossimoNumero + 1,
    },
  ];

  try {
    await creaPartiteTorneo(righe);
  } catch (err) {
    // Stesso principio del review fix di generaCalendarioGironiAction
    // (Story 20.3): due salvataggi concorrenti della seconda semifinale
    // potrebbero entrambi superare il check "finaliEsistenti" (check-then-act
    // non atomico) - il vincolo unico sulla tabella e' il vero cancello, una
    // violazione qui E' TIPICAMENTE idempotenza (l'altra chiamata concorrente
    // ha gia' creato le stesse righe). Review fix (Edge Case Hunter, Story
    // 20.4): non fidarsi ciecamente del codice P2002 - un vincolo unico puo'
    // scattare anche per un motivo diverso (bug futuro, dato inatteso). Si
    // verifica qui che le finali esistano DAVVERO prima di trattare l'errore
    // come un no-op silenzioso; se non esistono, l'eccezione originale viene
    // comunque propagata (il tabellone resterebbe altrimenti bloccato per
    // sempre, nessun percorso di recupero in questa story).
    // Story 20.11: la re-verifica di idempotenza sotto va eseguita SOLO se
    // la violazione NON e' sul nuovo vincolo (edizioneTorneoId, numero) - una
    // collisione di numero non e' mai un caso di idempotenza (spec-20-11
    // Design Notes), va sempre ripropagata cosi' com'e' (throw err sotto,
    // che si propaga al chiamante del servizio).
    if (!erroreNumeroPartitaTorneoDuplicato(err) && (err as { code?: string }).code === "P2002") {
      const partiteDopo = await elencaPartiteTorneo(categoriaTorneoId);
      const finaliOraEsistenti = partiteDopo.some(
        (p) =>
          p.tabellone === tabellone && (p.fase === "FINALE_VINCENTI" || p.fase === "FINALE_PERDENTI")
      );
      if (finaliOraEsistenti) {
        return;
      }
    }
    throw err;
  }

  // Story 20.9: auto-assegnazione best-effort SOLO sul percorso di successo
  // sopra (mai sui "return" di no-op/idempotenza) - le finali appena create
  // davvero da questa chiamata.
  await assegnaSlotAutomaticamente(categoriaTorneoId, edizioneTorneoId, "FINALE_VINCENTI", tabellone);
  await assegnaSlotAutomaticamente(categoriaTorneoId, edizioneTorneoId, "FINALE_PERDENTI", tabellone);
}

// Review fix (Edge Case Hunter, Story 20.4): un risultato di girone o di
// semifinale non e' piu' modificabile una volta che il tabellone/le finali
// derivate da esso sono gia' stati generati - altrimenti la correzione
// resterebbe silenziosamente non riflessa negli accoppiamenti/vincitori
// gia' derivati dal risultato originale, ora scaduto. Stesso principio
// "blocca invece di lasciare uno stato derivato stantio" gia' applicato al
// cambio di girone di una Squadra dopo la generazione del calendario
// (Story 20.3). Le finali (FINALE_VINCENTI/FINALE_PERDENTI) restano sempre
// modificabili: nessuna ulteriore fase e' derivata da loro in questa
// story, solo la classifica finale (sempre ricalcolata al volo).
async function erroreModificaBloccata(partita: {
  fase: FaseTorneo;
  tabellone: TabelloneTorneo | null;
  categoriaTorneoId: string;
}): Promise<{ code: "VALIDATION"; message: string } | null> {
  if (partita.fase === "GIRONE") {
    const numeroPartiteTabellone = await contaPartiteTorneoTabellone(partita.categoriaTorneoId);
    if (numeroPartiteTabellone > 0) {
      return {
        code: "VALIDATION",
        message:
          "Non puoi modificare un risultato di girone: il tabellone è già stato generato per questa Categoria.",
      };
    }
    return null;
  }

  if (partita.fase === "SEMIFINALE" && partita.tabellone) {
    const partite = await elencaPartiteTorneo(partita.categoriaTorneoId);
    const finaliEsistenti = partite.some(
      (p) =>
        p.tabellone === partita.tabellone &&
        (p.fase === "FINALE_VINCENTI" || p.fase === "FINALE_PERDENTI")
    );
    if (finaliEsistenti) {
      return {
        code: "VALIDATION",
        message: "Non puoi modificare questo risultato: le finali sono già state generate.",
      };
    }
  }

  return null;
}

// Story 5.2 (AD-9): il referto firmato da cui arriva il risultato; refertista e
// marcatore si scrivono insieme ai parziali.
export type RefertoFirmato = { registroId: string; ultimoSeq: number; refertista: string };

export type RisultatoDaRegistrare = {
  id: string;
  categoriaTorneoId: string;
  set1: RisultatoSet;
  set2: RisultatoSet;
  set3?: RisultatoSet;
  referto?: RefertoFirmato;
};

export type EsitoRegistrazioneRisultato =
  | { success: true; edizioneTorneoId: string }
  | { error: { code: "VALIDATION"; message: string } };

const ERRORE_PUNTEGGIO = {
  code: "VALIDATION",
  message: "Il punteggio inserito non è coerente con il regolamento (al meglio dei 3 set).",
} as const;

// spec-20-3 Boundaries: un punteggio e' valido solo se strutturalmente
// coerente con "al meglio dei 3 set" (risultatoValido, riusata qui e non
// duplicata) - la classifica di girone non e' toccata direttamente da qui,
// e' sempre ricalcolata al volo dalla pagina a partire dalle PartitaTorneo
// aggiornate (nessuno stato "classifica congelata" intermedio, AC di
// epics.md).
// Le eccezioni (letture, scrittura, creazione delle finali) si propagano al
// chiamante. Nessuna transazione: un errore nelle finali lascia il risultato
// gia' salvato.
export async function registraRisultatoPartitaTorneo({
  id,
  categoriaTorneoId,
  set1,
  set2,
  set3,
  referto,
}: RisultatoDaRegistrare): Promise<EsitoRegistrazioneRisultato> {
  if (!risultatoValido(set1, set2, set3)) {
    return { error: ERRORE_PUNTEGGIO };
  }

  // Mirror del controllo "Categoria non trovata" delle altre azioni Squadra
  // (torneo/actions.ts): serve anche a derivare edizioneTorneoId, restituito
  // al chiamante, nessun campo nascosto non verificato nel form.
  const categoria = await trovaCategoriaTorneoPerId(categoriaTorneoId);
  if (!categoria) {
    return { error: { code: "VALIDATION", message: "Categoria non trovata." } };
  }

  // Riletta PRIMA di scrivere (mai dal client, che non invia affatto
  // fase/tabellone e potrebbe comunque mentire su un campo nascosto
  // manomesso) - serve sia per il blocco sotto sia, dopo la scrittura, per
  // decidere se generare le finali (fase/tabellone non cambiano mai per una
  // PartitaTorneo esistente, un'unica lettura basta per entrambi gli usi).
  const partitaAttuale = await trovaPartitaTorneoPerId(id);
  if (partitaAttuale) {
    const bloccoModifica = await erroreModificaBloccata(partitaAttuale);
    if (bloccoModifica) {
      return { error: bloccoModifica };
    }
  }

  const parziali = {
    set1Casa: set1.casa,
    set1Ospite: set1.ospite,
    set2Casa: set2.casa,
    set2Ospite: set2.ospite,
    set3Casa: set3 ? set3.casa : null,
    set3Ospite: set3 ? set3.ospite : null,
  };
  const risultato = referto
    ? await aggiornaRisultatoRefertoPartitaTorneo(id, categoriaTorneoId, parziali, referto)
    : await aggiornaRisultatoPartitaTorneo(id, categoriaTorneoId, parziali);
  if (risultato.count === 0) {
    return {
      error: { code: "VALIDATION", message: "Incontro non trovato in questa Categoria." },
    };
  }
  // Story 5.3: il form su una gara respinta dal referto la porta a "registrata a
  // mano" (updateMany condizionata allo stato: altrove non scrive nulla).
  // Story 5.8: e, se il PDF e' gia' archiviato, pulisce backup e risultati dei
  // set (decide l'SQL). Un errore della pulizia non fa fallire il salvataggio.
  if (!referto) {
    await segnaRegistrataAMano(id);
    await pulisciRefertoInCorsoSenzaErrori(id);
  }

  // spec-20-4: side-effect di generazione automatica delle finali - SOLO se
  // la partita appena salvata e' davvero una semifinale.
  if (partitaAttuale && partitaAttuale.fase === "SEMIFINALE" && partitaAttuale.tabellone) {
    await generaFinaliSeCompletate(
      categoriaTorneoId,
      categoria.edizioneTorneoId,
      partitaAttuale.tabellone
    );
  }

  return { success: true, edizioneTorneoId: categoria.edizioneTorneoId };
}

// Story 5.2: registra il risultato di un referto firmato (da 2 a 5 set in
// ordine). La PartitaTorneo tiene al massimo 3 set: oltre, stesso rifiuto del
// punteggio incoerente, senza leggere ne' scrivere nulla.
export async function registraRisultatoReferto({
  id,
  categoriaTorneoId,
  set,
  referto,
}: {
  id: string;
  categoriaTorneoId: string;
  set: readonly RisultatoSet[];
  referto: RefertoFirmato;
}): Promise<EsitoRegistrazioneRisultato> {
  const [set1, set2, set3, ...altri] = set;
  if (!set1 || !set2 || altri.length > 0) {
    return { error: ERRORE_PUNTEGGIO };
  }
  return registraRisultatoPartitaTorneo({ id, categoriaTorneoId, set1, set2, set3, referto });
}

// Story 5.2 (AD-9): per una gara gia' registrata dal referto, rilancia la sola
// generazione delle finali (idempotente): al primo giro puo' essere fallita
// dopo la scrittura del risultato. `null` se la Categoria non esiste.
export async function completaFinaliPartitaRegistrata(partita: {
  categoriaTorneoId: string;
  fase: FaseTorneo;
  tabellone: TabelloneTorneo | null;
}): Promise<{ edizioneTorneoId: string } | null> {
  const categoria = await trovaCategoriaTorneoPerId(partita.categoriaTorneoId);
  if (!categoria) return null;
  if (partita.fase === "SEMIFINALE" && partita.tabellone) {
    await generaFinaliSeCompletate(
      partita.categoriaTorneoId,
      categoria.edizioneTorneoId,
      partita.tabellone
    );
  }
  return { edizioneTorneoId: categoria.edizioneTorneoId };
}
