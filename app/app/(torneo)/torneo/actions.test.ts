import { describe, expect, it, vi, beforeEach } from "vitest";
import { afterEach } from "vitest";

// Story 20.5: actions.ts importa ora anche lib/storage/volantino-torneo.ts e
// lib/storage/validazione-immagine.ts, entrambe con "server-only" in testa -
// stesso mock gia' stabilito in gruppi/actions.test.ts.
vi.mock("server-only", () => ({}));
// Epic 29: il blocco di riga ha i suoi test; qui la transazione e' "tx".
const conBloccoCategoriaMock = vi.fn(async (_id: string, f: (db: string) => unknown) => f("tx"));
vi.mock("@/lib/blocco-db", () => ({
  conBloccoCategoria: conBloccoCategoriaMock,
  bloccoNonOttenuto: (e: { code?: string } | null) => e?.code === "P2028",
  MESSAGGIO_RIPROVA: "riprova tra poco",
}));
// Story 5.8: la pulizia di backup e risultati dei set ha i suoi test.
vi.mock("@/lib/referto-in-corso", () => ({ pulisciRefertoInCorsoSenzaErrori: async () => true }));

// Mirror dello stile di mock di app/(configurazione)/menu-pubblico/actions.test.ts:
// mock diretto di @/lib/torneo (non @/lib/prisma) - da quando le scritture
// sono state spostate li' (review fix, Story 20.1), stesso principio di
// separazione dei livelli gia' in uso per menu-pubblico.
const requireRuoloMock = vi.fn();
const trovaEdizioneTorneoPerIdMock = vi.fn();
const trovaPalestraPerIdMock = vi.fn();
const creaEdizioneTorneoMock = vi.fn();
const aggiornaNomiSettimaneTorneoMock = vi.fn();
const aggiornaVisibilitaSettimanaTorneoMock = vi.fn();
const cancellaEdizioneTorneoMock = vi.fn();
const creaCategoriaTorneoMock = vi.fn();
const aggiornaCategoriaTorneoMock = vi.fn();
const cancellaCategoriaTorneoMock = vi.fn();
const trovaCategoriaTorneoPerIdMock = vi.fn();
const elencaCategorieTorneoMock = vi.fn();
const contaSquadreTorneoMock = vi.fn();
const contaIscrizioniEdizioneMock = vi.fn();
const contaSquadreRichiesteCategoriaMock = vi.fn();
const creaSquadraTorneoMock = vi.fn();
const aggiornaSquadraTorneoMock = vi.fn();
const cancellaSquadraTorneoMock = vi.fn();
const trovaSquadraTorneoPerIdMock = vi.fn();
const elencaSquadreTorneoMock = vi.fn();
const contaPartiteTorneoMock = vi.fn();
const contaPartiteTorneoTabelloneMock = vi.fn();
const prossimoNumeroPartitaTorneoMock = vi.fn();
const creaPartiteTorneoMock = vi.fn();
const cancellaPartiteTorneoMock = vi.fn();
const elencaPartiteTorneoMock = vi.fn();
const aggiornaRisultatoPartitaTorneoMock = vi.fn();
const segnaRegistrataAManoMock = vi.fn();
const trovaPartitaTorneoPerIdMock = vi.fn();
const creaSlotTorneoMock = vi.fn();
const creaSlotTorneoPerSelezioneMock = vi.fn();
const trovaSlotTorneoPerIdMock = vi.fn();
const trovaCampoPerIdMock = vi.fn();
const cancellaSlotTorneoMock = vi.fn();
const aggiornaSlotTorneoMock = vi.fn();
const assegnaSlotPartitaTorneoMock = vi.fn();
const assegnaRefertistaPartitaTorneoMock = vi.fn();
const elencaSlotTorneoLiberiMock = vi.fn();
const elencaSlotOccupatiEdizioneMock = vi.fn();
const prenotaSlotTorneoMock = vi.fn();
const rimuoviPrenotazioneSlotTorneoMock = vi.fn();
const trovaSlotPrenotatoMock = vi.fn();
const revalidatePathMock = vi.fn();
const caricaVolantinoTorneoMock = vi.fn();
const percorsiPdfCategoriaMock = vi.fn();
const rimuoviPdfRefertiMock = vi.fn();

// Story 5.7: "Cancella tutte le partite" cancella anche i PDF dei referti.
vi.mock("@/lib/storage/referti-pdf", () => ({
  rimuoviPdfReferti: rimuoviPdfRefertiMock,
}));

vi.mock("@/lib/auth/require-ruolo", () => ({
  requireRuolo: requireRuoloMock,
}));

// Story 20.5: caricaVolantinoTorneoAction riusa caricaVolantinoTorneo -
// mockata qui come funzione intera (gia' testata per conto proprio in
// lib/storage/volantino-torneo.test.ts), stesso principio di
// caricaFotoSquadra in gruppi/actions.test.ts.
vi.mock("@/lib/storage/volantino-torneo", () => ({
  caricaVolantinoTorneo: caricaVolantinoTorneoMock,
}));

// caricaVolantinoTorneoAction legge la sessione tramite createClient() solo
// per passarla a caricaVolantinoTorneo (mockata sopra) - un oggetto vuoto
// basta, nessun metodo del client viene davvero invocato in questi test.
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({}),
}));

vi.mock("@/lib/torneo", () => ({
  trovaEdizioneTorneoPerId: trovaEdizioneTorneoPerIdMock,
  trovaPalestraPerId: trovaPalestraPerIdMock,
  creaEdizioneTorneo: creaEdizioneTorneoMock,
  aggiornaNomiSettimaneTorneo: aggiornaNomiSettimaneTorneoMock,
  aggiornaVisibilitaSettimanaTorneo: aggiornaVisibilitaSettimanaTorneoMock,
  cancellaEdizioneTorneo: cancellaEdizioneTorneoMock,
  creaCategoriaTorneo: creaCategoriaTorneoMock,
  aggiornaCategoriaTorneo: aggiornaCategoriaTorneoMock,
  cancellaCategoriaTorneo: cancellaCategoriaTorneoMock,
  trovaCategoriaTorneoPerId: trovaCategoriaTorneoPerIdMock,
  elencaCategorieTorneo: elencaCategorieTorneoMock,
  contaSquadreTorneo: contaSquadreTorneoMock,
  contaIscrizioniEdizione: contaIscrizioniEdizioneMock,
  contaSquadreRichiesteCategoria: contaSquadreRichiesteCategoriaMock,
  creaSquadraTorneo: creaSquadraTorneoMock,
  aggiornaSquadraTorneo: aggiornaSquadraTorneoMock,
  cancellaSquadraTorneo: cancellaSquadraTorneoMock,
  trovaSquadraTorneoPerId: trovaSquadraTorneoPerIdMock,
  elencaSquadreTorneo: elencaSquadreTorneoMock,
  contaPartiteTorneo: contaPartiteTorneoMock,
  contaPartiteTorneoTabellone: contaPartiteTorneoTabelloneMock,
  prossimoNumeroPartitaTorneo: prossimoNumeroPartitaTorneoMock,
  creaPartiteTorneo: creaPartiteTorneoMock,
  cancellaPartiteTorneo: cancellaPartiteTorneoMock,
  percorsiPdfCategoria: percorsiPdfCategoriaMock,
  elencaPartiteTorneo: elencaPartiteTorneoMock,
  aggiornaRisultatoPartitaTorneo: aggiornaRisultatoPartitaTorneoMock,
  segnaRegistrataAMano: segnaRegistrataAManoMock,
  trovaPartitaTorneoPerId: trovaPartitaTorneoPerIdMock,
  creaSlotTorneo: creaSlotTorneoMock,
  creaSlotTorneoPerSelezione: creaSlotTorneoPerSelezioneMock,
  trovaSlotTorneoPerId: trovaSlotTorneoPerIdMock,
  trovaCampoPerId: trovaCampoPerIdMock,
  cancellaSlotTorneo: cancellaSlotTorneoMock,
  aggiornaSlotTorneo: aggiornaSlotTorneoMock,
  assegnaSlotPartitaTorneo: assegnaSlotPartitaTorneoMock,
  assegnaRefertistaPartitaTorneo: assegnaRefertistaPartitaTorneoMock,
  elencaSlotTorneoLiberi: elencaSlotTorneoLiberiMock,
  elencaSlotOccupatiEdizione: elencaSlotOccupatiEdizioneMock,
  prenotaSlotTorneo: prenotaSlotTorneoMock,
  rimuoviPrenotazioneSlotTorneo: rimuoviPrenotazioneSlotTorneoMock,
  trovaSlotPrenotato: trovaSlotPrenotatoMock,
}));

vi.mock("next/cache", () => ({
  revalidatePath: revalidatePathMock,
}));

// Story 2.5: actions.ts importa anche lib/assegnazioni-tablet.ts (Prisma) -
// la sua Server Action e' testata in actions-tablet.test.ts.
vi.mock("@/lib/assegnazioni-tablet", () => ({
  assegnaTabletPartita: vi.fn(),
  trovaUtenteConRuoliPerId: vi.fn(),
  trovaTabletAssegnato: vi.fn(),
}));

const {
  creaEdizioneTorneoAction,
  aggiornaNomiSettimaneAction,
  aggiornaVisibilitaSettimanaTorneoAction,
  cancellaEdizioneTorneoAction,
  creaCategoriaTorneoAction,
  aggiornaCategoriaTorneoAction,
  cancellaCategoriaTorneoAction,
  creaSquadraTorneoAction,
  aggiornaSquadraTorneoAction,
  cancellaSquadraTorneoAction,
  generaCalendarioGironiAction,
  cancellaPartiteTorneoAction,
  salvaRisultatoPartitaTorneoAction,
  generaTabelloneAction,
  caricaVolantinoTorneoAction,
  creaSlotTorneoAction,
  aggiornaSlotTorneoAction,
  cancellaSlotTorneoAction,
  assegnaSlotPartitaTorneoAction,
  assegnaRefertistaPartitaTorneoAction,
  prenotaSlotIpoteticoAction,
} = await import("./actions");

// Story 20.18: valori tipo string[] ora accettati (non solo string) - la
// checklist Palestra x Campo della fase GIRONE invia piu' valori sotto lo
// stesso nome "selezioneSlotGirone" (un <input type="checkbox"> per riga),
// letti lato server con formData.getAll(), non formData.get().
function buildFormData(fields: Record<string, string | string[]>, file?: File | null) {
  const formData = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (Array.isArray(value)) {
      for (const v of value) formData.append(key, v);
    } else {
      formData.append(key, value);
    }
  }
  if (file) formData.append("file", file);
  return formData;
}

// Story 20.5: bytes reali con magic-byte corretto - contenutoCorrispondeAlMimeImmagine
// non e' mockata, gira per davvero, stesso principio gia' stabilito in
// gruppi/actions.test.ts.
const MAGIC_BYTES: Record<string, number[]> = {
  "image/png": [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  "image/jpeg": [0xff, 0xd8, 0xff],
};

function fileValido(nome = "volantino.png", tipo = "image/png", dimensione = 1024) {
  const bytes = new Uint8Array(dimensione);
  const magic = MAGIC_BYTES[tipo];
  if (magic && dimensione >= magic.length) bytes.set(magic, 0);
  return new File([bytes], nome, { type: tipo });
}

const campiCategoriaValidi = {
  edizioneTorneoId: "edizione-1",
  nome: "Under 14",
  settimana: "SETTIMANA_1",
  numeroMassimoSquadre: "8",
};

const campiSquadraValidi = {
  categoriaTorneoId: "categoria-1",
  nome: "ASD Uno",
  girone: "GIRONE_A",
  referente: "Mario Rossi",
  contatto: "333 1234567",
};

beforeEach(() => {
  requireRuoloMock.mockReset();
  requireRuoloMock.mockResolvedValue(null);
  trovaEdizioneTorneoPerIdMock.mockReset();
  trovaEdizioneTorneoPerIdMock.mockResolvedValue({ id: "edizione-1", anno: 2027 });
  trovaPalestraPerIdMock.mockReset();
  trovaPalestraPerIdMock.mockResolvedValue({ id: "palestra-1", nome: "Palestra Comunale" });
  creaEdizioneTorneoMock.mockReset();
  aggiornaNomiSettimaneTorneoMock.mockReset();
  aggiornaVisibilitaSettimanaTorneoMock.mockReset();
  cancellaEdizioneTorneoMock.mockReset();
  creaCategoriaTorneoMock.mockReset();
  aggiornaCategoriaTorneoMock.mockReset();
  cancellaCategoriaTorneoMock.mockReset();
  elencaCategorieTorneoMock.mockReset();
  elencaCategorieTorneoMock.mockResolvedValue([]);
  trovaCategoriaTorneoPerIdMock.mockReset();
  trovaCategoriaTorneoPerIdMock.mockResolvedValue({
    id: "categoria-1",
    nome: "Under 14",
    numeroMassimoSquadre: 8,
    edizioneTorneoId: "edizione-1",
  });
  contaSquadreTorneoMock.mockReset();
  contaSquadreTorneoMock.mockResolvedValue(0);
  creaSquadraTorneoMock.mockReset();
  aggiornaSquadraTorneoMock.mockReset();
  cancellaSquadraTorneoMock.mockReset();
  trovaSquadraTorneoPerIdMock.mockReset();
  trovaSquadraTorneoPerIdMock.mockResolvedValue({
    id: "squadra-1",
    nome: "ASD Uno",
    girone: "GIRONE_A",
    categoriaTorneoId: "categoria-1",
  });
  elencaSquadreTorneoMock.mockReset();
  contaPartiteTorneoMock.mockReset();
  contaPartiteTorneoMock.mockResolvedValue(0);
  contaPartiteTorneoTabelloneMock.mockReset();
  contaPartiteTorneoTabelloneMock.mockResolvedValue(0);
  // Story 20.11: nessuna PartitaTorneo esistente per default (Edizione
  // "vuota") - la prima generazione riceve quindi 1, 2, 3... in sequenza
  // (AC #1), stesso stato "mai generato" gia' assunto implicitamente dai
  // test pre-esistenti.
  prossimoNumeroPartitaTorneoMock.mockReset();
  prossimoNumeroPartitaTorneoMock.mockResolvedValue(1);
  creaPartiteTorneoMock.mockReset();
  cancellaPartiteTorneoMock.mockReset();
  elencaPartiteTorneoMock.mockReset();
  elencaPartiteTorneoMock.mockResolvedValue([]);
  aggiornaRisultatoPartitaTorneoMock.mockReset();
  segnaRegistrataAManoMock.mockReset();
  segnaRegistrataAManoMock.mockResolvedValue({ count: 0 });
  trovaPartitaTorneoPerIdMock.mockReset();
  trovaPartitaTorneoPerIdMock.mockResolvedValue({
    id: "partita-1",
    categoriaTorneoId: "categoria-1",
    fase: "GIRONE",
    tabellone: null,
  });
  creaSlotTorneoMock.mockReset();
  creaSlotTorneoPerSelezioneMock.mockReset();
  // Story 20.18: default "successo" per non dover ripetere il mock in ogni
  // singolo test di validazione che riusa campiSlotGironeValidi (fase
  // GIRONE) solo per arrivare fino in fondo alla Server Action - il valore
  // esatto del conteggio/nessunaPalestraCensita non e' rilevante per quei
  // test.
  creaSlotTorneoPerSelezioneMock.mockResolvedValue({ count: 1, nessunaPalestraCensita: false });
  trovaSlotTorneoPerIdMock.mockReset();
  trovaCampoPerIdMock.mockReset();
  cancellaSlotTorneoMock.mockReset();
  aggiornaSlotTorneoMock.mockReset();
  assegnaSlotPartitaTorneoMock.mockReset();
  assegnaRefertistaPartitaTorneoMock.mockReset();
  // Story 20.9: nessuno Slot libero di default - l'auto-assegnazione
  // best-effort (assegnaSlotAutomaticamente) e' quindi un no-op silenzioso a
  // meno che un test specifico non fornisca Slot liberi, stesso stato
  // "nessuno Slot mai creato" che i test pre-esistenti di
  // generaTabelloneAction/salvaRisultatoPartitaTorneoAction gia' assumono
  // implicitamente.
  elencaSlotTorneoLiberiMock.mockReset();
  elencaSlotTorneoLiberiMock.mockResolvedValue([]);
  // Story 20.21: nessuna prenotazione anticipata per default - la nuova
  // ricerca "riga esatta" dentro assegnaSlotAutomaticamente e' quindi un
  // no-op silenzioso a meno che un test specifico non fornisca una
  // prenotazione, stesso principio del default "nessuno Slot libero" sopra.
  trovaSlotPrenotatoMock.mockReset();
  trovaSlotPrenotatoMock.mockResolvedValue(null);
  prenotaSlotTorneoMock.mockReset();
  rimuoviPrenotazioneSlotTorneoMock.mockReset();
  // Story 20.21 (Patch B): nessuno Slot occupato da una Partita reale per
  // default - i test che verificano il rifiuto impostano esplicitamente
  // l'array con l'id dello Slot in questione.
  elencaSlotOccupatiEdizioneMock.mockReset();
  elencaSlotOccupatiEdizioneMock.mockResolvedValue([]);
  revalidatePathMock.mockReset();
  caricaVolantinoTorneoMock.mockReset();
});

describe("creaEdizioneTorneoAction", () => {
  it("returns FORBIDDEN and does nothing if the caller is not Admin/Dirigente", async () => {
    requireRuoloMock.mockResolvedValue({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });

    const result = await creaEdizioneTorneoAction(undefined, buildFormData({ anno: "2027" }));

    expect(result).toEqual({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });
    expect(requireRuoloMock).toHaveBeenCalledWith(["ADMIN", "DIRIGENTE"]);
    expect(creaEdizioneTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when anno is missing", async () => {
    const result = await creaEdizioneTorneoAction(undefined, buildFormData({ anno: "" }));

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "L'anno è obbligatorio." },
    });
    expect(creaEdizioneTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when anno is not numeric", async () => {
    const result = await creaEdizioneTorneoAction(
      undefined,
      buildFormData({ anno: "duemilaventisette" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "L'anno deve essere un numero intero." },
    });
    expect(creaEdizioneTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when anno is below the minimum", async () => {
    const result = await creaEdizioneTorneoAction(undefined, buildFormData({ anno: "0" }));

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "L'anno deve essere tra 2000 e 2100." },
    });
    expect(creaEdizioneTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when anno is above the maximum", async () => {
    const result = await creaEdizioneTorneoAction(undefined, buildFormData({ anno: "99999" }));

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "L'anno deve essere tra 2000 e 2100." },
    });
    expect(creaEdizioneTorneoMock).not.toHaveBeenCalled();
  });

  // Story 20.7: Nome obbligatorio, validato dopo l'anno.
  it("returns a validation error when nome is missing", async () => {
    const result = await creaEdizioneTorneoAction(
      undefined,
      buildFormData({ anno: "2027", nome: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Il nome è obbligatorio." },
    });
    expect(creaEdizioneTorneoMock).not.toHaveBeenCalled();
  });

  // Review fix (Blind Hunter): il .trim() e' pensato apposta per
  // intercettare una stringa di soli spazi - solo "" era testato finora.
  it("returns a validation error when nome is only whitespace", async () => {
    const result = await creaEdizioneTorneoAction(
      undefined,
      buildFormData({ anno: "2027", nome: "   " })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Il nome è obbligatorio." },
    });
    expect(creaEdizioneTorneoMock).not.toHaveBeenCalled();
  });

  // Review fix (Blind Hunter): il comportamento di trim non era mai
  // verificato - il valore passato a creaEdizioneTorneo deve essere gia'
  // ripulito dagli spazi ai margini.
  it("trims nome before passing it to creaEdizioneTorneo", async () => {
    creaEdizioneTorneoMock.mockResolvedValue({
      id: "edizione-1",
      anno: 2027,
      nome: "Memorial Mario Rossi",
    });

    await creaEdizioneTorneoAction(
      undefined,
      buildFormData({ anno: "2027", nome: "  Memorial Mario Rossi  " })
    );

    expect(creaEdizioneTorneoMock).toHaveBeenCalledWith(2027, "Memorial Mario Rossi");
  });

  // Review fix (Edge Case Hunter + Blind Hunter): nessun limite di
  // lunghezza server-side esisteva prima di questa patch - un FormData
  // manomesso poteva bypassare il maxLength=100 del widget.
  it("returns a validation error when nome exceeds 100 characters", async () => {
    const result = await creaEdizioneTorneoAction(
      undefined,
      buildFormData({ anno: "2027", nome: "a".repeat(101) })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Il nome non può superare i 100 caratteri." },
    });
    expect(creaEdizioneTorneoMock).not.toHaveBeenCalled();
  });

  it("accepts nome of exactly 100 characters", async () => {
    creaEdizioneTorneoMock.mockResolvedValue({ id: "edizione-1", anno: 2027, nome: "a".repeat(100) });

    const result = await creaEdizioneTorneoAction(
      undefined,
      buildFormData({ anno: "2027", nome: "a".repeat(100) })
    );

    expect(result).toEqual({ success: true });
  });

  // Review fix (Verification Gap Reviewer): la combinazione "anno invalido
  // + nome vuoto" non era mai stata testata - documenta che l'errore
  // sull'anno ha sempre priorita' (return anticipato), coerente con
  // l'ordine di validazione server anche se nel form il campo Nome compare
  // visivamente prima di Anno.
  it("reports the anno error first when both anno and nome are invalid", async () => {
    const result = await creaEdizioneTorneoAction(
      undefined,
      buildFormData({ anno: "0", nome: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "L'anno deve essere tra 2000 e 2100." },
    });
    expect(creaEdizioneTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error, not INTERNAL, when the year already exists (P2002)", async () => {
    creaEdizioneTorneoMock.mockRejectedValue(
      Object.assign(new Error("Unique constraint failed"), { code: "P2002" })
    );

    const result = await creaEdizioneTorneoAction(
      undefined,
      buildFormData({ anno: "2027", nome: "Memorial Mario Rossi" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Esiste già un'Edizione per l'anno 2027." },
    });
  });

  it("creates the Edizione (AC #1)", async () => {
    creaEdizioneTorneoMock.mockResolvedValue({
      id: "edizione-1",
      anno: 2027,
      nome: "Memorial Mario Rossi",
    });

    const result = await creaEdizioneTorneoAction(
      undefined,
      buildFormData({ anno: "2027", nome: "Memorial Mario Rossi" })
    );

    expect(result).toEqual({ success: true });
    expect(creaEdizioneTorneoMock).toHaveBeenCalledWith(2027, "Memorial Mario Rossi");
    expect(revalidatePathMock).toHaveBeenCalledWith("/app/torneo");
  });

  it("returns a friendly error, no crash, on an unexpected failure", async () => {
    creaEdizioneTorneoMock.mockRejectedValue(new Error("db down"));

    const result = await creaEdizioneTorneoAction(
      undefined,
      buildFormData({ anno: "2027", nome: "Memorial Mario Rossi" })
    );

    expect(result).toEqual({
      error: { code: "INTERNAL", message: "Impossibile creare l'Edizione. Riprova." },
    });
  });
});

describe("cancellaEdizioneTorneoAction", () => {
  it("returns FORBIDDEN and does nothing if the caller is not Admin/Dirigente", async () => {
    requireRuoloMock.mockResolvedValue({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });

    const result = await cancellaEdizioneTorneoAction(
      undefined,
      buildFormData({ id: "edizione-1" })
    );

    expect(result).toEqual({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });
    expect(cancellaEdizioneTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when id is missing", async () => {
    const result = await cancellaEdizioneTorneoAction(undefined, buildFormData({}));

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Edizione non specificata." },
    });
    expect(cancellaEdizioneTorneoMock).not.toHaveBeenCalled();
  });

  it("deletes the Edizione atomically (guard in the where clause) when it has no Categorie", async () => {
    cancellaEdizioneTorneoMock.mockResolvedValue({ count: 1 });

    const result = await cancellaEdizioneTorneoAction(
      undefined,
      buildFormData({ id: "edizione-1" })
    );

    expect(cancellaEdizioneTorneoMock).toHaveBeenCalledWith("edizione-1");
    expect(trovaEdizioneTorneoPerIdMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).toHaveBeenCalledWith("/app/torneo");
    expect(result).toEqual({ success: true });
  });

  it("blocks deletion with an explicit message when the Edizione has Categorie collegate", async () => {
    cancellaEdizioneTorneoMock.mockResolvedValue({ count: 0 });
    trovaEdizioneTorneoPerIdMock.mockResolvedValue({ id: "edizione-1", anno: 2027 });
    elencaCategorieTorneoMock.mockResolvedValue([{ id: "categoria-1" }]);

    const result = await cancellaEdizioneTorneoAction(
      undefined,
      buildFormData({ id: "edizione-1" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Impossibile cancellare: questa Edizione ha ancora Categorie collegate.",
      },
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  // Review fix (Edge Case Hunter, Story 20.9): count 0 con Categorie GIA'
  // svuotate (es. dopo "Cancella tutte le partite", Story 20.8) ma Slot
  // ancora presenti - messaggio distinto, altrimenti l'Admin cercherebbe
  // Categorie da cancellare che non esistono piu'.
  it("blocks deletion with a distinct message when only Slot orari are collegati (Categorie already empty)", async () => {
    cancellaEdizioneTorneoMock.mockResolvedValue({ count: 0 });
    trovaEdizioneTorneoPerIdMock.mockResolvedValue({ id: "edizione-1", anno: 2027 });
    elencaCategorieTorneoMock.mockResolvedValue([]);

    const result = await cancellaEdizioneTorneoAction(
      undefined,
      buildFormData({ id: "edizione-1" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message:
          "Impossibile cancellare: questa Edizione ha ancora Slot orari collegati - cancellali prima dalla pagina Slot.",
      },
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("returns INTERNAL, no crash, when the Edizione no longer exists at all", async () => {
    cancellaEdizioneTorneoMock.mockResolvedValue({ count: 0 });
    trovaEdizioneTorneoPerIdMock.mockResolvedValue(null);

    const result = await cancellaEdizioneTorneoAction(
      undefined,
      buildFormData({ id: "edizione-inesistente" })
    );

    expect(result).toEqual({
      error: { code: "INTERNAL", message: "Impossibile cancellare l'Edizione. Riprova." },
    });
  });

  it("returns a friendly error, no crash, when the delete throws", async () => {
    cancellaEdizioneTorneoMock.mockRejectedValue(new Error("db down"));

    const result = await cancellaEdizioneTorneoAction(
      undefined,
      buildFormData({ id: "edizione-1" })
    );

    expect(result).toEqual({
      error: { code: "INTERNAL", message: "Impossibile cancellare l'Edizione. Riprova." },
    });
  });
});

describe("caricaVolantinoTorneoAction", () => {
  it("returns FORBIDDEN and does nothing if the caller is not Admin/Dirigente", async () => {
    requireRuoloMock.mockResolvedValue({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });

    const result = await caricaVolantinoTorneoAction(
      undefined,
      buildFormData({ edizioneTorneoId: "edizione-1" }, fileValido())
    );

    expect(result).toEqual({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });
    expect(requireRuoloMock).toHaveBeenCalledWith(["ADMIN", "DIRIGENTE"]);
    expect(caricaVolantinoTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when edizioneTorneoId is missing", async () => {
    const result = await caricaVolantinoTorneoAction(
      undefined,
      buildFormData({}, fileValido())
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Edizione non specificata." },
    });
    expect(caricaVolantinoTorneoMock).not.toHaveBeenCalled();
  });

  it("returns VALIDATION when no file is selected", async () => {
    const result = await caricaVolantinoTorneoAction(
      undefined,
      buildFormData({ edizioneTorneoId: "edizione-1" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Seleziona un'immagine da caricare." },
    });
    expect(caricaVolantinoTorneoMock).not.toHaveBeenCalled();
  });

  it("returns VALIDATION for a disallowed MIME type", async () => {
    const result = await caricaVolantinoTorneoAction(
      undefined,
      buildFormData(
        { edizioneTorneoId: "edizione-1" },
        fileValido("volantino.gif", "image/gif")
      )
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Formato immagine non ammesso (solo PNG, JPG)." },
    });
    expect(caricaVolantinoTorneoMock).not.toHaveBeenCalled();
  });

  it("returns VALIDATION when the file exceeds the 2MB size limit", async () => {
    const fileTroppoGrande = fileValido("volantino.png", "image/png", 2 * 1024 * 1024 + 1);

    const result = await caricaVolantinoTorneoAction(
      undefined,
      buildFormData({ edizioneTorneoId: "edizione-1" }, fileTroppoGrande)
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Il file supera la dimensione massima di 2MB." },
    });
    expect(caricaVolantinoTorneoMock).not.toHaveBeenCalled();
  });

  // Review fix (Blind Hunter): il controllo e' "file.size > LIMITE" - un
  // file di dimensione ESATTAMENTE pari al limite deve essere accettato,
  // non solo rifiutato un byte sopra (unico caso testato finora).
  it("accepts a file of exactly the 2MB size limit", async () => {
    caricaVolantinoTorneoMock.mockResolvedValue(undefined);
    const fileAlLimite = fileValido("volantino.png", "image/png", 2 * 1024 * 1024);

    const result = await caricaVolantinoTorneoAction(
      undefined,
      buildFormData({ edizioneTorneoId: "edizione-1" }, fileAlLimite)
    );

    expect(result).toEqual({ success: true });
    expect(caricaVolantinoTorneoMock).toHaveBeenCalledWith({}, "edizione-1", fileAlLimite);
  });

  it("returns VALIDATION when file content doesn't match the declared MIME type", async () => {
    const fileConMimeFinto = new File([new Uint8Array([0, 0, 0, 0])], "volantino.png", {
      type: "image/png",
    });

    const result = await caricaVolantinoTorneoAction(
      undefined,
      buildFormData({ edizioneTorneoId: "edizione-1" }, fileConMimeFinto)
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Il contenuto del file non corrisponde al formato dichiarato.",
      },
    });
    expect(caricaVolantinoTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when the Edizione no longer exists", async () => {
    trovaEdizioneTorneoPerIdMock.mockResolvedValue(null);

    const result = await caricaVolantinoTorneoAction(
      undefined,
      buildFormData({ edizioneTorneoId: "edizione-inesistente" }, fileValido())
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Edizione non trovata." },
    });
    expect(caricaVolantinoTorneoMock).not.toHaveBeenCalled();
  });

  it("uploads the volantino and revalidates the Edizione page (AC #1)", async () => {
    caricaVolantinoTorneoMock.mockResolvedValue(undefined);
    const file = fileValido();

    const result = await caricaVolantinoTorneoAction(
      undefined,
      buildFormData({ edizioneTorneoId: "edizione-1" }, file)
    );

    expect(result).toEqual({ success: true });
    expect(caricaVolantinoTorneoMock).toHaveBeenCalledWith({}, "edizione-1", file);
    expect(revalidatePathMock).toHaveBeenCalledWith("/app/torneo/edizione-1");
  });

  it("returns a friendly error, no crash, when the upload throws", async () => {
    caricaVolantinoTorneoMock.mockRejectedValue(new Error("storage down"));

    const result = await caricaVolantinoTorneoAction(
      undefined,
      buildFormData({ edizioneTorneoId: "edizione-1" }, fileValido())
    );

    expect(result).toEqual({
      error: { code: "INTERNAL", message: "Impossibile caricare il volantino. Riprova." },
    });
  });
});

describe("aggiornaNomiSettimaneAction", () => {
  it("returns FORBIDDEN and does nothing if the caller is not Admin/Dirigente", async () => {
    requireRuoloMock.mockResolvedValue({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });

    const result = await aggiornaNomiSettimaneAction(
      undefined,
      buildFormData({ edizioneTorneoId: "edizione-1", nomeSettimana1: "Under 14/16" })
    );

    expect(result).toEqual({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });
    expect(requireRuoloMock).toHaveBeenCalledWith(["ADMIN", "DIRIGENTE"]);
    expect(aggiornaNomiSettimaneTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when edizioneTorneoId is missing", async () => {
    const result = await aggiornaNomiSettimaneAction(
      undefined,
      buildFormData({ nomeSettimana1: "Under 14/16" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Edizione non specificata." },
    });
    expect(aggiornaNomiSettimaneTorneoMock).not.toHaveBeenCalled();
  });

  it("returns VALIDATION when nomeSettimana1 exceeds 100 characters", async () => {
    const result = await aggiornaNomiSettimaneAction(
      undefined,
      buildFormData({ edizioneTorneoId: "edizione-1", nomeSettimana1: "a".repeat(101) })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Il nome della Settimana 1 non può superare i 100 caratteri.",
      },
    });
    expect(aggiornaNomiSettimaneTorneoMock).not.toHaveBeenCalled();
  });

  it("returns VALIDATION when nomeSettimana2 exceeds 100 characters", async () => {
    const result = await aggiornaNomiSettimaneAction(
      undefined,
      buildFormData({ edizioneTorneoId: "edizione-1", nomeSettimana2: "a".repeat(101) })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Il nome della Settimana 2 non può superare i 100 caratteri.",
      },
    });
    expect(aggiornaNomiSettimaneTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when the Edizione no longer exists", async () => {
    trovaEdizioneTorneoPerIdMock.mockResolvedValue(null);

    const result = await aggiornaNomiSettimaneAction(
      undefined,
      buildFormData({ edizioneTorneoId: "edizione-inesistente", nomeSettimana1: "Under 14/16" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Edizione non trovata." },
    });
    expect(aggiornaNomiSettimaneTorneoMock).not.toHaveBeenCalled();
  });

  it("saves both names and revalidates both the admin and the public page (AC #1)", async () => {
    aggiornaNomiSettimaneTorneoMock.mockResolvedValue({});

    const result = await aggiornaNomiSettimaneAction(
      undefined,
      buildFormData({
        edizioneTorneoId: "edizione-1",
        nomeSettimana1: "Under 14/16",
        nomeSettimana2: "Under 18/Senior",
      })
    );

    expect(result).toEqual({ success: true });
    expect(aggiornaNomiSettimaneTorneoMock).toHaveBeenCalledWith("edizione-1", {
      nomeSettimana1: "Under 14/16",
      nomeSettimana2: "Under 18/Senior",
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/app/torneo/edizione-1");
    expect(revalidatePathMock).toHaveBeenCalledWith("/torneo");
  });

  it("converts an empty field to null instead of persisting an empty string (I/O matrix)", async () => {
    aggiornaNomiSettimaneTorneoMock.mockResolvedValue({});

    const result = await aggiornaNomiSettimaneAction(
      undefined,
      buildFormData({
        edizioneTorneoId: "edizione-1",
        nomeSettimana1: "  ",
        nomeSettimana2: "Under 18/Senior",
      })
    );

    expect(result).toEqual({ success: true });
    expect(aggiornaNomiSettimaneTorneoMock).toHaveBeenCalledWith("edizione-1", {
      nomeSettimana1: null,
      nomeSettimana2: "Under 18/Senior",
    });
  });

  it("trims surrounding whitespace from a valid name before persisting (review fix, Blind Hunter)", async () => {
    aggiornaNomiSettimaneTorneoMock.mockResolvedValue({});

    const result = await aggiornaNomiSettimaneAction(
      undefined,
      buildFormData({
        edizioneTorneoId: "edizione-1",
        nomeSettimana1: "  Under 14/16  ",
      })
    );

    expect(result).toEqual({ success: true });
    expect(aggiornaNomiSettimaneTorneoMock).toHaveBeenCalledWith("edizione-1", {
      nomeSettimana1: "Under 14/16",
      nomeSettimana2: null,
    });
  });

  it("returns a friendly error, no crash, when the update throws", async () => {
    aggiornaNomiSettimaneTorneoMock.mockRejectedValue(new Error("db down"));

    const result = await aggiornaNomiSettimaneAction(
      undefined,
      buildFormData({ edizioneTorneoId: "edizione-1", nomeSettimana1: "Under 14/16" })
    );

    expect(result).toEqual({
      error: {
        code: "INTERNAL",
        message: "Impossibile aggiornare i nomi delle Settimane. Riprova.",
      },
    });
  });
});

describe("aggiornaVisibilitaSettimanaTorneoAction", () => {
  it("returns FORBIDDEN and does nothing if the caller is not Admin/Dirigente", async () => {
    requireRuoloMock.mockResolvedValue({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });

    const result = await aggiornaVisibilitaSettimanaTorneoAction(
      undefined,
      buildFormData({
        edizioneTorneoId: "edizione-1",
        settimana: "SETTIMANA_1",
        nascondiConcluse: "true",
      })
    );

    expect(result).toEqual({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });
    expect(requireRuoloMock).toHaveBeenCalledWith(["ADMIN", "DIRIGENTE"]);
    expect(aggiornaVisibilitaSettimanaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when edizioneTorneoId is missing", async () => {
    const result = await aggiornaVisibilitaSettimanaTorneoAction(
      undefined,
      buildFormData({ settimana: "SETTIMANA_1", nascondiConcluse: "true" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Edizione non specificata." },
    });
    expect(aggiornaVisibilitaSettimanaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when settimana is missing", async () => {
    const result = await aggiornaVisibilitaSettimanaTorneoAction(
      undefined,
      buildFormData({ edizioneTorneoId: "edizione-1", nascondiConcluse: "true" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "La settimana è obbligatoria." },
    });
    expect(aggiornaVisibilitaSettimanaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when settimana is not a valid SettimanaTorneo", async () => {
    const result = await aggiornaVisibilitaSettimanaTorneoAction(
      undefined,
      buildFormData({
        edizioneTorneoId: "edizione-1",
        settimana: "SETTIMANA_3",
        nascondiConcluse: "true",
      })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Settimana non valida." },
    });
    expect(aggiornaVisibilitaSettimanaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when nascondiConcluse is missing/malformed instead of silently treating it as false", async () => {
    const result = await aggiornaVisibilitaSettimanaTorneoAction(
      undefined,
      buildFormData({ edizioneTorneoId: "edizione-1", settimana: "SETTIMANA_1" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Valore non valido." },
    });
    expect(aggiornaVisibilitaSettimanaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when the Edizione no longer exists", async () => {
    trovaEdizioneTorneoPerIdMock.mockResolvedValue(null);

    const result = await aggiornaVisibilitaSettimanaTorneoAction(
      undefined,
      buildFormData({
        edizioneTorneoId: "edizione-inesistente",
        settimana: "SETTIMANA_1",
        nascondiConcluse: "true",
      })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Edizione non trovata." },
    });
    expect(aggiornaVisibilitaSettimanaTorneoMock).not.toHaveBeenCalled();
  });

  it("activates the flag for SETTIMANA_1 and revalidates both the admin and the public page", async () => {
    trovaEdizioneTorneoPerIdMock.mockResolvedValue({ id: "edizione-1" });
    aggiornaVisibilitaSettimanaTorneoMock.mockResolvedValue({});

    const result = await aggiornaVisibilitaSettimanaTorneoAction(
      undefined,
      buildFormData({
        edizioneTorneoId: "edizione-1",
        settimana: "SETTIMANA_1",
        nascondiConcluse: "true",
      })
    );

    expect(result).toEqual({ success: true });
    expect(aggiornaVisibilitaSettimanaTorneoMock).toHaveBeenCalledWith(
      "edizione-1",
      "SETTIMANA_1",
      true
    );
    expect(revalidatePathMock).toHaveBeenCalledWith("/app/torneo/edizione-1");
    expect(revalidatePathMock).toHaveBeenCalledWith("/torneo");
  });

  it("deactivates the flag for SETTIMANA_2 (nascondiConcluse: false)", async () => {
    trovaEdizioneTorneoPerIdMock.mockResolvedValue({ id: "edizione-1" });
    aggiornaVisibilitaSettimanaTorneoMock.mockResolvedValue({});

    const result = await aggiornaVisibilitaSettimanaTorneoAction(
      undefined,
      buildFormData({
        edizioneTorneoId: "edizione-1",
        settimana: "SETTIMANA_2",
        nascondiConcluse: "false",
      })
    );

    expect(result).toEqual({ success: true });
    expect(aggiornaVisibilitaSettimanaTorneoMock).toHaveBeenCalledWith(
      "edizione-1",
      "SETTIMANA_2",
      false
    );
  });

  it("returns a friendly error, no crash, when the update throws", async () => {
    trovaEdizioneTorneoPerIdMock.mockResolvedValue({ id: "edizione-1" });
    aggiornaVisibilitaSettimanaTorneoMock.mockRejectedValue(new Error("db down"));

    const result = await aggiornaVisibilitaSettimanaTorneoAction(
      undefined,
      buildFormData({
        edizioneTorneoId: "edizione-1",
        settimana: "SETTIMANA_1",
        nascondiConcluse: "true",
      })
    );

    expect(result).toEqual({
      error: {
        code: "INTERNAL",
        message: "Impossibile aggiornare la visibilità della Settimana. Riprova.",
      },
    });
  });
});

describe("creaCategoriaTorneoAction", () => {
  it("returns FORBIDDEN and does nothing if the caller is not Admin/Dirigente", async () => {
    requireRuoloMock.mockResolvedValue({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });

    const result = await creaCategoriaTorneoAction(
      undefined,
      buildFormData(campiCategoriaValidi)
    );

    expect(result).toEqual({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });
    expect(creaCategoriaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when edizioneTorneoId is missing", async () => {
    const result = await creaCategoriaTorneoAction(
      undefined,
      buildFormData({ ...campiCategoriaValidi, edizioneTorneoId: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Edizione non specificata." },
    });
    expect(creaCategoriaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when nome is missing", async () => {
    const result = await creaCategoriaTorneoAction(
      undefined,
      buildFormData({ ...campiCategoriaValidi, nome: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Il nome è obbligatorio." },
    });
    expect(creaCategoriaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when settimana is missing", async () => {
    const result = await creaCategoriaTorneoAction(
      undefined,
      buildFormData({ ...campiCategoriaValidi, settimana: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "La settimana è obbligatoria." },
    });
    expect(creaCategoriaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when settimana is not a valid SettimanaTorneo value", async () => {
    const result = await creaCategoriaTorneoAction(
      undefined,
      buildFormData({ ...campiCategoriaValidi, settimana: "SETTIMANA_3" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Settimana non valida." },
    });
    expect(creaCategoriaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when numeroMassimoSquadre is missing", async () => {
    const result = await creaCategoriaTorneoAction(
      undefined,
      buildFormData({ ...campiCategoriaValidi, numeroMassimoSquadre: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Il numero massimo di squadre è obbligatorio." },
    });
    expect(creaCategoriaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when numeroMassimoSquadre is not numeric", async () => {
    const result = await creaCategoriaTorneoAction(
      undefined,
      buildFormData({ ...campiCategoriaValidi, numeroMassimoSquadre: "otto" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Il numero massimo di squadre deve essere un numero intero.",
      },
    });
    expect(creaCategoriaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when numeroMassimoSquadre is below the minimum", async () => {
    const result = await creaCategoriaTorneoAction(
      undefined,
      buildFormData({ ...campiCategoriaValidi, numeroMassimoSquadre: "1" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Il numero massimo di squadre deve essere tra 2 e 8.",
      },
    });
    expect(creaCategoriaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when numeroMassimoSquadre is above the maximum", async () => {
    const result = await creaCategoriaTorneoAction(
      undefined,
      buildFormData({ ...campiCategoriaValidi, numeroMassimoSquadre: "9" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Il numero massimo di squadre deve essere tra 2 e 8.",
      },
    });
    expect(creaCategoriaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error, not a generic INTERNAL, when the Edizione no longer exists (review fix)", async () => {
    trovaEdizioneTorneoPerIdMock.mockResolvedValue(null);

    const result = await creaCategoriaTorneoAction(
      undefined,
      buildFormData(campiCategoriaValidi)
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Edizione non trovata." },
    });
    expect(creaCategoriaTorneoMock).not.toHaveBeenCalled();
  });

  it("creates the Categoria attached to the Edizione (AC #1)", async () => {
    creaCategoriaTorneoMock.mockResolvedValue({ id: "categoria-1" });

    const result = await creaCategoriaTorneoAction(
      undefined,
      buildFormData(campiCategoriaValidi)
    );

    expect(result).toEqual({ success: true });
    expect(creaCategoriaTorneoMock).toHaveBeenCalledWith({
      nome: "Under 14",
      settimana: "SETTIMANA_1",
      numeroMassimoSquadre: 8,
      edizioneTorneoId: "edizione-1",
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/app/torneo/edizione-1");
  });

  it("returns a friendly error, no crash, when the create fails", async () => {
    creaCategoriaTorneoMock.mockRejectedValue(new Error("db down"));

    const result = await creaCategoriaTorneoAction(
      undefined,
      buildFormData(campiCategoriaValidi)
    );

    expect(result).toEqual({
      error: { code: "INTERNAL", message: "Impossibile creare la Categoria. Riprova." },
    });
  });
});

describe("aggiornaCategoriaTorneoAction", () => {
  it("returns FORBIDDEN and does nothing if the caller is not Admin/Dirigente", async () => {
    requireRuoloMock.mockResolvedValue({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });

    const result = await aggiornaCategoriaTorneoAction(
      undefined,
      buildFormData({ ...campiCategoriaValidi, id: "categoria-1" })
    );

    expect(result).toEqual({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });
    expect(aggiornaCategoriaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when id is missing", async () => {
    const result = await aggiornaCategoriaTorneoAction(
      undefined,
      buildFormData(campiCategoriaValidi)
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Categoria non specificata." },
    });
    expect(aggiornaCategoriaTorneoMock).not.toHaveBeenCalled();
  });

  it("reuses the same field validation as creaCategoriaTorneoAction (e.g. rejects an invalid settimana)", async () => {
    const result = await aggiornaCategoriaTorneoAction(
      undefined,
      buildFormData({ ...campiCategoriaValidi, id: "categoria-1", settimana: "NON_VALIDA" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Settimana non valida." },
    });
    expect(aggiornaCategoriaTorneoMock).not.toHaveBeenCalled();
  });

  it("updates the Categoria (AC)", async () => {
    aggiornaCategoriaTorneoMock.mockResolvedValue({ count: 1 });

    const result = await aggiornaCategoriaTorneoAction(
      undefined,
      buildFormData({ ...campiCategoriaValidi, id: "categoria-1" })
    );

    expect(result).toEqual({ success: true });
    expect(aggiornaCategoriaTorneoMock).toHaveBeenCalledWith("categoria-1", "edizione-1", {
      nome: "Under 14",
      settimana: "SETTIMANA_1",
      numeroMassimoSquadre: 8,
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/app/torneo/edizione-1");
  });

  it("returns a validation error when the new numeroMassimoSquadre is below the Squadre already iscritte (review fix, Story 20.2)", async () => {
    contaSquadreTorneoMock.mockResolvedValue(5);

    const result = await aggiornaCategoriaTorneoAction(
      undefined,
      buildFormData({ ...campiCategoriaValidi, id: "categoria-1", numeroMassimoSquadre: "4" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Non puoi impostare un massimo inferiore alle 5 squadre già iscritte.",
      },
    });
    expect(aggiornaCategoriaTorneoMock).not.toHaveBeenCalled();
  });

  it("allows lowering numeroMassimoSquadre exactly to the current Squadre count", async () => {
    contaSquadreTorneoMock.mockResolvedValue(4);
    aggiornaCategoriaTorneoMock.mockResolvedValue({ count: 1 });

    const result = await aggiornaCategoriaTorneoAction(
      undefined,
      buildFormData({ ...campiCategoriaValidi, id: "categoria-1", numeroMassimoSquadre: "4" })
    );

    expect(result).toEqual({ success: true });
  });

  it("returns a validation error, not a silent no-op, when id/edizioneTorneoId don't match any row (review fix)", async () => {
    aggiornaCategoriaTorneoMock.mockResolvedValue({ count: 0 });

    const result = await aggiornaCategoriaTorneoAction(
      undefined,
      buildFormData({ ...campiCategoriaValidi, id: "categoria-1" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Categoria non trovata in questa Edizione." },
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("returns a friendly error, no crash, when the update fails", async () => {
    aggiornaCategoriaTorneoMock.mockRejectedValue(new Error("db down"));

    const result = await aggiornaCategoriaTorneoAction(
      undefined,
      buildFormData({ ...campiCategoriaValidi, id: "categoria-1" })
    );

    expect(result).toEqual({
      error: { code: "INTERNAL", message: "Impossibile aggiornare la Categoria. Riprova." },
    });
  });
});

describe("cancellaCategoriaTorneoAction", () => {
  it("returns FORBIDDEN and does nothing if the caller is not Admin/Dirigente", async () => {
    requireRuoloMock.mockResolvedValue({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });

    const result = await cancellaCategoriaTorneoAction(
      undefined,
      buildFormData({ id: "categoria-1", edizioneTorneoId: "edizione-1" })
    );

    expect(result).toEqual({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });
    expect(cancellaCategoriaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when id or edizioneTorneoId is missing", async () => {
    const result = await cancellaCategoriaTorneoAction(
      undefined,
      buildFormData({ id: "categoria-1" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Categoria non specificata." },
    });
    expect(cancellaCategoriaTorneoMock).not.toHaveBeenCalled();
  });

  it("deletes the Categoria (no sporting dependency guard in this story)", async () => {
    cancellaCategoriaTorneoMock.mockResolvedValue({ count: 1 });

    const result = await cancellaCategoriaTorneoAction(
      undefined,
      buildFormData({ id: "categoria-1", edizioneTorneoId: "edizione-1" })
    );

    expect(cancellaCategoriaTorneoMock).toHaveBeenCalledWith("categoria-1", "edizione-1");
    expect(revalidatePathMock).toHaveBeenCalledWith("/app/torneo/edizione-1");
    expect(result).toEqual({ success: true });
  });

  it("returns a validation error (not a silent success) when id/edizioneTorneoId don't match any row (review fix)", async () => {
    cancellaCategoriaTorneoMock.mockResolvedValue({ count: 0 });
    trovaCategoriaTorneoPerIdMock.mockResolvedValue(null);

    const result = await cancellaCategoriaTorneoAction(
      undefined,
      buildFormData({ id: "categoria-1", edizioneTorneoId: "edizione-1" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Categoria non trovata in questa Edizione." },
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("blocks deletion with an explicit message when the Categoria has Squadre collegate (Story 20.2)", async () => {
    cancellaCategoriaTorneoMock.mockResolvedValue({ count: 0 });
    trovaCategoriaTorneoPerIdMock.mockResolvedValue({
      id: "categoria-1",
      nome: "Under 14",
      numeroMassimoSquadre: 8,
      edizioneTorneoId: "edizione-1",
    });
    elencaSquadreTorneoMock.mockResolvedValue([{ id: "squadra-1", girone: "GIRONE_A" }]);

    const result = await cancellaCategoriaTorneoAction(
      undefined,
      buildFormData({ id: "categoria-1", edizioneTorneoId: "edizione-1" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Impossibile cancellare: questa Categoria ha ancora Squadre collegate.",
      },
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  // Story 20.21: disambiguazione mirror di cancellaEdizioneTorneoAction
  // (Story 20.9) - quando la Categoria non ha piu' Squadre, il blocco puo'
  // essere solo l'altra relazione (Slot prenotati per il prospetto
  // ipotetico), messaggio esplicito distinto.
  it("blocks deletion with an explicit message when the Categoria has Slot prenotati but no Squadre left (Story 20.21)", async () => {
    cancellaCategoriaTorneoMock.mockResolvedValue({ count: 0 });
    trovaCategoriaTorneoPerIdMock.mockResolvedValue({
      id: "categoria-1",
      nome: "Under 14",
      numeroMassimoSquadre: 8,
      edizioneTorneoId: "edizione-1",
    });
    elencaSquadreTorneoMock.mockResolvedValue([]);

    const result = await cancellaCategoriaTorneoAction(
      undefined,
      buildFormData({ id: "categoria-1", edizioneTorneoId: "edizione-1" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message:
          "Impossibile cancellare: questa Categoria ha ancora Slot prenotati per il prospetto ipotetico - rimuovi prima quelle prenotazioni.",
      },
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("returns a friendly error, no crash, when the delete throws an unexpected error", async () => {
    cancellaCategoriaTorneoMock.mockRejectedValue(new Error("db down"));

    const result = await cancellaCategoriaTorneoAction(
      undefined,
      buildFormData({ id: "categoria-1", edizioneTorneoId: "edizione-1" })
    );

    expect(result).toEqual({
      error: { code: "INTERNAL", message: "Impossibile cancellare la Categoria. Riprova." },
    });
  });
});

describe("creaSquadraTorneoAction", () => {
  it("returns FORBIDDEN and does nothing if the caller is not Admin/Dirigente", async () => {
    requireRuoloMock.mockResolvedValue({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });

    const result = await creaSquadraTorneoAction(undefined, buildFormData(campiSquadraValidi));

    expect(result).toEqual({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });
    expect(creaSquadraTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when categoriaTorneoId is missing", async () => {
    const result = await creaSquadraTorneoAction(
      undefined,
      buildFormData({ ...campiSquadraValidi, categoriaTorneoId: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Categoria non specificata." },
    });
    expect(creaSquadraTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when nome is missing", async () => {
    const result = await creaSquadraTorneoAction(
      undefined,
      buildFormData({ ...campiSquadraValidi, nome: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Il nome è obbligatorio." },
    });
    expect(creaSquadraTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when girone is missing", async () => {
    const result = await creaSquadraTorneoAction(
      undefined,
      buildFormData({ ...campiSquadraValidi, girone: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Il girone è obbligatorio." },
    });
    expect(creaSquadraTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when girone is not a valid GironeTorneo value", async () => {
    const result = await creaSquadraTorneoAction(
      undefined,
      buildFormData({ ...campiSquadraValidi, girone: "GIRONE_C" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Girone non valido." },
    });
    expect(creaSquadraTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error, not a generic INTERNAL, when the Categoria no longer exists", async () => {
    trovaCategoriaTorneoPerIdMock.mockResolvedValue(null);

    const result = await creaSquadraTorneoAction(undefined, buildFormData(campiSquadraValidi));

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Categoria non trovata." },
    });
    expect(creaSquadraTorneoMock).not.toHaveBeenCalled();
  });

  it("rejects enrolling beyond numeroMassimoSquadre with an explicit message", async () => {
    trovaCategoriaTorneoPerIdMock.mockResolvedValue({
      id: "categoria-1",
      nome: "Under 14",
      numeroMassimoSquadre: 8,
      edizioneTorneoId: "edizione-1",
    });
    contaSquadreTorneoMock.mockResolvedValue(8);

    const result = await creaSquadraTorneoAction(undefined, buildFormData(campiSquadraValidi));

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Numero massimo di squadre raggiunto (8)." },
    });
    expect(creaSquadraTorneoMock).not.toHaveBeenCalled();
  });

  it("allows enrolling one below numeroMassimoSquadre (boundary, review fix)", async () => {
    trovaCategoriaTorneoPerIdMock.mockResolvedValue({
      id: "categoria-1",
      nome: "Under 14",
      numeroMassimoSquadre: 8,
      edizioneTorneoId: "edizione-1",
    });
    contaSquadreTorneoMock.mockResolvedValue(7);
    creaSquadraTorneoMock.mockResolvedValue({ id: "squadra-1" });

    const result = await creaSquadraTorneoAction(undefined, buildFormData(campiSquadraValidi));

    expect(result).toEqual({ success: true });
    expect(creaSquadraTorneoMock).toHaveBeenCalled();
  });

  it("returns a friendly error, no crash, when the Categoria/count lookup throws (review fix - now inside the same try/catch)", async () => {
    trovaCategoriaTorneoPerIdMock.mockRejectedValue(new Error("db down"));

    const result = await creaSquadraTorneoAction(undefined, buildFormData(campiSquadraValidi));

    expect(result).toEqual({
      error: { code: "INTERNAL", message: "Impossibile iscrivere la Squadra. Riprova." },
    });
    expect(creaSquadraTorneoMock).not.toHaveBeenCalled();
  });

  it("rejects enrolling a new Squadra once the girone calendar has been generated (review fix, Story 20.3)", async () => {
    contaPartiteTorneoMock.mockResolvedValue(6);

    const result = await creaSquadraTorneoAction(undefined, buildFormData(campiSquadraValidi));

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message:
          "Non puoi iscrivere una nuova Squadra: il calendario è già stato generato per questa Categoria.",
      },
    });
    expect(creaSquadraTorneoMock).not.toHaveBeenCalled();
  });

  it("creates the Squadra attached to the Categoria (AC #1), with referente/contatto normalized to null when blank", async () => {
    creaSquadraTorneoMock.mockResolvedValue({ id: "squadra-1" });

    const result = await creaSquadraTorneoAction(
      undefined,
      buildFormData({ ...campiSquadraValidi, referente: "  ", contatto: "  " })
    );

    expect(result).toEqual({ success: true });
    expect(creaSquadraTorneoMock).toHaveBeenCalledWith({
      nome: "ASD Uno",
      girone: "GIRONE_A",
      referente: null,
      contatto: null,
      categoriaTorneoId: "categoria-1",
    }, "tx");
    // Epic 29: posti e calendario controllati sotto il blocco della Categoria.
    expect(conBloccoCategoriaMock).toHaveBeenCalledWith("categoria-1", expect.any(Function));
    expect(contaSquadreTorneoMock).toHaveBeenCalledWith("categoria-1", "tx");
    expect(revalidatePathMock).toHaveBeenCalledWith("/app/torneo/edizione-1/categoria-1");
  });

  it("returns a friendly error, no crash, when the create fails", async () => {
    creaSquadraTorneoMock.mockRejectedValue(new Error("db down"));

    const result = await creaSquadraTorneoAction(undefined, buildFormData(campiSquadraValidi));

    expect(result).toEqual({
      error: { code: "INTERNAL", message: "Impossibile iscrivere la Squadra. Riprova." },
    });
  });
});

describe("aggiornaSquadraTorneoAction", () => {
  it("returns FORBIDDEN and does nothing if the caller is not Admin/Dirigente", async () => {
    requireRuoloMock.mockResolvedValue({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });

    const result = await aggiornaSquadraTorneoAction(
      undefined,
      buildFormData({ ...campiSquadraValidi, id: "squadra-1" })
    );

    expect(result).toEqual({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });
    expect(aggiornaSquadraTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when id is missing", async () => {
    const result = await aggiornaSquadraTorneoAction(
      undefined,
      buildFormData(campiSquadraValidi)
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Squadra non specificata." },
    });
    expect(aggiornaSquadraTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when categoriaTorneoId is missing on its own (review fix, both branches of the combined guard)", async () => {
    const result = await aggiornaSquadraTorneoAction(
      undefined,
      buildFormData({ ...campiSquadraValidi, id: "squadra-1", categoriaTorneoId: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Squadra non specificata." },
    });
    expect(aggiornaSquadraTorneoMock).not.toHaveBeenCalled();
  });

  it("reuses the same field validation as creaSquadraTorneoAction (e.g. rejects an invalid girone)", async () => {
    const result = await aggiornaSquadraTorneoAction(
      undefined,
      buildFormData({
        ...campiSquadraValidi,
        id: "squadra-1",
        girone: "NON_VALIDO",
      })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Girone non valido." },
    });
    expect(aggiornaSquadraTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error, not a generic INTERNAL, when the Categoria no longer exists (review fix)", async () => {
    trovaCategoriaTorneoPerIdMock.mockResolvedValue(null);

    const result = await aggiornaSquadraTorneoAction(
      undefined,
      buildFormData({ ...campiSquadraValidi, id: "squadra-1" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Categoria non trovata." },
    });
    expect(aggiornaSquadraTorneoMock).not.toHaveBeenCalled();
  });

  it("updates the Squadra, scoped on id + categoriaTorneoId only, and revalidates the path derived server-side (review fix)", async () => {
    aggiornaSquadraTorneoMock.mockResolvedValue({ count: 1 });

    const result = await aggiornaSquadraTorneoAction(
      undefined,
      buildFormData({ ...campiSquadraValidi, id: "squadra-1" })
    );

    expect(result).toEqual({ success: true });
    expect(aggiornaSquadraTorneoMock).toHaveBeenCalledWith("squadra-1", "categoria-1", {
      nome: "ASD Uno",
      girone: "GIRONE_A",
      referente: "Mario Rossi",
      contatto: "333 1234567",
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/app/torneo/edizione-1/categoria-1");
  });

  it("returns a validation error, not a silent no-op, when id/categoriaTorneoId don't match any row", async () => {
    aggiornaSquadraTorneoMock.mockResolvedValue({ count: 0 });

    const result = await aggiornaSquadraTorneoAction(
      undefined,
      buildFormData({ ...campiSquadraValidi, id: "squadra-1" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Squadra non trovata in questa Categoria." },
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("rejects changing girone once the calendar has been generated (review fix, Story 20.3)", async () => {
    trovaSquadraTorneoPerIdMock.mockResolvedValue({
      id: "squadra-1",
      nome: "ASD Uno",
      girone: "GIRONE_A",
      categoriaTorneoId: "categoria-1",
    });
    contaPartiteTorneoMock.mockResolvedValue(6);

    const result = await aggiornaSquadraTorneoAction(
      undefined,
      buildFormData({ ...campiSquadraValidi, id: "squadra-1", girone: "GIRONE_B" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message:
          "Non puoi cambiare il girone: il calendario è già stato generato per questa Categoria.",
      },
    });
    expect(aggiornaSquadraTorneoMock).not.toHaveBeenCalled();
  });

  it("allows updating other fields (girone unchanged) even after the calendar has been generated", async () => {
    trovaSquadraTorneoPerIdMock.mockResolvedValue({
      id: "squadra-1",
      nome: "ASD Uno",
      girone: "GIRONE_A",
      categoriaTorneoId: "categoria-1",
    });
    contaPartiteTorneoMock.mockResolvedValue(6);
    aggiornaSquadraTorneoMock.mockResolvedValue({ count: 1 });

    const result = await aggiornaSquadraTorneoAction(
      undefined,
      buildFormData({ ...campiSquadraValidi, id: "squadra-1", nome: "ASD Uno Modificata" })
    );

    expect(result).toEqual({ success: true });
    expect(aggiornaSquadraTorneoMock).toHaveBeenCalled();
  });

  it("returns a friendly error, no crash, when the update fails", async () => {
    aggiornaSquadraTorneoMock.mockRejectedValue(new Error("db down"));

    const result = await aggiornaSquadraTorneoAction(
      undefined,
      buildFormData({ ...campiSquadraValidi, id: "squadra-1" })
    );

    expect(result).toEqual({
      error: { code: "INTERNAL", message: "Impossibile aggiornare la Squadra. Riprova." },
    });
  });
});

describe("cancellaSquadraTorneoAction", () => {
  it("returns FORBIDDEN and does nothing if the caller is not Admin/Dirigente", async () => {
    requireRuoloMock.mockResolvedValue({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });

    const result = await cancellaSquadraTorneoAction(
      undefined,
      buildFormData({ id: "squadra-1", categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });
    expect(cancellaSquadraTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when id or categoriaTorneoId is missing", async () => {
    const result = await cancellaSquadraTorneoAction(
      undefined,
      buildFormData({ id: "squadra-1" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Squadra non specificata." },
    });
    expect(cancellaSquadraTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error, not a generic INTERNAL, when the Categoria no longer exists (review fix)", async () => {
    trovaCategoriaTorneoPerIdMock.mockResolvedValue(null);

    const result = await cancellaSquadraTorneoAction(
      undefined,
      buildFormData({ id: "squadra-1", categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Categoria non trovata." },
    });
    expect(cancellaSquadraTorneoMock).not.toHaveBeenCalled();
  });

  it("deletes the Squadra (no Partita dependency guard in this story) and revalidates the path derived server-side (review fix)", async () => {
    cancellaSquadraTorneoMock.mockResolvedValue({ count: 1 });

    const result = await cancellaSquadraTorneoAction(
      undefined,
      buildFormData({ id: "squadra-1", categoriaTorneoId: "categoria-1" })
    );

    expect(cancellaSquadraTorneoMock).toHaveBeenCalledWith("squadra-1", "categoria-1");
    expect(revalidatePathMock).toHaveBeenCalledWith("/app/torneo/edizione-1/categoria-1");
    expect(result).toEqual({ success: true });
  });

  it("returns a validation error (not a silent success) when id/categoriaTorneoId don't match any row", async () => {
    cancellaSquadraTorneoMock.mockResolvedValue({ count: 0 });
    trovaSquadraTorneoPerIdMock.mockResolvedValue(null);

    const result = await cancellaSquadraTorneoAction(
      undefined,
      buildFormData({ id: "squadra-1", categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Squadra non trovata in questa Categoria." },
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("returns an explicit message (not a generic INTERNAL) when the Squadra has Partite già generate (review fix, Story 20.3)", async () => {
    cancellaSquadraTorneoMock.mockResolvedValue({ count: 0 });
    trovaSquadraTorneoPerIdMock.mockResolvedValue({
      id: "squadra-1",
      nome: "ASD Uno",
      girone: "GIRONE_A",
      categoriaTorneoId: "categoria-1",
    });

    const result = await cancellaSquadraTorneoAction(
      undefined,
      buildFormData({ id: "squadra-1", categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Impossibile cancellare: questa Squadra ha già incontri generati.",
      },
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("returns a friendly error, no crash, when the delete throws an unexpected error", async () => {
    cancellaSquadraTorneoMock.mockRejectedValue(new Error("db down"));

    const result = await cancellaSquadraTorneoAction(
      undefined,
      buildFormData({ id: "squadra-1", categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: { code: "INTERNAL", message: "Impossibile cancellare la Squadra. Riprova." },
    });
  });
});

describe("generaCalendarioGironiAction", () => {
  it("returns FORBIDDEN and does nothing if the caller is not Admin/Dirigente", async () => {
    requireRuoloMock.mockResolvedValue({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });

    const result = await generaCalendarioGironiAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });
    expect(creaPartiteTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when categoriaTorneoId is missing", async () => {
    const result = await generaCalendarioGironiAction(undefined, buildFormData({}));

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Categoria non specificata." },
    });
    expect(creaPartiteTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error, not a generic INTERNAL, when the Categoria no longer exists", async () => {
    trovaCategoriaTorneoPerIdMock.mockResolvedValue(null);

    const result = await generaCalendarioGironiAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Categoria non trovata." },
    });
    expect(creaPartiteTorneoMock).not.toHaveBeenCalled();
  });

  it("rejects regenerating an already-generated calendar with an explicit message (idempotency)", async () => {
    contaPartiteTorneoMock.mockResolvedValue(6);

    const result = await generaCalendarioGironiAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Il calendario è già stato generato per questa Categoria.",
      },
    });
    expect(elencaSquadreTorneoMock).not.toHaveBeenCalled();
    expect(creaPartiteTorneoMock).not.toHaveBeenCalled();
  });

  it("rejects generation when a girone has fewer than 2 Squadre", async () => {
    elencaSquadreTorneoMock.mockResolvedValue([
      { id: "s1", girone: "GIRONE_A" },
      { id: "s2", girone: "GIRONE_A" },
      { id: "s3", girone: "GIRONE_B" },
    ]);

    const result = await generaCalendarioGironiAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Servono almeno 2 Squadre in ciascun girone per generare il calendario.",
      },
    });
    expect(creaPartiteTorneoMock).not.toHaveBeenCalled();
  });

  it("generates all pairs of each girone (all'italiana), never across gironi (AC #1)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue([
      { id: "a1", girone: "GIRONE_A" },
      { id: "a2", girone: "GIRONE_A" },
      { id: "a3", girone: "GIRONE_A" },
      { id: "b1", girone: "GIRONE_B" },
      { id: "b2", girone: "GIRONE_B" },
    ]);
    creaPartiteTorneoMock.mockResolvedValue({ count: 4 });

    const result = await generaCalendarioGironiAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({ success: true });
    // Story 20.11: ogni riga riceve edizioneTorneoId + un numero progressivo
    // consecutivo a partire dal prossimo numero disponibile dell'Edizione
    // (mockato a 1 di default, Edizione "vuota" - AC #1).
    expect(prossimoNumeroPartitaTorneoMock).toHaveBeenCalledWith("edizione-1", "tx");
    expect(conBloccoCategoriaMock).toHaveBeenCalledWith("categoria-1", expect.any(Function));
    expect(creaPartiteTorneoMock).toHaveBeenCalledWith([
      {
        categoriaTorneoId: "categoria-1",
        squadraCasaId: "a1",
        squadraOspiteId: "a2",
        edizioneTorneoId: "edizione-1",
        numero: 1,
      },
      {
        categoriaTorneoId: "categoria-1",
        squadraCasaId: "a1",
        squadraOspiteId: "a3",
        edizioneTorneoId: "edizione-1",
        numero: 2,
      },
      {
        categoriaTorneoId: "categoria-1",
        squadraCasaId: "a2",
        squadraOspiteId: "a3",
        edizioneTorneoId: "edizione-1",
        numero: 3,
      },
      {
        categoriaTorneoId: "categoria-1",
        squadraCasaId: "b1",
        squadraOspiteId: "b2",
        edizioneTorneoId: "edizione-1",
        numero: 4,
      },
    ], "tx");
    expect(revalidatePathMock).toHaveBeenCalledWith(
      "/app/torneo/edizione-1/categoria-1/risultati"
    );
  });

  // AC #2: una seconda Categoria della stessa Edizione riceve N+1, N+2, ...
  // - mai una numerazione che riparte da 1 - qui simulato dal
  // prossimoNumeroPartitaTorneo mockato a un valore > 1 (come se un'altra
  // Categoria avesse gia' generato partite numerate 1..N in precedenza).
  it("continues the Edizione-wide sequence instead of restarting from 1 when other partite already exist (AC #2)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue([
      { id: "a1", girone: "GIRONE_A" },
      { id: "a2", girone: "GIRONE_A" },
      { id: "b1", girone: "GIRONE_B" },
      { id: "b2", girone: "GIRONE_B" },
    ]);
    prossimoNumeroPartitaTorneoMock.mockResolvedValue(7);
    creaPartiteTorneoMock.mockResolvedValue({ count: 2 });

    const result = await generaCalendarioGironiAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({ success: true });
    expect(creaPartiteTorneoMock).toHaveBeenCalledWith([
      {
        categoriaTorneoId: "categoria-1",
        squadraCasaId: "a1",
        squadraOspiteId: "a2",
        edizioneTorneoId: "edizione-1",
        numero: 7,
      },
      {
        categoriaTorneoId: "categoria-1",
        squadraCasaId: "b1",
        squadraOspiteId: "b2",
        edizioneTorneoId: "edizione-1",
        numero: 8,
      },
    ], "tx");
  });

  // spec-20-11 Boundaries "Never" + AC #7: una collisione sul vincolo
  // (edizioneTorneoId, numero) non e' mai idempotenza - questa Categoria non
  // ha ancora nessuna partita, e' un'altra generazione concorrente ad aver
  // preso lo stesso numero. Deve restituire un messaggio distinto da
  // "calendario già generato" (che sarebbe falso).
  it("returns an explicit conflict message (not the idempotency message) when creaPartiteTorneo fails on the numero constraint (review fix)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue([
      { id: "a1", girone: "GIRONE_A" },
      { id: "a2", girone: "GIRONE_A" },
      { id: "b1", girone: "GIRONE_B" },
      { id: "b2", girone: "GIRONE_B" },
    ]);
    creaPartiteTorneoMock.mockRejectedValue(
      Object.assign(new Error("Unique constraint failed"), {
        code: "P2002",
        meta: { target: ["edizioneTorneoId", "numero"] },
      })
    );

    const result = await generaCalendarioGironiAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: {
        code: "INTERNAL",
        message:
          "Numero gara in conflitto con un'altra generazione avvenuta nello stesso istante. Riprova.",
      },
    });
  });

  it("returns a friendly error, no crash, when the create fails", async () => {
    elencaSquadreTorneoMock.mockResolvedValue([
      { id: "a1", girone: "GIRONE_A" },
      { id: "a2", girone: "GIRONE_A" },
      { id: "b1", girone: "GIRONE_B" },
      { id: "b2", girone: "GIRONE_B" },
    ]);
    creaPartiteTorneoMock.mockRejectedValue(new Error("db down"));

    const result = await generaCalendarioGironiAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: { code: "INTERNAL", message: "Impossibile generare il calendario. Riprova." },
    });
  });

  it("translates a unique-constraint violation (P2002, concurrent double-submit) into the same explicit idempotency message (review fix, Story 20.3)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue([
      { id: "a1", girone: "GIRONE_A" },
      { id: "a2", girone: "GIRONE_A" },
      { id: "b1", girone: "GIRONE_B" },
      { id: "b2", girone: "GIRONE_B" },
    ]);
    creaPartiteTorneoMock.mockRejectedValue(
      Object.assign(new Error("Unique constraint failed"), { code: "P2002" })
    );

    const result = await generaCalendarioGironiAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Il calendario è già stato generato per questa Categoria.",
      },
    });
  });
});

describe("cancellaPartiteTorneoAction", () => {
  beforeEach(() => {
    percorsiPdfCategoriaMock.mockReset();
    percorsiPdfCategoriaMock.mockResolvedValue([]);
    rimuoviPdfRefertiMock.mockReset();
  });

  describe("PDF dei referti (story 5.7)", () => {
    beforeEach(() => {
      requireRuoloMock.mockResolvedValue(null);
      trovaCategoriaTorneoPerIdMock.mockResolvedValue({
        id: "categoria-1",
        edizioneTorneoId: "edizione-1",
      });
      cancellaPartiteTorneoMock.mockResolvedValue({ count: 2 });
    });
    const chiama = () =>
      cancellaPartiteTorneoAction(undefined, buildFormData({ categoriaTorneoId: "categoria-1" }));

    it("legge i percorsi prima della deleteMany e li rimuove dopo", async () => {
      percorsiPdfCategoriaMock.mockResolvedValue(["e/a.pdf", "e/b.pdf"]);
      expect(await chiama()).toEqual({ success: true });
      expect(rimuoviPdfRefertiMock).toHaveBeenCalledWith({}, ["e/a.pdf", "e/b.pdf"], {
        verificaNumero: true,
      });
      const ordine = [
        percorsiPdfCategoriaMock.mock.invocationCallOrder[0]!,
        cancellaPartiteTorneoMock.mock.invocationCallOrder[0]!,
        rimuoviPdfRefertiMock.mock.invocationCallOrder[0]!,
      ];
      expect([...ordine].sort((a, b) => a - b)).toEqual(ordine);
    });

    it("senza PDF non tocca lo Storage", async () => {
      expect(await chiama()).toEqual({ success: true });
      expect(rimuoviPdfRefertiMock).not.toHaveBeenCalled();
    });

    it("Storage fallito: le partite sono cancellate e il messaggio lo dice", async () => {
      const spy = vi.spyOn(console, "error").mockImplementation(() => {});
      percorsiPdfCategoriaMock.mockResolvedValue(["e/a.pdf"]);
      rimuoviPdfRefertiMock.mockRejectedValue(new Error("giu'"));
      expect(await chiama()).toEqual({
        error: {
          code: "INTERNAL",
          message:
            "Partite cancellate, ma alcuni PDF dei referti no: li toglie «Cancella le rose» nella pagina dell'Edizione.",
        },
      });
      expect(revalidatePathMock).toHaveBeenCalledWith("/app/torneo/edizione-1/categoria-1/risultati");
      spy.mockRestore();
    });

    it("lettura dei percorsi fallita: nessuna partita cancellata", async () => {
      const spy = vi.spyOn(console, "error").mockImplementation(() => {});
      percorsiPdfCategoriaMock.mockRejectedValue(new Error("db down"));
      expect(await chiama()).toMatchObject({ error: { code: "INTERNAL" } });
      expect(cancellaPartiteTorneoMock).not.toHaveBeenCalled();
      spy.mockRestore();
    });

    it("deleteMany fallita: nessun PDF toccato", async () => {
      const spy = vi.spyOn(console, "error").mockImplementation(() => {});
      percorsiPdfCategoriaMock.mockResolvedValue(["e/a.pdf"]);
      cancellaPartiteTorneoMock.mockRejectedValue(new Error("db down"));
      expect(await chiama()).toMatchObject({ error: { code: "INTERNAL" } });
      expect(rimuoviPdfRefertiMock).not.toHaveBeenCalled();
      spy.mockRestore();
    });
  });

  it("returns FORBIDDEN and does nothing if the caller is not Admin/Dirigente", async () => {
    requireRuoloMock.mockResolvedValue({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });

    const result = await cancellaPartiteTorneoAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });
    expect(requireRuoloMock).toHaveBeenCalledWith(["ADMIN", "DIRIGENTE"]);
    expect(cancellaPartiteTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when categoriaTorneoId is missing", async () => {
    const result = await cancellaPartiteTorneoAction(undefined, buildFormData({}));

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Categoria non specificata." },
    });
    expect(cancellaPartiteTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when the Categoria does not exist", async () => {
    trovaCategoriaTorneoPerIdMock.mockResolvedValue(null);

    const result = await cancellaPartiteTorneoAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Categoria non trovata." },
    });
    expect(cancellaPartiteTorneoMock).not.toHaveBeenCalled();
  });

  it("deletes all Partite of the Categoria and revalidates both risultati and tabellone (AC #1)", async () => {
    trovaCategoriaTorneoPerIdMock.mockResolvedValue({
      id: "categoria-1",
      edizioneTorneoId: "edizione-1",
    });
    cancellaPartiteTorneoMock.mockResolvedValue({ count: 12 });

    const result = await cancellaPartiteTorneoAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({ success: true });
    expect(cancellaPartiteTorneoMock).toHaveBeenCalledWith("categoria-1");
    // Review fix (Blind Hunter): anche la pagina della Categoria (elenco
    // Squadre) va rivalidata, da li' l'Admin procede a cancellare le
    // Squadre dopo le partite.
    expect(revalidatePathMock).toHaveBeenCalledWith("/app/torneo/edizione-1/categoria-1");
    expect(revalidatePathMock).toHaveBeenCalledWith(
      "/app/torneo/edizione-1/categoria-1/risultati"
    );
    expect(revalidatePathMock).toHaveBeenCalledWith(
      "/app/torneo/edizione-1/categoria-1/tabellone"
    );
  });

  it("is a valid no-op (success) when there are no Partite to delete", async () => {
    trovaCategoriaTorneoPerIdMock.mockResolvedValue({
      id: "categoria-1",
      edizioneTorneoId: "edizione-1",
    });
    cancellaPartiteTorneoMock.mockResolvedValue({ count: 0 });

    const result = await cancellaPartiteTorneoAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({ success: true });
  });

  it("returns a friendly error, no crash, when the Categoria lookup fails", async () => {
    trovaCategoriaTorneoPerIdMock.mockRejectedValue(new Error("db down"));

    const result = await cancellaPartiteTorneoAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: { code: "INTERNAL", message: "Impossibile cancellare le partite. Riprova." },
    });
    // Review fix (Blind Hunter): la lettura della Categoria e' ora separata
    // dalla cancellazione - un suo fallimento non deve mai arrivare a
    // cancellare nulla.
    expect(cancellaPartiteTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a friendly error, no crash, when the delete fails", async () => {
    trovaCategoriaTorneoPerIdMock.mockResolvedValue({
      id: "categoria-1",
      edizioneTorneoId: "edizione-1",
    });
    cancellaPartiteTorneoMock.mockRejectedValue(new Error("db down"));

    const result = await cancellaPartiteTorneoAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: { code: "INTERNAL", message: "Impossibile cancellare le partite. Riprova." },
    });
    // Review fix (Verification Gap Reviewer): se la cancellazione stessa
    // fallisce, nessun revalidatePath deve essere chiamato - a differenza
    // dello scenario "cancellazione riuscita ma revalidatePath fallito",
    // qui i dati non sono mai stati toccati, quindi l'errore riportato e'
    // sempre corretto/coerente con lo stato reale.
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });
});

describe("generaTabelloneAction", () => {
  // 4 Squadre per girone, con un risultato completo tra tutte le coppie
  // (calendario "tutti contro tutti" gia' completato) - a1/b1 vincono
  // sempre 2-0, a2/b2 battono solo a3/a4 (b3/b4), a3/b3 batte solo a4/b4:
  // classifica deterministica 1°=a1/b1, 2°=a2/b2, 3°=a3/b3, 4°=a4/b4.
  const squadreComplete = [
    { id: "a1", girone: "GIRONE_A" },
    { id: "a2", girone: "GIRONE_A" },
    { id: "a3", girone: "GIRONE_A" },
    { id: "a4", girone: "GIRONE_A" },
    { id: "b1", girone: "GIRONE_B" },
    { id: "b2", girone: "GIRONE_B" },
    { id: "b3", girone: "GIRONE_B" },
    { id: "b4", girone: "GIRONE_B" },
  ];

  function partita2a0(casaId: string, ospiteId: string, girone: string) {
    return {
      id: `${casaId}-${ospiteId}`,
      categoriaTorneoId: "categoria-1",
      squadraCasaId: casaId,
      squadraCasa: { id: casaId, girone },
      squadraOspiteId: ospiteId,
      squadraOspite: { id: ospiteId, girone },
      fase: "GIRONE",
      tabellone: null,
      set1Casa: 25,
      set1Ospite: 10,
      set2Casa: 25,
      set2Ospite: 10,
      set3Casa: null,
      set3Ospite: null,
    };
  }

  const partiteGironeComplete = [
    partita2a0("a1", "a2", "GIRONE_A"),
    partita2a0("a1", "a3", "GIRONE_A"),
    partita2a0("a1", "a4", "GIRONE_A"),
    partita2a0("a2", "a3", "GIRONE_A"),
    partita2a0("a2", "a4", "GIRONE_A"),
    partita2a0("a3", "a4", "GIRONE_A"),
    partita2a0("b1", "b2", "GIRONE_B"),
    partita2a0("b1", "b3", "GIRONE_B"),
    partita2a0("b1", "b4", "GIRONE_B"),
    partita2a0("b2", "b3", "GIRONE_B"),
    partita2a0("b2", "b4", "GIRONE_B"),
    partita2a0("b3", "b4", "GIRONE_B"),
  ];

  it("returns FORBIDDEN and does nothing if the caller is not Admin/Dirigente", async () => {
    requireRuoloMock.mockResolvedValue({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });

    const result = await generaTabelloneAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });
    expect(creaPartiteTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when categoriaTorneoId is missing", async () => {
    const result = await generaTabelloneAction(undefined, buildFormData({}));

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Categoria non specificata." },
    });
    expect(creaPartiteTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error, not a generic INTERNAL, when the Categoria no longer exists", async () => {
    trovaCategoriaTorneoPerIdMock.mockResolvedValue(null);

    const result = await generaTabelloneAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Categoria non trovata." },
    });
    expect(creaPartiteTorneoMock).not.toHaveBeenCalled();
  });

  it("rejects regenerating an already-generated tabellone with an explicit message (idempotency)", async () => {
    contaPartiteTorneoTabelloneMock.mockResolvedValue(4);

    const result = await generaTabelloneAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Il tabellone è già stato generato per questa Categoria.",
      },
    });
    expect(elencaSquadreTorneoMock).not.toHaveBeenCalled();
    expect(creaPartiteTorneoMock).not.toHaveBeenCalled();
  });

  it("rejects generation when Girone A has fewer than 4 Squadre", async () => {
    elencaSquadreTorneoMock.mockResolvedValue([
      { id: "a1", girone: "GIRONE_A" },
      { id: "a2", girone: "GIRONE_A" },
      { id: "a3", girone: "GIRONE_A" },
      { id: "b1", girone: "GIRONE_B" },
      { id: "b2", girone: "GIRONE_B" },
      { id: "b3", girone: "GIRONE_B" },
      { id: "b4", girone: "GIRONE_B" },
    ]);

    const result = await generaTabelloneAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Servono esattamente 4 Squadre in ciascun girone, oppure esattamente 3 in ciascuno, per generare il tabellone.",
      },
    });
    expect(elencaPartiteTorneoMock).not.toHaveBeenCalled();
    expect(creaPartiteTorneoMock).not.toHaveBeenCalled();
  });

  it("rejects generation when Girone B has fewer than 4 Squadre (review fix, asymmetric coverage)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue([
      { id: "a1", girone: "GIRONE_A" },
      { id: "a2", girone: "GIRONE_A" },
      { id: "a3", girone: "GIRONE_A" },
      { id: "a4", girone: "GIRONE_A" },
      { id: "b1", girone: "GIRONE_B" },
      { id: "b2", girone: "GIRONE_B" },
      { id: "b3", girone: "GIRONE_B" },
    ]);

    const result = await generaTabelloneAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Servono esattamente 4 Squadre in ciascun girone, oppure esattamente 3 in ciascuno, per generare il tabellone.",
      },
    });
    expect(elencaPartiteTorneoMock).not.toHaveBeenCalled();
    expect(creaPartiteTorneoMock).not.toHaveBeenCalled();
  });

  it("rejects generation when both gironi have fewer than 4 Squadre (review fix, asymmetric coverage)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue([
      { id: "a1", girone: "GIRONE_A" },
      { id: "a2", girone: "GIRONE_A" },
      { id: "b1", girone: "GIRONE_B" },
      { id: "b2", girone: "GIRONE_B" },
    ]);

    const result = await generaTabelloneAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Servono esattamente 4 Squadre in ciascun girone, oppure esattamente 3 in ciascuno, per generare il tabellone.",
      },
    });
    expect(creaPartiteTorneoMock).not.toHaveBeenCalled();
  });

  it("rejects generation when the girone calendar was never generated at all (empty partite, edge case), with a message distinct from 'incomplete' (review fix)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadreComplete);
    elencaPartiteTorneoMock.mockResolvedValue([]);

    const result = await generaTabelloneAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message:
          "Devi prima generare il calendario di girone (e inserirne i risultati) per entrambi i gironi.",
      },
    });
    expect(creaPartiteTorneoMock).not.toHaveBeenCalled();
  });

  it("rejects generation when a girone has an incontro without a result yet", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadreComplete);
    const partiteIncomplete = partiteGironeComplete.map((p, i) =>
      i === 0 ? { ...p, set1Casa: null, set1Ospite: null, set2Casa: null, set2Ospite: null } : p
    );
    elencaPartiteTorneoMock.mockResolvedValue(partiteIncomplete);

    const result = await generaTabelloneAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message:
          "Il tabellone può essere generato solo quando la classifica di entrambi i gironi è completa.",
      },
    });
    expect(creaPartiteTorneoMock).not.toHaveBeenCalled();
  });

  it("generates the 4 semifinali with the literal pairing of the AC (1°A-2°B/1°B-2°A, 3°A-4°B/3°B-4°A)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadreComplete);
    elencaPartiteTorneoMock.mockResolvedValue(partiteGironeComplete);
    creaPartiteTorneoMock.mockResolvedValue({ count: 4 });

    const result = await generaTabelloneAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({ success: true });
    // Story 20.11: AC #3 - le 4 semifinali ricevono i 4 numeri successivi al
    // massimo attuale dell'Edizione (mockato a 1 di default), continuando la
    // stessa sequenza del girone.
    expect(prossimoNumeroPartitaTorneoMock).toHaveBeenCalledWith("edizione-1");
    expect(creaPartiteTorneoMock).toHaveBeenCalledWith([
      {
        categoriaTorneoId: "categoria-1",
        squadraCasaId: "a1",
        squadraOspiteId: "b2",
        fase: "SEMIFINALE",
        tabellone: "POSIZIONI_1_4",
        edizioneTorneoId: "edizione-1",
        numero: 1,
      },
      {
        categoriaTorneoId: "categoria-1",
        squadraCasaId: "b1",
        squadraOspiteId: "a2",
        fase: "SEMIFINALE",
        tabellone: "POSIZIONI_1_4",
        edizioneTorneoId: "edizione-1",
        numero: 2,
      },
      {
        categoriaTorneoId: "categoria-1",
        squadraCasaId: "a3",
        squadraOspiteId: "b4",
        fase: "SEMIFINALE",
        tabellone: "POSIZIONI_5_8",
        edizioneTorneoId: "edizione-1",
        numero: 3,
      },
      {
        categoriaTorneoId: "categoria-1",
        squadraCasaId: "b3",
        squadraOspiteId: "a4",
        fase: "SEMIFINALE",
        tabellone: "POSIZIONI_5_8",
        edizioneTorneoId: "edizione-1",
        numero: 4,
      },
    ]);
    expect(revalidatePathMock).toHaveBeenCalledWith(
      "/app/torneo/edizione-1/categoria-1/tabellone"
    );
    // Review fix (Verification Gap Reviewer): elencaSlotTorneoLiberiMock
    // risolve [] di default (beforeEach) - questo test dimostrava solo
    // l'assenza di crash, mai che l'auto-assegnazione best-effort non tenti
    // realmente alcuna scrittura quando non ci sono Slot liberi.
    expect(assegnaSlotPartitaTorneoMock).not.toHaveBeenCalled();
  });

  // AC #3: le semifinali continuano la sequenza gia' esistente dell'Edizione
  // (es. dopo che un girone ha gia' generato le partite 1..N), mai una
  // numerazione propria che riparte.
  it("continues the Edizione-wide sequence for the semifinali instead of starting its own (AC #3)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadreComplete);
    elencaPartiteTorneoMock.mockResolvedValue(partiteGironeComplete);
    prossimoNumeroPartitaTorneoMock.mockResolvedValue(13);
    creaPartiteTorneoMock.mockResolvedValue({ count: 4 });

    await generaTabelloneAction(undefined, buildFormData({ categoriaTorneoId: "categoria-1" }));

    const righeCreate = creaPartiteTorneoMock.mock.calls[0][0] as { numero: number }[];
    expect(righeCreate.map((r) => r.numero)).toEqual([13, 14, 15, 16]);
  });

  it("returns a friendly error, no crash, when the create fails", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadreComplete);
    elencaPartiteTorneoMock.mockResolvedValue(partiteGironeComplete);
    creaPartiteTorneoMock.mockRejectedValue(new Error("db down"));

    const result = await generaTabelloneAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: { code: "INTERNAL", message: "Impossibile generare il tabellone. Riprova." },
    });
  });

  it("translates a unique-constraint violation (P2002, concurrent double-submit) into the same explicit idempotency message", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadreComplete);
    elencaPartiteTorneoMock.mockResolvedValue(partiteGironeComplete);
    creaPartiteTorneoMock.mockRejectedValue(
      Object.assign(new Error("Unique constraint failed"), { code: "P2002" })
    );

    const result = await generaTabelloneAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Il tabellone è già stato generato per questa Categoria.",
      },
    });
  });

  // spec-20-11 Boundaries "Never" + AC #7: una collisione sul vincolo
  // (edizioneTorneoId, numero) non e' mai idempotenza - questa Categoria non
  // ha ancora nessun tabellone, e' un'altra generazione concorrente ad aver
  // preso lo stesso numero. Messaggio distinto da "tabellone già generato"
  // (che sarebbe falso).
  it("returns an explicit conflict message (not the idempotency message) when creaPartiteTorneo fails on the numero constraint (review fix)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadreComplete);
    elencaPartiteTorneoMock.mockResolvedValue(partiteGironeComplete);
    creaPartiteTorneoMock.mockRejectedValue(
      Object.assign(new Error("Unique constraint failed"), {
        code: "P2002",
        meta: { target: ["edizioneTorneoId", "numero"] },
      })
    );

    const result = await generaTabelloneAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: {
        code: "INTERNAL",
        message:
          "Numero gara in conflitto con un'altra generazione avvenuta nello stesso istante. Riprova.",
      },
    });
  });
});

// spec-20-26 (Epic 20, Torneo Memorial): formato 6 (3+3 Squadre per
// girone) - generaTabelloneAction genera ora 2 semifinali 1°-4° (identiche
// al formato 8) + UNA SOLA finale diretta 5°-6° (fase "FINALE_VINCENTI",
// tabellone "POSIZIONI_5_8"), MAI una SEMIFINALE ne' una FINALE_PERDENTI
// per quel tabellone in questo formato.
describe("generaTabelloneAction (formato 6, 3+3 Squadre - spec-20-26)", () => {
  // 3 Squadre per girone, stesso schema deterministico dei test del
  // formato 8 sopra - a1/b1 vincono sempre 2-0: classifica 1°=a1/b1,
  // 2°=a2/b2, 3°=a3/b3.
  const squadreComplete6 = [
    { id: "a1", girone: "GIRONE_A" },
    { id: "a2", girone: "GIRONE_A" },
    { id: "a3", girone: "GIRONE_A" },
    { id: "b1", girone: "GIRONE_B" },
    { id: "b2", girone: "GIRONE_B" },
    { id: "b3", girone: "GIRONE_B" },
  ];

  function partita2a0(casaId: string, ospiteId: string, girone: string) {
    return {
      id: `${casaId}-${ospiteId}`,
      categoriaTorneoId: "categoria-1",
      squadraCasaId: casaId,
      squadraCasa: { id: casaId, girone },
      squadraOspiteId: ospiteId,
      squadraOspite: { id: ospiteId, girone },
      fase: "GIRONE",
      tabellone: null,
      set1Casa: 25,
      set1Ospite: 10,
      set2Casa: 25,
      set2Ospite: 10,
      set3Casa: null,
      set3Ospite: null,
    };
  }

  const partiteGironeComplete6 = [
    partita2a0("a1", "a2", "GIRONE_A"),
    partita2a0("a1", "a3", "GIRONE_A"),
    partita2a0("a2", "a3", "GIRONE_A"),
    partita2a0("b1", "b2", "GIRONE_B"),
    partita2a0("b1", "b3", "GIRONE_B"),
    partita2a0("b2", "b3", "GIRONE_B"),
  ];

  it("generates exactly 3 matches (2 semifinali 1°-4° + 1 direct finalina 5°-6°), never a semifinale nor a FINALE_PERDENTI for the 5°-8° tabellone (AC)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadreComplete6);
    elencaPartiteTorneoMock.mockResolvedValue(partiteGironeComplete6);
    creaPartiteTorneoMock.mockResolvedValue({ count: 3 });

    const result = await generaTabelloneAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({ success: true });
    expect(creaPartiteTorneoMock).toHaveBeenCalledWith([
      {
        categoriaTorneoId: "categoria-1",
        squadraCasaId: "a1",
        squadraOspiteId: "b2",
        fase: "SEMIFINALE",
        tabellone: "POSIZIONI_1_4",
        edizioneTorneoId: "edizione-1",
        numero: 1,
      },
      {
        categoriaTorneoId: "categoria-1",
        squadraCasaId: "b1",
        squadraOspiteId: "a2",
        fase: "SEMIFINALE",
        tabellone: "POSIZIONI_1_4",
        edizioneTorneoId: "edizione-1",
        numero: 2,
      },
      {
        categoriaTorneoId: "categoria-1",
        squadraCasaId: "a3",
        squadraOspiteId: "b3",
        fase: "FINALE_VINCENTI",
        tabellone: "POSIZIONI_5_8",
        edizioneTorneoId: "edizione-1",
        numero: 3,
      },
    ]);
    const righeCreate = creaPartiteTorneoMock.mock.calls[0][0] as { fase: string; tabellone: string }[];
    expect(righeCreate).toHaveLength(3);
    expect(
      righeCreate.some((r) => r.tabellone === "POSIZIONI_5_8" && r.fase === "SEMIFINALE")
    ).toBe(false);
    expect(
      righeCreate.some((r) => r.tabellone === "POSIZIONI_5_8" && r.fase === "FINALE_PERDENTI")
    ).toBe(false);
    expect(revalidatePathMock).toHaveBeenCalledWith(
      "/app/torneo/edizione-1/categoria-1/tabellone"
    );
  });

  it("assigns a free Slot to the direct finalina 5°-6° the same way as the semifinali (mirror of the existing finali wiring, spec-20-9/20-26)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadreComplete6);
    creaPartiteTorneoMock.mockResolvedValue({ count: 3 });
    assegnaSlotPartitaTorneoMock.mockResolvedValue({ count: 1 });

    const semi1_1_4 = {
      id: "semi-1",
      fase: "SEMIFINALE",
      tabellone: "POSIZIONI_1_4",
      slotTorneoId: null,
    };
    const semi2_1_4 = {
      id: "semi-2",
      fase: "SEMIFINALE",
      tabellone: "POSIZIONI_1_4",
      slotTorneoId: null,
    };
    const finaleDiretta5_8 = {
      id: "finale-diretta",
      fase: "FINALE_VINCENTI",
      tabellone: "POSIZIONI_5_8",
      slotTorneoId: null,
    };

    elencaPartiteTorneoMock
      .mockResolvedValueOnce(partiteGironeComplete6) // classifica di girone
      .mockResolvedValueOnce([semi1_1_4, semi2_1_4]) // assegnaSlotAutomaticamente SEMIFINALE/POSIZIONI_1_4
      .mockResolvedValueOnce([finaleDiretta5_8]); // assegnaSlotAutomaticamente FINALE_VINCENTI/POSIZIONI_5_8

    elencaSlotTorneoLiberiMock.mockImplementation(
      (_edizioneTorneoId: string, fase: string, tabellone: string | null) => {
        if (tabellone === "POSIZIONI_1_4") {
          return Promise.resolve([{ id: "slot-a" }, { id: "slot-b" }]);
        }
        if (fase === "FINALE_VINCENTI" && tabellone === "POSIZIONI_5_8") {
          return Promise.resolve([{ id: "slot-c" }]);
        }
        return Promise.resolve([]);
      }
    );

    const result = await generaTabelloneAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({ success: true });
    expect(assegnaSlotPartitaTorneoMock).toHaveBeenCalledWith("semi-1", "categoria-1", "slot-a");
    expect(assegnaSlotPartitaTorneoMock).toHaveBeenCalledWith("semi-2", "categoria-1", "slot-b");
    expect(assegnaSlotPartitaTorneoMock).toHaveBeenCalledWith(
      "finale-diretta",
      "categoria-1",
      "slot-c"
    );
  });

  it("rejects generation for Categorie with counts other than 4+4/3+3 (e.g. 5+5)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue([
      { id: "a1", girone: "GIRONE_A" },
      { id: "a2", girone: "GIRONE_A" },
      { id: "a3", girone: "GIRONE_A" },
      { id: "a4", girone: "GIRONE_A" },
      { id: "a5", girone: "GIRONE_A" },
      { id: "b1", girone: "GIRONE_B" },
      { id: "b2", girone: "GIRONE_B" },
      { id: "b3", girone: "GIRONE_B" },
      { id: "b4", girone: "GIRONE_B" },
      { id: "b5", girone: "GIRONE_B" },
    ]);

    const result = await generaTabelloneAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message:
          "Servono esattamente 4 Squadre in ciascun girone, oppure esattamente 3 in ciascuno, per generare il tabellone.",
      },
    });
    expect(creaPartiteTorneoMock).not.toHaveBeenCalled();
  });
});

describe("salvaRisultatoPartitaTorneoAction", () => {
  const campiRisultato2a0 = {
    id: "partita-1",
    categoriaTorneoId: "categoria-1",
    set1Casa: "25",
    set1Ospite: "20",
    set2Casa: "25",
    set2Ospite: "18",
  };

  const campiRisultato2a1 = {
    id: "partita-1",
    categoriaTorneoId: "categoria-1",
    set1Casa: "25",
    set1Ospite: "20",
    set2Casa: "20",
    set2Ospite: "25",
    set3Casa: "15",
    set3Ospite: "10",
  };

  it("returns FORBIDDEN and does nothing if the caller is not Admin/Dirigente", async () => {
    requireRuoloMock.mockResolvedValue({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });

    const result = await salvaRisultatoPartitaTorneoAction(
      undefined,
      buildFormData(campiRisultato2a0)
    );

    expect(result).toEqual({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });
    expect(aggiornaRisultatoPartitaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when id is missing", async () => {
    const result = await salvaRisultatoPartitaTorneoAction(
      undefined,
      buildFormData({ ...campiRisultato2a0, id: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Incontro non specificato." },
    });
    expect(aggiornaRisultatoPartitaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when categoriaTorneoId is missing", async () => {
    const result = await salvaRisultatoPartitaTorneoAction(
      undefined,
      buildFormData({ ...campiRisultato2a0, categoriaTorneoId: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Incontro non specificato." },
    });
    expect(aggiornaRisultatoPartitaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when a required set score is missing", async () => {
    const result = await salvaRisultatoPartitaTorneoAction(
      undefined,
      buildFormData({ ...campiRisultato2a0, set1Casa: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Il punteggio del set 1 (Casa) è obbligatorio." },
    });
    expect(aggiornaRisultatoPartitaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when a set score is not a non-negative integer", async () => {
    const result = await salvaRisultatoPartitaTorneoAction(
      undefined,
      buildFormData({ ...campiRisultato2a0, set2Ospite: "-3" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Il punteggio del set 2 (Ospite) deve essere un numero intero non negativo.",
      },
    });
    expect(aggiornaRisultatoPartitaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when only one of the two set3 fields is filled", async () => {
    const result = await salvaRisultatoPartitaTorneoAction(
      undefined,
      buildFormData({ ...campiRisultato2a0, set3Casa: "15" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Il punteggio del terzo set è incompleto." },
    });
    expect(aggiornaRisultatoPartitaTorneoMock).not.toHaveBeenCalled();
  });

  it("rejects a structurally incoherent score (a tied set) with an explicit message (AC)", async () => {
    const result = await salvaRisultatoPartitaTorneoAction(
      undefined,
      buildFormData({ ...campiRisultato2a0, set2Casa: "20", set2Ospite: "20" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Il punteggio inserito non è coerente con il regolamento (al meglio dei 3 set).",
      },
    });
    expect(aggiornaRisultatoPartitaTorneoMock).not.toHaveBeenCalled();
  });

  it("rejects a third set present when the first two already decided the match 2-0 (AC)", async () => {
    const result = await salvaRisultatoPartitaTorneoAction(
      undefined,
      buildFormData({ ...campiRisultato2a0, set3Casa: "15", set3Ospite: "10" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Il punteggio inserito non è coerente con il regolamento (al meglio dei 3 set).",
      },
    });
    expect(aggiornaRisultatoPartitaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error, not a generic INTERNAL, when the Categoria no longer exists", async () => {
    trovaCategoriaTorneoPerIdMock.mockResolvedValue(null);

    const result = await salvaRisultatoPartitaTorneoAction(
      undefined,
      buildFormData(campiRisultato2a0)
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Categoria non trovata." },
    });
    expect(aggiornaRisultatoPartitaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error, not a silent no-op, when id/categoriaTorneoId don't match any row", async () => {
    aggiornaRisultatoPartitaTorneoMock.mockResolvedValue({ count: 0 });

    const result = await salvaRisultatoPartitaTorneoAction(
      undefined,
      buildFormData(campiRisultato2a0)
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Incontro non trovato in questa Categoria." },
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  // Review fix (Edge Case Hunter, Story 20.4): un risultato di girone/
  // semifinale non e' piu' modificabile una volta che il tabellone/le
  // finali derivate sono gia' stati generati - altrimenti la correzione
  // resterebbe silenziosamente non riflessa negli accoppiamenti/vincitori
  // gia' derivati dal risultato originale, ora scaduto.
  describe("locking a result once downstream state has been derived (review fix, Story 20.4)", () => {
    it("rejects editing a GIRONE result once the tabellone has been generated for the Categoria", async () => {
      trovaPartitaTorneoPerIdMock.mockResolvedValue({
        id: "partita-1",
        categoriaTorneoId: "categoria-1",
        fase: "GIRONE",
        tabellone: null,
      });
      contaPartiteTorneoTabelloneMock.mockResolvedValue(4);

      const result = await salvaRisultatoPartitaTorneoAction(
        undefined,
        buildFormData(campiRisultato2a0)
      );

      expect(result).toEqual({
        error: {
          code: "VALIDATION",
          message:
            "Non puoi modificare un risultato di girone: il tabellone è già stato generato per questa Categoria.",
        },
      });
      expect(aggiornaRisultatoPartitaTorneoMock).not.toHaveBeenCalled();
    });

    it("allows editing a GIRONE result when no tabellone has been generated yet", async () => {
      trovaPartitaTorneoPerIdMock.mockResolvedValue({
        id: "partita-1",
        categoriaTorneoId: "categoria-1",
        fase: "GIRONE",
        tabellone: null,
      });
      contaPartiteTorneoTabelloneMock.mockResolvedValue(0);
      aggiornaRisultatoPartitaTorneoMock.mockResolvedValue({ count: 1 });

      const result = await salvaRisultatoPartitaTorneoAction(
        undefined,
        buildFormData(campiRisultato2a0)
      );

      expect(result).toEqual({ success: true });
      expect(aggiornaRisultatoPartitaTorneoMock).toHaveBeenCalled();
    });

    it("rejects editing a SEMIFINALE result once the finali of its tabellone already exist", async () => {
      trovaPartitaTorneoPerIdMock.mockResolvedValue({
        id: "partita-1",
        categoriaTorneoId: "categoria-1",
        fase: "SEMIFINALE",
        tabellone: "POSIZIONI_1_4",
      });
      elencaPartiteTorneoMock.mockResolvedValue([
        { id: "f1", tabellone: "POSIZIONI_1_4", fase: "FINALE_VINCENTI" },
        { id: "f2", tabellone: "POSIZIONI_1_4", fase: "FINALE_PERDENTI" },
      ]);

      const result = await salvaRisultatoPartitaTorneoAction(
        undefined,
        buildFormData(campiRisultato2a0)
      );

      expect(result).toEqual({
        error: {
          code: "VALIDATION",
          message: "Non puoi modificare questo risultato: le finali sono già state generate.",
        },
      });
      expect(aggiornaRisultatoPartitaTorneoMock).not.toHaveBeenCalled();
    });

    it("allows editing a SEMIFINALE result when the finali of its tabellone don't exist yet", async () => {
      trovaPartitaTorneoPerIdMock.mockResolvedValue({
        id: "partita-1",
        categoriaTorneoId: "categoria-1",
        fase: "SEMIFINALE",
        tabellone: "POSIZIONI_1_4",
      });
      elencaPartiteTorneoMock.mockResolvedValue([
        { id: "partita-1", tabellone: "POSIZIONI_1_4", fase: "SEMIFINALE" },
        { id: "s2", tabellone: "POSIZIONI_1_4", fase: "SEMIFINALE" },
      ]);
      aggiornaRisultatoPartitaTorneoMock.mockResolvedValue({ count: 1 });

      const result = await salvaRisultatoPartitaTorneoAction(
        undefined,
        buildFormData(campiRisultato2a0)
      );

      expect(result).toEqual({ success: true });
      expect(aggiornaRisultatoPartitaTorneoMock).toHaveBeenCalled();
    });

    it("never locks a FINALE_VINCENTI/FINALE_PERDENTI result (no further stage derives from it)", async () => {
      trovaPartitaTorneoPerIdMock.mockResolvedValue({
        id: "partita-1",
        categoriaTorneoId: "categoria-1",
        fase: "FINALE_VINCENTI",
        tabellone: "POSIZIONI_1_4",
      });
      aggiornaRisultatoPartitaTorneoMock.mockResolvedValue({ count: 1 });

      const result = await salvaRisultatoPartitaTorneoAction(
        undefined,
        buildFormData(campiRisultato2a0)
      );

      expect(result).toEqual({ success: true });
      expect(elencaPartiteTorneoMock).not.toHaveBeenCalled();
      expect(contaPartiteTorneoTabelloneMock).not.toHaveBeenCalled();
    });
  });

  it("saves a valid 2-0 result, with set3 stored as null (AC)", async () => {
    aggiornaRisultatoPartitaTorneoMock.mockResolvedValue({ count: 1 });

    const result = await salvaRisultatoPartitaTorneoAction(
      undefined,
      buildFormData(campiRisultato2a0)
    );

    expect(result).toEqual({ success: true });
    expect(aggiornaRisultatoPartitaTorneoMock).toHaveBeenCalledWith("partita-1", "categoria-1", {
      set1Casa: 25,
      set1Ospite: 20,
      set2Casa: 25,
      set2Ospite: 18,
      set3Casa: null,
      set3Ospite: null,
    });
    expect(revalidatePathMock).toHaveBeenCalledWith(
      "/app/torneo/edizione-1/categoria-1/risultati"
    );
  });

  it("saves a valid 2-1 result, with set3 stored (AC)", async () => {
    aggiornaRisultatoPartitaTorneoMock.mockResolvedValue({ count: 1 });

    const result = await salvaRisultatoPartitaTorneoAction(
      undefined,
      buildFormData(campiRisultato2a1)
    );

    expect(result).toEqual({ success: true });
    expect(aggiornaRisultatoPartitaTorneoMock).toHaveBeenCalledWith("partita-1", "categoria-1", {
      set1Casa: 25,
      set1Ospite: 20,
      set2Casa: 20,
      set2Ospite: 25,
      set3Casa: 15,
      set3Ospite: 10,
    });
  });

  // Story 20.35 (Epic 20, Torneo Memorial): revert della Story 20.34 - il
  // form del risultato non contiene piu' alcun campo Refertista, un valore
  // inviato comunque (form manomesso, client stantio) e' semplicemente
  // ignorato, mai passato al chiamante.
  it("ignores a refertista field sent alongside the score (revert of Story 20.34)", async () => {
    aggiornaRisultatoPartitaTorneoMock.mockResolvedValue({ count: 1 });

    const result = await salvaRisultatoPartitaTorneoAction(
      undefined,
      buildFormData({ ...campiRisultato2a0, refertista: "Mario Rossi" })
    );

    expect(result).toEqual({ success: true });
    expect(aggiornaRisultatoPartitaTorneoMock).toHaveBeenCalledWith("partita-1", "categoria-1", {
      set1Casa: 25,
      set1Ospite: 20,
      set2Casa: 25,
      set2Ospite: 18,
      set3Casa: null,
      set3Ospite: null,
    });
  });

  it("returns a friendly error, no crash, when the update fails", async () => {
    aggiornaRisultatoPartitaTorneoMock.mockRejectedValue(new Error("db down"));

    const result = await salvaRisultatoPartitaTorneoAction(
      undefined,
      buildFormData(campiRisultato2a0)
    );

    expect(result).toEqual({
      error: { code: "INTERNAL", message: "Impossibile salvare il risultato. Riprova." },
    });
  });

  it("revalidates both risultati and tabellone paths (this action is shared by both pages)", async () => {
    aggiornaRisultatoPartitaTorneoMock.mockResolvedValue({ count: 1 });

    await salvaRisultatoPartitaTorneoAction(undefined, buildFormData(campiRisultato2a0));

    expect(revalidatePathMock).toHaveBeenCalledWith(
      "/app/torneo/edizione-1/categoria-1/risultati"
    );
    expect(revalidatePathMock).toHaveBeenCalledWith(
      "/app/torneo/edizione-1/categoria-1/tabellone"
    );
  });

  // Story 20.4: la generazione automatica delle finali e' un side-effect di
  // questa azione - fase/tabellone SEMPRE riletti server-side (mai dal
  // client, che non li invia affatto in questo form).
  describe("automatic finali generation (spec-20-4)", () => {
    it("does not even look up the sibling semifinale for a GIRONE partita (the common case)", async () => {
      aggiornaRisultatoPartitaTorneoMock.mockResolvedValue({ count: 1 });
      // beforeEach gia' configura trovaPartitaTorneoPerIdMock con fase
      // GIRONE di default.

      await salvaRisultatoPartitaTorneoAction(undefined, buildFormData(campiRisultato2a0));

      expect(elencaPartiteTorneoMock).not.toHaveBeenCalled();
      expect(creaPartiteTorneoMock).not.toHaveBeenCalled();
    });

    it("generates the 2 finali of the tabellone once both semifinali sorelle have a result (AC)", async () => {
      aggiornaRisultatoPartitaTorneoMock.mockResolvedValue({ count: 1 });
      trovaPartitaTorneoPerIdMock.mockResolvedValue({
        id: "partita-1",
        categoriaTorneoId: "categoria-1",
        fase: "SEMIFINALE",
        tabellone: "POSIZIONI_1_4",
      });
      elencaPartiteTorneoMock.mockResolvedValue([
        {
          id: "partita-1",
          categoriaTorneoId: "categoria-1",
          squadraCasaId: "a1",
          squadraOspiteId: "b2",
          fase: "SEMIFINALE",
          tabellone: "POSIZIONI_1_4",
          set1Casa: 25,
          set1Ospite: 20,
          set2Casa: 25,
          set2Ospite: 18,
          set3Casa: null,
          set3Ospite: null,
        },
        {
          id: "partita-2",
          categoriaTorneoId: "categoria-1",
          squadraCasaId: "b1",
          squadraOspiteId: "a2",
          fase: "SEMIFINALE",
          tabellone: "POSIZIONI_1_4",
          set1Casa: 20,
          set1Ospite: 25,
          set2Casa: 15,
          set2Ospite: 25,
          set3Casa: null,
          set3Ospite: null,
        },
      ]);
      creaPartiteTorneoMock.mockResolvedValue({ count: 2 });

      const result = await salvaRisultatoPartitaTorneoAction(
        undefined,
        buildFormData(campiRisultato2a0)
      );

      expect(result).toEqual({ success: true });
      // partita-1: a1 vince 2-0 su b2 -> vincitore a1, perdente b2.
      // partita-2: a2 (ospite) vince 2-0 su b1 (casa) -> vincitore a2,
      // perdente b1.
      // Story 20.11 (AC #4): le 2 finali ricevono i 2 numeri successivi al
      // massimo attuale dell'Edizione (mockato a 1 di default).
      expect(prossimoNumeroPartitaTorneoMock).toHaveBeenCalledWith("edizione-1");
      expect(creaPartiteTorneoMock).toHaveBeenCalledWith([
        {
          categoriaTorneoId: "categoria-1",
          squadraCasaId: "a1",
          squadraOspiteId: "a2",
          fase: "FINALE_VINCENTI",
          tabellone: "POSIZIONI_1_4",
          edizioneTorneoId: "edizione-1",
          numero: 1,
        },
        {
          categoriaTorneoId: "categoria-1",
          squadraCasaId: "b2",
          squadraOspiteId: "b1",
          fase: "FINALE_PERDENTI",
          tabellone: "POSIZIONI_1_4",
          edizioneTorneoId: "edizione-1",
          numero: 2,
        },
      ]);
    });

    // Edge Case Hunter (review): il test sopra copre solo il valore di
    // default di prossimoNumeroPartitaTorneoMock (1, beforeEach) - qui si
    // verifica esplicitamente che le finali continuino la sequenza da un
    // valore > 1 (come se girone/semifinali di questa o altre Categorie
    // avessero gia' numerato partite in precedenza nella stessa Edizione),
    // mirror del test analogo gia' presente per generaCalendarioGironiAction
    // (AC #2, riga ~1620) e generaTabelloneAction (AC #3).
    it("continues the Edizione-wide sequence instead of restarting from 1 for the finali too (AC #4)", async () => {
      aggiornaRisultatoPartitaTorneoMock.mockResolvedValue({ count: 1 });
      trovaPartitaTorneoPerIdMock.mockResolvedValue({
        id: "partita-1",
        categoriaTorneoId: "categoria-1",
        fase: "SEMIFINALE",
        tabellone: "POSIZIONI_1_4",
      });
      elencaPartiteTorneoMock.mockResolvedValue([
        {
          id: "partita-1",
          categoriaTorneoId: "categoria-1",
          squadraCasaId: "a1",
          squadraOspiteId: "b2",
          fase: "SEMIFINALE",
          tabellone: "POSIZIONI_1_4",
          set1Casa: 25,
          set1Ospite: 20,
          set2Casa: 25,
          set2Ospite: 18,
          set3Casa: null,
          set3Ospite: null,
        },
        {
          id: "partita-2",
          categoriaTorneoId: "categoria-1",
          squadraCasaId: "b1",
          squadraOspiteId: "a2",
          fase: "SEMIFINALE",
          tabellone: "POSIZIONI_1_4",
          set1Casa: 20,
          set1Ospite: 25,
          set2Casa: 15,
          set2Ospite: 25,
          set3Casa: null,
          set3Ospite: null,
        },
      ]);
      prossimoNumeroPartitaTorneoMock.mockResolvedValue(20);
      creaPartiteTorneoMock.mockResolvedValue({ count: 2 });

      const result = await salvaRisultatoPartitaTorneoAction(
        undefined,
        buildFormData(campiRisultato2a0)
      );

      expect(result).toEqual({ success: true });
      expect(prossimoNumeroPartitaTorneoMock).toHaveBeenCalledWith("edizione-1");
      expect(creaPartiteTorneoMock).toHaveBeenCalledWith([
        {
          categoriaTorneoId: "categoria-1",
          squadraCasaId: "a1",
          squadraOspiteId: "a2",
          fase: "FINALE_VINCENTI",
          tabellone: "POSIZIONI_1_4",
          edizioneTorneoId: "edizione-1",
          numero: 20,
        },
        {
          categoriaTorneoId: "categoria-1",
          squadraCasaId: "b2",
          squadraOspiteId: "b1",
          fase: "FINALE_PERDENTI",
          tabellone: "POSIZIONI_1_4",
          edizioneTorneoId: "edizione-1",
          numero: 21,
        },
      ]);
    });

    it("does not generate finali (and does not error) when the sibling semifinale has no result yet", async () => {
      aggiornaRisultatoPartitaTorneoMock.mockResolvedValue({ count: 1 });
      trovaPartitaTorneoPerIdMock.mockResolvedValue({
        id: "partita-1",
        categoriaTorneoId: "categoria-1",
        fase: "SEMIFINALE",
        tabellone: "POSIZIONI_1_4",
      });
      elencaPartiteTorneoMock.mockResolvedValue([
        {
          id: "partita-1",
          categoriaTorneoId: "categoria-1",
          squadraCasaId: "a1",
          squadraOspiteId: "b2",
          fase: "SEMIFINALE",
          tabellone: "POSIZIONI_1_4",
          set1Casa: 25,
          set1Ospite: 20,
          set2Casa: 25,
          set2Ospite: 18,
          set3Casa: null,
          set3Ospite: null,
        },
        {
          id: "partita-2",
          categoriaTorneoId: "categoria-1",
          squadraCasaId: "b1",
          squadraOspiteId: "a2",
          fase: "SEMIFINALE",
          tabellone: "POSIZIONI_1_4",
          set1Casa: null,
          set1Ospite: null,
          set2Casa: null,
          set2Ospite: null,
          set3Casa: null,
          set3Ospite: null,
        },
      ]);

      const result = await salvaRisultatoPartitaTorneoAction(
        undefined,
        buildFormData(campiRisultato2a0)
      );

      expect(result).toEqual({ success: true });
      expect(creaPartiteTorneoMock).not.toHaveBeenCalled();
    });

    // Review fix (Edge Case Hunter, Story 20.4): questo scenario (risalvare
    // una semifinale le cui finali esistono gia') e' ora bloccato PRIMA
    // ancora di tentare l'aggiornamento (erroreModificaBloccata) - non e'
    // piu' "salva comunque, poi non generare due volte le finali" ma "non
    // salvare affatto". Il test verifica il nuovo comportamento (rifiuto
    // esplicito), non solo l'assenza di doppia generazione.
    it("rejects re-saving a semifinale whose finali already exist for that tabellone, before even attempting the update", async () => {
      trovaPartitaTorneoPerIdMock.mockResolvedValue({
        id: "partita-1",
        categoriaTorneoId: "categoria-1",
        fase: "SEMIFINALE",
        tabellone: "POSIZIONI_1_4",
      });
      elencaPartiteTorneoMock.mockResolvedValue([
        {
          id: "finale-vincenti",
          categoriaTorneoId: "categoria-1",
          squadraCasaId: "a1",
          squadraOspiteId: "a2",
          fase: "FINALE_VINCENTI",
          tabellone: "POSIZIONI_1_4",
          set1Casa: null,
          set1Ospite: null,
          set2Casa: null,
          set2Ospite: null,
          set3Casa: null,
          set3Ospite: null,
        },
        {
          id: "finale-perdenti",
          categoriaTorneoId: "categoria-1",
          squadraCasaId: "b2",
          squadraOspiteId: "b1",
          fase: "FINALE_PERDENTI",
          tabellone: "POSIZIONI_1_4",
          set1Casa: null,
          set1Ospite: null,
          set2Casa: null,
          set2Ospite: null,
          set3Casa: null,
          set3Ospite: null,
        },
      ]);

      const result = await salvaRisultatoPartitaTorneoAction(
        undefined,
        buildFormData(campiRisultato2a0)
      );

      expect(result).toEqual({
        error: {
          code: "VALIDATION",
          message: "Non puoi modificare questo risultato: le finali sono già state generate.",
        },
      });
      expect(aggiornaRisultatoPartitaTorneoMock).not.toHaveBeenCalled();
      expect(creaPartiteTorneoMock).not.toHaveBeenCalled();
    });

    // Review fix (Edge Case Hunter, Story 20.4): il catch P2002 di
    // generaFinaliSeCompletate ora ri-verifica che le finali esistano
    // DAVVERO prima di trattare l'errore come un no-op idempotente - il
    // mock qui simula esplicitamente la sequenza reale (nessuna finale al
    // momento del controllo pre-salvataggio e del tentativo di creazione,
    // finali presenti solo alla ri-verifica successiva al P2002, come se
    // una richiesta concorrente le avesse appena inserite nel frattempo).
    it("translates a unique-constraint violation on the finali insert (concurrent double-submit) into a silent no-op, not an error surfaced to the user", async () => {
      aggiornaRisultatoPartitaTorneoMock.mockResolvedValue({ count: 1 });
      trovaPartitaTorneoPerIdMock.mockResolvedValue({
        id: "partita-1",
        categoriaTorneoId: "categoria-1",
        fase: "SEMIFINALE",
        tabellone: "POSIZIONI_1_4",
      });
      const semifinaliComplete = [
        {
          id: "partita-1",
          categoriaTorneoId: "categoria-1",
          squadraCasaId: "a1",
          squadraOspiteId: "b2",
          fase: "SEMIFINALE",
          tabellone: "POSIZIONI_1_4",
          set1Casa: 25,
          set1Ospite: 20,
          set2Casa: 25,
          set2Ospite: 18,
          set3Casa: null,
          set3Ospite: null,
        },
        {
          id: "partita-2",
          categoriaTorneoId: "categoria-1",
          squadraCasaId: "b1",
          squadraOspiteId: "a2",
          fase: "SEMIFINALE",
          tabellone: "POSIZIONI_1_4",
          set1Casa: 20,
          set1Ospite: 25,
          set2Casa: 15,
          set2Ospite: 25,
          set3Casa: null,
          set3Ospite: null,
        },
      ];
      const conFinaliGiaCreate = [
        ...semifinaliComplete,
        {
          id: "finale-vincenti",
          categoriaTorneoId: "categoria-1",
          squadraCasaId: "a1",
          squadraOspiteId: "a2",
          fase: "FINALE_VINCENTI",
          tabellone: "POSIZIONI_1_4",
          set1Casa: null,
          set1Ospite: null,
          set2Casa: null,
          set2Ospite: null,
          set3Casa: null,
          set3Ospite: null,
        },
        {
          id: "finale-perdenti",
          categoriaTorneoId: "categoria-1",
          squadraCasaId: "b2",
          squadraOspiteId: "b1",
          fase: "FINALE_PERDENTI",
          tabellone: "POSIZIONI_1_4",
          set1Casa: null,
          set1Ospite: null,
          set2Casa: null,
          set2Ospite: null,
          set3Casa: null,
          set3Ospite: null,
        },
      ];
      // 1ª chiamata: erroreModificaBloccata (pre-salvataggio) - nessuna
      // finale ancora, il blocco non scatta. 2ª chiamata:
      // generaFinaliSeCompletate - ancora nessuna finale, tenta la
      // creazione (che sotto rifiuta con P2002, simulando una richiesta
      // concorrente che le ha appena create). 3ª chiamata: la
      // ri-verifica post-P2002 (review fix) - ora le trova, le tratta come
      // idempotenza.
      elencaPartiteTorneoMock
        .mockResolvedValueOnce(semifinaliComplete)
        .mockResolvedValueOnce(semifinaliComplete)
        .mockResolvedValueOnce(conFinaliGiaCreate);
      creaPartiteTorneoMock.mockRejectedValue(
        Object.assign(new Error("Unique constraint failed"), { code: "P2002" })
      );

      const result = await salvaRisultatoPartitaTorneoAction(
        undefined,
        buildFormData(campiRisultato2a0)
      );

      // Il salvataggio del risultato e' comunque riuscito - il fallimento
      // riguarda solo il side-effect di generazione delle finali, gia'
      // fatto da qualcun altro nel frattempo (idempotenza, non un errore
      // utente).
      expect(result).toEqual({ success: true });
    });

    it("surfaces a genuine, unexplained P2002 (finali still don't exist after re-checking) as INTERNAL instead of silently swallowing it (review fix)", async () => {
      aggiornaRisultatoPartitaTorneoMock.mockResolvedValue({ count: 1 });
      trovaPartitaTorneoPerIdMock.mockResolvedValue({
        id: "partita-1",
        categoriaTorneoId: "categoria-1",
        fase: "SEMIFINALE",
        tabellone: "POSIZIONI_1_4",
      });
      const semifinaliComplete = [
        {
          id: "partita-1",
          categoriaTorneoId: "categoria-1",
          squadraCasaId: "a1",
          squadraOspiteId: "b2",
          fase: "SEMIFINALE",
          tabellone: "POSIZIONI_1_4",
          set1Casa: 25,
          set1Ospite: 20,
          set2Casa: 25,
          set2Ospite: 18,
          set3Casa: null,
          set3Ospite: null,
        },
        {
          id: "partita-2",
          categoriaTorneoId: "categoria-1",
          squadraCasaId: "b1",
          squadraOspiteId: "a2",
          fase: "SEMIFINALE",
          tabellone: "POSIZIONI_1_4",
          set1Casa: 20,
          set1Ospite: 25,
          set2Casa: 15,
          set2Ospite: 25,
          set3Casa: null,
          set3Ospite: null,
        },
      ];
      // Nessuna finale a NESSUna delle tre letture - il P2002 non e' quindi
      // spiegabile con una generazione concorrente riuscita, e va propagato.
      elencaPartiteTorneoMock.mockResolvedValue(semifinaliComplete);
      creaPartiteTorneoMock.mockRejectedValue(
        Object.assign(new Error("Unique constraint failed"), { code: "P2002" })
      );

      const result = await salvaRisultatoPartitaTorneoAction(
        undefined,
        buildFormData(campiRisultato2a0)
      );

      expect(result).toEqual({
        error: { code: "INTERNAL", message: "Impossibile salvare il risultato. Riprova." },
      });
    });

    // spec-20-11 Design Notes: una collisione sul vincolo (edizioneTorneoId,
    // numero) non e' MAI un caso di idempotenza (a differenza del vincolo
    // preesistente coperto dai due test sopra) - va sempre ripropagata senza
    // nemmeno tentare la re-verifica "le finali esistono già davvero", anche
    // se le finali esistessero per davvero al momento della ri-lettura
    // (irrilevante: qui il mock non le crea mai, a dimostrazione che la
    // re-verifica non viene proprio interpellata per questa causa).
    it("always propagates a collision on the numero constraint (never treated as finali idempotency, AC #7)", async () => {
      aggiornaRisultatoPartitaTorneoMock.mockResolvedValue({ count: 1 });
      trovaPartitaTorneoPerIdMock.mockResolvedValue({
        id: "partita-1",
        categoriaTorneoId: "categoria-1",
        fase: "SEMIFINALE",
        tabellone: "POSIZIONI_1_4",
      });
      const semifinaliComplete = [
        {
          id: "partita-1",
          categoriaTorneoId: "categoria-1",
          squadraCasaId: "a1",
          squadraOspiteId: "b2",
          fase: "SEMIFINALE",
          tabellone: "POSIZIONI_1_4",
          set1Casa: 25,
          set1Ospite: 20,
          set2Casa: 25,
          set2Ospite: 18,
          set3Casa: null,
          set3Ospite: null,
        },
        {
          id: "partita-2",
          categoriaTorneoId: "categoria-1",
          squadraCasaId: "b1",
          squadraOspiteId: "a2",
          fase: "SEMIFINALE",
          tabellone: "POSIZIONI_1_4",
          set1Casa: 20,
          set1Ospite: 25,
          set2Casa: 15,
          set2Ospite: 25,
          set3Casa: null,
          set3Ospite: null,
        },
      ];
      elencaPartiteTorneoMock.mockResolvedValue(semifinaliComplete);
      creaPartiteTorneoMock.mockRejectedValue(
        Object.assign(new Error("Unique constraint failed"), {
          code: "P2002",
          meta: { target: ["edizioneTorneoId", "numero"] },
        })
      );

      const result = await salvaRisultatoPartitaTorneoAction(
        undefined,
        buildFormData(campiRisultato2a0)
      );

      // Il salvataggio del risultato stesso e' gia' andato a buon fine
      // sopra: solo il side-effect di generazione delle finali fallisce, e
      // risale come errore generico (mai "successo silenzioso").
      expect(result).toEqual({
        error: { code: "INTERNAL", message: "Impossibile salvare il risultato. Riprova." },
      });
    });
  });
});

// Story 20.9 (Epic 20, Torneo Memorial): SlotTorneo - stesso stile delle
// describe precedenti.
// Story 20.18: palestraId non e' piu' letto per il ramo GIRONE (resta qui
// solo per compatibilita' col fixture condiviso con campiSlotSemifinaleValidi,
// ignorato) - selezioneSlotGirone e' invece il campo che conta ora, un
// array (checkbox multiple sotto lo stesso nome), formato
// "palestraId|campoId" (campoId vuoto = nessun Campo).
const campiSlotGironeValidi = {
  edizioneTorneoId: "edizione-1",
  etichetta: "Campo 1 - Sabato mattina",
  data: "2026-09-05",
  ora: "09:00",
  settimana: "SETTIMANA_1",
  palestraId: "palestra-1",
  fase: "GIRONE",
  selezioneSlotGirone: ["palestra-1|"],
};

const campiSlotSemifinaleValidi = {
  edizioneTorneoId: "edizione-1",
  etichetta: "Campo 1 - Sabato pomeriggio",
  data: "2026-09-05",
  ora: "15:00",
  settimana: "SETTIMANA_1",
  palestraId: "palestra-1",
  fase: "SEMIFINALE",
  tabellone: "POSIZIONI_1_4",
};

describe("creaSlotTorneoAction", () => {
  it("returns FORBIDDEN and does nothing if the caller is not Admin/Dirigente", async () => {
    requireRuoloMock.mockResolvedValue({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });

    const result = await creaSlotTorneoAction(undefined, buildFormData(campiSlotGironeValidi));

    expect(result).toEqual({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });
    expect(creaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when edizioneTorneoId is missing", async () => {
    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotGironeValidi, edizioneTorneoId: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Edizione non specificata." },
    });
    expect(creaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when etichetta is missing", async () => {
    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotGironeValidi, etichetta: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "L'etichetta è obbligatoria." },
    });
    expect(creaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when etichetta exceeds the max length", async () => {
    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotGironeValidi, etichetta: "a".repeat(101) })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "L'etichetta non può superare i 100 caratteri." },
    });
    expect(creaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when data is missing", async () => {
    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotGironeValidi, data: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "La data è obbligatoria." },
    });
  });

  it("returns a validation error when ora is missing", async () => {
    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotGironeValidi, ora: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "L'ora è obbligatoria." },
    });
  });

  // Story 20.12: per la fase GIRONE la Palestra non e' piu' un campo del
  // form (creato per TUTTE le Palestre esistenti) - questo controllo si
  // applica quindi solo a semifinali/finali, mirror di
  // campiSlotSemifinaleValidi invece del fixture di girone usato prima di
  // questa storia.
  it("returns a validation error when palestraId is missing (semifinale/finale only, AC #4)", async () => {
    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotSemifinaleValidi, palestraId: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "La Palestra è obbligatoria." },
    });
  });

  // Story 20.12 (AC #1): per la fase GIRONE palestraId non e' mai
  // richiesto, anche se assente/vuoto dal form - nessun errore, il campo
  // e' semplicemente ignorato.
  it("does not require palestraId for a GIRONE Slot (AC #1)", async () => {
    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotGironeValidi, palestraId: "" })
    );

    expect(result).toEqual({ success: true });
  });

  it("returns a validation error when fase is missing", async () => {
    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotGironeValidi, fase: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "La fase è obbligatoria." },
    });
  });

  // Edge Case Hunter (review, Story 20.12): il riordino di validaCampiSlot
  // (fase nota PRIMA di decidere se palestraId e' obbligatorio) cambia
  // quale messaggio vince se entrambi i campi mancano insieme - mirror del
  // test analogo gia' in uso per creaEdizioneTorneoAction ("reports the
  // anno error first when both anno and nome are invalid"), qui blocca a
  // livello di test l'ordine corretto contro una futura regressione.
  it("reports the fase error first when both fase and palestraId are missing (semifinale/finale fixture)", async () => {
    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotSemifinaleValidi, fase: "", palestraId: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "La fase è obbligatoria." },
    });
    expect(creaSlotTorneoMock).not.toHaveBeenCalled();
    expect(creaSlotTorneoPerSelezioneMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when fase is not a valid enum value", async () => {
    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotGironeValidi, fase: "QUARTI" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Fase non valida." },
    });
  });

  // I/O matrix (spec-20-9): "Creazione Slot con fase GIRONE e un tabellone
  // specificato" -> rifiutata, VALIDATION - mirror del CHECK discriminato a
  // livello DB, ma con un messaggio esplicito PRIMA del database.
  it("rejects a GIRONE Slot with a tabellone specified (I/O matrix)", async () => {
    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotGironeValidi, tabellone: "POSIZIONI_1_4" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Un incontro di girone non ha un tabellone." },
    });
    expect(creaSlotTorneoMock).not.toHaveBeenCalled();
  });

  // I/O matrix: "Creazione Slot con fase SEMIFINALE/FINALE senza tabellone"
  // -> rifiutata, VALIDATION.
  it("rejects a SEMIFINALE/FINALE Slot with no tabellone (I/O matrix)", async () => {
    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotSemifinaleValidi, tabellone: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Il tabellone è obbligatorio per semifinali/finali." },
    });
    expect(creaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when tabellone is not a valid enum value", async () => {
    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotSemifinaleValidi, tabellone: "QUARTI" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Tabellone non valido." },
    });
  });

  it("returns a validation error, not a generic INTERNAL, when the Edizione no longer exists", async () => {
    trovaEdizioneTorneoPerIdMock.mockResolvedValue(null);

    const result = await creaSlotTorneoAction(undefined, buildFormData(campiSlotGironeValidi));

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Edizione non trovata." },
    });
    expect(creaSlotTorneoMock).not.toHaveBeenCalled();
  });

  // Review fix (Blind Hunter + Edge Case Hunter, convergenti): stesso
  // controllo esplicito di "Edizione non trovata" appena sopra, ora anche
  // per la Palestra - prima si affidava solo al vincolo FK del DB. Story
  // 20.12/20.18: trovaPalestraPerId non viene piu' interpellato affatto per
  // il girone (creaSlotTorneoPerSelezione rilegge da se' l'elenco) -
  // questo test resta quindi valido solo per semifinali/finali.
  it("returns a validation error, not a generic INTERNAL, when the Palestra no longer exists (semifinale/finale)", async () => {
    trovaPalestraPerIdMock.mockResolvedValue(null);

    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData(campiSlotSemifinaleValidi)
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Palestra non trovata." },
    });
    expect(creaSlotTorneoMock).not.toHaveBeenCalled();
  });

  // Review fix (Blind Hunter + Edge Case Hunter, convergenti): solo la
  // non-vuotezza di data/ora era verificata prima.
  it("returns a validation error when data has an invalid format", async () => {
    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotGironeValidi, data: "05/09/2026" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "La data deve essere nel formato AAAA-MM-GG." },
    });
    expect(creaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when ora has an invalid format", async () => {
    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotGironeValidi, ora: "9:00" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "L'ora deve essere nel formato HH:MM (00:00-23:59).",
      },
    });
    expect(creaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when ora is not a plausible time (25:99)", async () => {
    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotGironeValidi, ora: "25:99" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "L'ora deve essere nel formato HH:MM (00:00-23:59).",
      },
    });
    expect(creaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("accepts a valid boundary time (23:59)", async () => {
    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotGironeValidi, ora: "23:59" })
    );

    expect(result).toEqual({ success: true });
  });

  // Story 20.30 (Epic 20, Torneo Memorial): la Settimana e' ora obbligatoria
  // per OGNI nuovo Slot, girone incluso (spec-20-30 I/O matrix: "Admin crea
  // un nuovo Slot senza scegliere la Settimana" -> rifiutata, stesso
  // trattamento di un campo obbligatorio mancante come etichetta).
  it("returns a validation error when settimana is missing (GIRONE)", async () => {
    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotGironeValidi, settimana: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "La settimana è obbligatoria." },
    });
    expect(creaSlotTorneoPerSelezioneMock).not.toHaveBeenCalled();
  });

  // Mirror del test sopra per il ramo semifinale/finale (creaSlotTorneo,
  // non creaSlotTorneoPerSelezione) - la Settimana e' obbligatoria per
  // entrambi i percorsi di creazione (spec-20-30 Boundaries "Always").
  it("returns a validation error when settimana is missing (semifinale/finale)", async () => {
    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotSemifinaleValidi, settimana: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "La settimana è obbligatoria." },
    });
    expect(creaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when settimana is not a valid SettimanaTorneo value", async () => {
    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotGironeValidi, settimana: "SETTIMANA_3" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Settimana non valida." },
    });
    expect(creaSlotTorneoPerSelezioneMock).not.toHaveBeenCalled();
  });

  // Story 20.18: la fase GIRONE legge ora la checklist selezioneSlotGirone
  // (formData.getAll, non un singolo palestraId) - ogni valore
  // "palestraId|campoId" e' parsato e passato a creaSlotTorneoPerSelezione
  // tale e quale (il filtro contro l'insieme valido vive li', non qui).
  // creaSlotTorneo (percorso singola-Palestra) non viene piu' chiamato
  // affatto in questo caso.
  it("parses selezioneSlotGirone into { palestraId, campoId } pairs and forwards them to creaSlotTorneoPerSelezione", async () => {
    creaSlotTorneoPerSelezioneMock.mockResolvedValue({ count: 2, nessunaPalestraCensita: false });

    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({
        ...campiSlotGironeValidi,
        selezioneSlotGirone: ["palestra-1|campo-1", "palestra-1|campo-2"],
      })
    );

    expect(result).toEqual({ success: true });
    expect(creaSlotTorneoPerSelezioneMock).toHaveBeenCalledWith({
      edizioneTorneoId: "edizione-1",
      etichetta: "Campo 1 - Sabato mattina",
      data: "2026-09-05",
      ora: "09:00",
      settimana: "SETTIMANA_1",
      selezioni: [
        { palestraId: "palestra-1", campoId: "campo-1" },
        { palestraId: "palestra-1", campoId: "campo-2" },
      ],
    });
    expect(creaSlotTorneoMock).not.toHaveBeenCalled();
    expect(trovaPalestraPerIdMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).toHaveBeenCalledWith("/app/torneo/edizione-1/slot");
  });

  // I/O matrix (spec-20-18): "Palestra senza Campi censiti, riga sola
  // Palestra selezionata" -> campoId vuoto ("palestraId|") mappato a null,
  // mai stringa vuota.
  it("maps an empty campoId (Palestra without Campi) to null, not an empty string", async () => {
    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotGironeValidi, selezioneSlotGirone: ["palestra-2|"] })
    );

    expect(result).toEqual({ success: true });
    expect(creaSlotTorneoPerSelezioneMock).toHaveBeenCalledWith(
      expect.objectContaining({ selezioni: [{ palestraId: "palestra-2", campoId: null }] })
    );
  });

  // Selezione parziale (spec-20-18 I/O matrix): un solo Campo su due
  // selezionati - la checklist invia una sola riga, non entrambe.
  it("forwards only the selected row when only one of two Campi is checked", async () => {
    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotGironeValidi, selezioneSlotGirone: ["palestra-1|campo-1"] })
    );

    expect(result).toEqual({ success: true });
    expect(creaSlotTorneoPerSelezioneMock).toHaveBeenCalledWith(
      expect.objectContaining({
        selezioni: [{ palestraId: "palestra-1", campoId: "campo-1" }],
      })
    );
  });

  // Un valore senza alcun separatore "|" (dato manomesso/malformato) e'
  // trattato come un solo palestraId senza Campo - la vera guardia (scartare
  // una combinazione inesistente) vive server-side in
  // creaSlotTorneoPerSelezione (lib/torneo.test.ts), non in questo parsing.
  it("treats a value with no '|' separator as a bare palestraId with no campoId", async () => {
    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotGironeValidi, selezioneSlotGirone: ["valore-manomesso"] })
    );

    expect(result).toEqual({ success: true });
    expect(creaSlotTorneoPerSelezioneMock).toHaveBeenCalledWith(
      expect.objectContaining({
        selezioni: [{ palestraId: "valore-manomesso", campoId: null }],
      })
    );
  });

  // I/O matrix: "tutte le righe deselezionate" -> selezione vuota inviata,
  // creaSlotTorneoPerSelezione(count:0, nessunaPalestraCensita:false) - un
  // messaggio diverso da "nessuna Palestra censita" (test successivo),
  // stesso count 0 ma causa diversa (spec-20-18 Design Notes).
  it("rejects GIRONE Slot creation with a friendly message when the selection is empty", async () => {
    creaSlotTorneoPerSelezioneMock.mockResolvedValue({ count: 0, nessunaPalestraCensita: false });

    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotGironeValidi, selezioneSlotGirone: [] })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Seleziona almeno un Campo o una Palestra per generare gli Slot di girone.",
      },
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  // Nessuna Palestra censita (comportamento Story 20.12 invariato, ora
  // segnalato da nessunaPalestraCensita invece che dal solo count) -
  // rifiutato con un messaggio esplicito, non un salvataggio silenzioso di
  // zero righe.
  it("rejects GIRONE Slot creation when no Palestra exists yet", async () => {
    creaSlotTorneoPerSelezioneMock.mockResolvedValue({ count: 0, nessunaPalestraCensita: true });

    const result = await creaSlotTorneoAction(undefined, buildFormData(campiSlotGironeValidi));

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Nessuna Palestra configurata: aggiungine una prima di creare uno Slot di girone.",
      },
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("creates a SEMIFINALE Slot with the given tabellone", async () => {
    creaSlotTorneoMock.mockResolvedValue({ id: "slot-1" });

    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData(campiSlotSemifinaleValidi)
    );

    expect(result).toEqual({ success: true });
    expect(creaSlotTorneoMock).toHaveBeenCalledWith({
      edizioneTorneoId: "edizione-1",
      etichetta: "Campo 1 - Sabato pomeriggio",
      data: "2026-09-05",
      ora: "15:00",
      settimana: "SETTIMANA_1",
      palestraId: "palestra-1",
      fase: "SEMIFINALE",
      tabellone: "POSIZIONI_1_4",
      campoId: null,
    });
    expect(trovaCampoPerIdMock).not.toHaveBeenCalled();
  });

  // Story 20.25 (Epic 20, Torneo Memorial): mirror dei test di
  // aggiornaSlotTorneoAction (Story 20.22) - qui pero' per il ramo di
  // creazione di UN SINGOLO Slot (SEMIFINALE/FINALE_VINCENTI/
  // FINALE_PERDENTI). Il Campo e' letto da formData (non da
  // validazione.valori, che non lo considera per questo ramo).
  it("creates a SEMIFINALE Slot with a campoId that belongs to the chosen Palestra (AC)", async () => {
    trovaCampoPerIdMock.mockResolvedValue({ id: "campo-1", palestraId: "palestra-1" });
    creaSlotTorneoMock.mockResolvedValue({ id: "slot-1" });

    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotSemifinaleValidi, campoId: "campo-1" })
    );

    expect(result).toEqual({ success: true });
    expect(trovaCampoPerIdMock).toHaveBeenCalledWith("campo-1");
    expect(creaSlotTorneoMock).toHaveBeenCalledWith(
      expect.objectContaining({ palestraId: "palestra-1", campoId: "campo-1" })
    );
  });

  // I/O matrix (spec-20-25): "Crea Slot con un Campo che non appartiene alla
  // Palestra scelta (manomissione client)" -> rifiutata, VALIDATION.
  it("rejects a campoId that does not belong to the chosen Palestra (I/O matrix)", async () => {
    trovaCampoPerIdMock.mockResolvedValue({ id: "campo-1", palestraId: "palestra-9" });

    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotSemifinaleValidi, campoId: "campo-1" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Il Campo scelto non appartiene alla Palestra selezionata.",
      },
    });
    expect(creaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("rejects a campoId that no longer exists (semifinale/finale)", async () => {
    trovaCampoPerIdMock.mockResolvedValue(null);

    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotSemifinaleValidi, campoId: "campo-1" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Il Campo scelto non appartiene alla Palestra selezionata.",
      },
    });
    expect(creaSlotTorneoMock).not.toHaveBeenCalled();
  });

  // spec-20-25 Boundaries "Always": una Palestra senza Campi censiti, o
  // senza Campo scelto pur avendone, crea comunque lo Slot con
  // campoId: null - nessun campoId nel form, trovaCampoPerId mai chiamato.
  it("creates a SEMIFINALE Slot with campoId: null when no campo is sent", async () => {
    creaSlotTorneoMock.mockResolvedValue({ id: "slot-1" });

    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiSlotSemifinaleValidi, campoId: "" })
    );

    expect(result).toEqual({ success: true });
    expect(trovaCampoPerIdMock).not.toHaveBeenCalled();
    expect(creaSlotTorneoMock).toHaveBeenCalledWith(
      expect.objectContaining({ campoId: null })
    );
  });

  it("returns a friendly error, no crash, when the create fails (GIRONE)", async () => {
    creaSlotTorneoPerSelezioneMock.mockRejectedValue(new Error("db down"));

    const result = await creaSlotTorneoAction(undefined, buildFormData(campiSlotGironeValidi));

    expect(result).toEqual({
      error: { code: "INTERNAL", message: "Impossibile creare lo Slot. Riprova." },
    });
  });

  it("returns a friendly error, no crash, when the create fails (semifinale/finale)", async () => {
    creaSlotTorneoMock.mockRejectedValue(new Error("db down"));

    const result = await creaSlotTorneoAction(
      undefined,
      buildFormData(campiSlotSemifinaleValidi)
    );

    expect(result).toEqual({
      error: { code: "INTERNAL", message: "Impossibile creare lo Slot. Riprova." },
    });
  });
});

// Story 20.22 (Epic 20, Torneo Memorial): fixtures mirror
// campiSlotGironeValidi/campiSlotSemifinaleValidi sopra - lo Slot ESISTENTE
// (restituito da trovaSlotTorneoPerId) e i campi del form di modifica
// inviati dal client.
const slotGironeEsistente = {
  id: "slot-1",
  edizioneTorneoId: "edizione-1",
  etichetta: "Campo 1 - Sabato mattina",
  data: "2026-09-05",
  ora: "09:00",
  palestraId: "palestra-1",
  campoId: "campo-1",
  fase: "GIRONE",
  tabellone: null,
};

const slotSemifinaleEsistente = {
  id: "slot-2",
  edizioneTorneoId: "edizione-1",
  etichetta: "Campo 1 - Sabato pomeriggio",
  data: "2026-09-05",
  ora: "15:00",
  palestraId: "palestra-1",
  campoId: null,
  fase: "SEMIFINALE",
  tabellone: "POSIZIONI_1_4",
};

// Story 20.25 (Epic 20, Torneo Memorial, rinegoziato dopo review): mirror di
// slotSemifinaleEsistente sopra, ma con un campoId gia' assegnato - possibile
// solo dopo questa storia (creazione di uno Slot non-GIRONE con Campo).
const slotSemifinaleConCampoEsistente = {
  id: "slot-3",
  edizioneTorneoId: "edizione-1",
  etichetta: "Semifinale con Campo",
  data: "2026-09-05",
  ora: "15:00",
  palestraId: "palestra-1",
  campoId: "campo-1",
  fase: "SEMIFINALE",
  tabellone: "POSIZIONI_1_4",
};

const campiModificaGironeValidi = {
  id: "slot-1",
  edizioneTorneoId: "edizione-1",
  etichetta: "Campo 1 - Sabato mattina (rinominato)",
  data: "2026-09-06",
  ora: "10:00",
  palestraId: "palestra-2",
  campoId: "campo-2",
};

const campiModificaSemifinaleValidi = {
  id: "slot-2",
  edizioneTorneoId: "edizione-1",
  etichetta: "Semifinale (rinominata)",
  data: "2026-09-06",
  ora: "16:00",
  palestraId: "palestra-2",
};

describe("aggiornaSlotTorneoAction", () => {
  it("returns FORBIDDEN and does nothing if the caller is not Admin/Dirigente", async () => {
    requireRuoloMock.mockResolvedValue({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });

    const result = await aggiornaSlotTorneoAction(
      undefined,
      buildFormData(campiModificaGironeValidi)
    );

    expect(result).toEqual({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });
    expect(aggiornaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when id/edizioneTorneoId are missing", async () => {
    const result = await aggiornaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiModificaGironeValidi, id: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Slot non specificato." },
    });
    expect(trovaSlotTorneoPerIdMock).not.toHaveBeenCalled();
    expect(aggiornaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("returns 'not found' when the Slot doesn't exist", async () => {
    trovaSlotTorneoPerIdMock.mockResolvedValue(null);

    const result = await aggiornaSlotTorneoAction(
      undefined,
      buildFormData(campiModificaGironeValidi)
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Slot non trovato in questa Edizione." },
    });
    expect(aggiornaSlotTorneoMock).not.toHaveBeenCalled();
  });

  // Story 20.25 (Epic 20, Torneo Memorial, rinegoziato dopo review - Blind
  // Hunter): uno Slot non-GIRONE con un campoId gia' assegnato non e'
  // modificabile affatto - questa azione forzerebbe altrimenti campoId a
  // null (comportamento invariato dalla Story 20.22 per ogni fase diversa da
  // GIRONE), cancellando silenziosamente il Campo assegnato in creazione da
  // questa storia. Rifiutata PRIMA di validare qualunque altro campo (anche
  // solo l'etichetta, spec-20-25 Acceptance) - guardia posizionata subito
  // dopo la lettura di slotEsistente, prima di validaCampiSlot.
  it("rejects any modification to a non-GIRONE Slot that already has a campoId assigned (I/O matrix)", async () => {
    trovaSlotTorneoPerIdMock.mockResolvedValue(slotSemifinaleConCampoEsistente);

    const result = await aggiornaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiModificaSemifinaleValidi, id: "slot-3" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message:
          "Questo Slot ha già un Campo assegnato e non è modificabile: se non è collegato a un incontro puoi cancellarlo e ricrearlo, altrimenti rimuovi prima l'assegnazione dello Slot dall'incontro.",
      },
    });
    expect(aggiornaSlotTorneoMock).not.toHaveBeenCalled();
    expect(trovaCampoPerIdMock).not.toHaveBeenCalled();
  });

  // Nessuna regressione (spec-20-25 Acceptance): la nuova guardia si applica
  // solo a fase !== GIRONE - uno Slot di fase GIRONE con un campoId gia'
  // assegnato resta pienamente modificabile come prima di questa storia.
  it("still allows modifying a GIRONE Slot that already has a campoId assigned (no regression)", async () => {
    trovaSlotTorneoPerIdMock.mockResolvedValue(slotGironeEsistente);
    trovaCampoPerIdMock.mockResolvedValue({ id: "campo-2", palestraId: "palestra-2" });
    aggiornaSlotTorneoMock.mockResolvedValue({ count: 1 });

    const result = await aggiornaSlotTorneoAction(
      undefined,
      buildFormData(campiModificaGironeValidi)
    );

    expect(result).toEqual({ success: true });
    expect(aggiornaSlotTorneoMock).toHaveBeenCalledWith(
      "slot-1",
      "edizione-1",
      expect.objectContaining({ campoId: "campo-2" })
    );
  });

  // Review fix mirror (Blind Hunter, gia' applicato a
  // assegnaSlotPartitaTorneoAction/aggiornaCategoriaTorneoAction): un id
  // esistente ma sotto un'altra Edizione (tampering, link obsoleto) deve
  // fallire esplicitamente, non aggiornare/rivalidare la pagina sbagliata.
  it("returns 'not found' when the Slot belongs to a different Edizione", async () => {
    trovaSlotTorneoPerIdMock.mockResolvedValue({
      ...slotGironeEsistente,
      edizioneTorneoId: "edizione-2",
    });

    const result = await aggiornaSlotTorneoAction(
      undefined,
      buildFormData(campiModificaGironeValidi)
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Slot non trovato in questa Edizione." },
    });
    expect(aggiornaSlotTorneoMock).not.toHaveBeenCalled();
  });

  // Riusa validaCampiSlot (spec-20-22 Boundaries: "nessuna seconda
  // validazione duplicata") - stesso messaggio di creaSlotTorneoAction.
  it("reuses the same field validation as creaSlotTorneoAction (e.g. rejects a missing etichetta)", async () => {
    trovaSlotTorneoPerIdMock.mockResolvedValue(slotGironeEsistente);

    const result = await aggiornaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiModificaGironeValidi, etichetta: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "L'etichetta è obbligatoria." },
    });
    expect(aggiornaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("reuses the same field validation as creaSlotTorneoAction (e.g. rejects an invalid data format)", async () => {
    trovaSlotTorneoPerIdMock.mockResolvedValue(slotGironeEsistente);

    const result = await aggiornaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiModificaGironeValidi, data: "05/09/2026" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "La data deve essere nel formato AAAA-MM-GG." },
    });
    expect(aggiornaSlotTorneoMock).not.toHaveBeenCalled();
  });

  // Story 20.30 (Epic 20, Torneo Memorial): a differenza della creazione, la
  // Settimana e' FACOLTATIVA in modifica (spec-20-30 Code Map) - un campo
  // omesso/vuoto e' un "non impostata" legittimo, mai un errore.
  it("accepts a missing settimana on update, passing null (no regression for legacy Slot)", async () => {
    trovaSlotTorneoPerIdMock.mockResolvedValue(slotGironeEsistente);
    trovaCampoPerIdMock.mockResolvedValue({ id: "campo-2", palestraId: "palestra-2" });
    aggiornaSlotTorneoMock.mockResolvedValue({ count: 1 });

    const result = await aggiornaSlotTorneoAction(
      undefined,
      buildFormData(campiModificaGironeValidi)
    );

    expect(result).toEqual({ success: true });
    expect(aggiornaSlotTorneoMock).toHaveBeenCalledWith(
      "slot-1",
      "edizione-1",
      expect.objectContaining({ settimana: null })
    );
  });

  // I/O matrix (spec-20-30): "Admin modifica uno Slot legacy (settimana
  // null) impostando una Settimana" -> salvata, da quel momento lo Slot
  // partecipa al nuovo filtro.
  it("sets settimana for the first time on a legacy Slot (I/O matrix)", async () => {
    trovaSlotTorneoPerIdMock.mockResolvedValue(slotGironeEsistente);
    trovaCampoPerIdMock.mockResolvedValue({ id: "campo-2", palestraId: "palestra-2" });
    aggiornaSlotTorneoMock.mockResolvedValue({ count: 1 });

    const result = await aggiornaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiModificaGironeValidi, settimana: "SETTIMANA_2" })
    );

    expect(result).toEqual({ success: true });
    expect(aggiornaSlotTorneoMock).toHaveBeenCalledWith(
      "slot-1",
      "edizione-1",
      expect.objectContaining({ settimana: "SETTIMANA_2" })
    );
  });

  it("rejects a tampered settimana value that is not a valid SettimanaTorneo", async () => {
    trovaSlotTorneoPerIdMock.mockResolvedValue(slotGironeEsistente);

    const result = await aggiornaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiModificaGironeValidi, settimana: "SETTIMANA_3" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Settimana non valida." },
    });
    expect(aggiornaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("updates etichetta/data/ora/Palestra of a SEMIFINALE Slot, forcing campoId to null (AC)", async () => {
    trovaSlotTorneoPerIdMock.mockResolvedValue(slotSemifinaleEsistente);
    aggiornaSlotTorneoMock.mockResolvedValue({ count: 1 });

    const result = await aggiornaSlotTorneoAction(
      undefined,
      buildFormData(campiModificaSemifinaleValidi)
    );

    expect(result).toEqual({ success: true });
    expect(aggiornaSlotTorneoMock).toHaveBeenCalledWith("slot-2", "edizione-1", {
      etichetta: "Semifinale (rinominata)",
      data: "2026-09-06",
      ora: "16:00",
      settimana: null,
      palestraId: "palestra-2",
      campoId: null,
    });
    expect(trovaCampoPerIdMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).toHaveBeenCalledWith("/app/torneo/edizione-1/slot");
  });

  // AC: uno Slot SEMIFINALE/FINALE non ha mai un Campo - un eventuale
  // campoId manomesso inviato dal client per una fase diversa da GIRONE e'
  // ignorato, mai persistito (mai fidandosi del client).
  it("ignores a tampered campoId sent for a non-GIRONE Slot", async () => {
    trovaSlotTorneoPerIdMock.mockResolvedValue(slotSemifinaleEsistente);
    aggiornaSlotTorneoMock.mockResolvedValue({ count: 1 });

    const result = await aggiornaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiModificaSemifinaleValidi, campoId: "campo-1" })
    );

    expect(result).toEqual({ success: true });
    expect(aggiornaSlotTorneoMock).toHaveBeenCalledWith(
      "slot-2",
      "edizione-1",
      expect.objectContaining({ campoId: null })
    );
    expect(trovaCampoPerIdMock).not.toHaveBeenCalled();
  });

  // AC: la fase e' sempre riletta dal database (mai dal form) - un client
  // che dichiara una fase diversa da quella reale dello Slot (tampering
  // dell'hidden field) non ha alcun effetto: lo Slot resta trattato secondo
  // la sua VERA fase (GIRONE), il Campo e' quindi ancora verificato.
  it("always uses the Slot's real fase from the database, ignoring a tampered fase in the form", async () => {
    trovaSlotTorneoPerIdMock.mockResolvedValue(slotGironeEsistente);
    trovaCampoPerIdMock.mockResolvedValue({ id: "campo-2", palestraId: "palestra-2" });
    aggiornaSlotTorneoMock.mockResolvedValue({ count: 1 });

    const result = await aggiornaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiModificaGironeValidi, fase: "SEMIFINALE", tabellone: "" })
    );

    expect(result).toEqual({ success: true });
    expect(trovaCampoPerIdMock).toHaveBeenCalledWith("campo-2");
    expect(aggiornaSlotTorneoMock).toHaveBeenCalledWith(
      "slot-1",
      "edizione-1",
      expect.objectContaining({ campoId: "campo-2" })
    );
  });

  it("updates Palestra and Campo of a GIRONE Slot with a valid combinazione (AC)", async () => {
    trovaSlotTorneoPerIdMock.mockResolvedValue(slotGironeEsistente);
    trovaCampoPerIdMock.mockResolvedValue({ id: "campo-2", palestraId: "palestra-2" });
    aggiornaSlotTorneoMock.mockResolvedValue({ count: 1 });

    const result = await aggiornaSlotTorneoAction(
      undefined,
      buildFormData(campiModificaGironeValidi)
    );

    expect(result).toEqual({ success: true });
    expect(trovaCampoPerIdMock).toHaveBeenCalledWith("campo-2");
    expect(aggiornaSlotTorneoMock).toHaveBeenCalledWith("slot-1", "edizione-1", {
      etichetta: "Campo 1 - Sabato mattina (rinominato)",
      data: "2026-09-06",
      ora: "10:00",
      settimana: null,
      palestraId: "palestra-2",
      campoId: "campo-2",
    });
  });

  it("maps an empty campoId (Palestra without Campi) to null for a GIRONE Slot", async () => {
    trovaSlotTorneoPerIdMock.mockResolvedValue(slotGironeEsistente);
    aggiornaSlotTorneoMock.mockResolvedValue({ count: 1 });

    const result = await aggiornaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiModificaGironeValidi, campoId: "" })
    );

    expect(result).toEqual({ success: true });
    expect(trovaCampoPerIdMock).not.toHaveBeenCalled();
    expect(aggiornaSlotTorneoMock).toHaveBeenCalledWith(
      "slot-1",
      "edizione-1",
      expect.objectContaining({ campoId: null })
    );
  });

  // I/O matrix (spec-20-22): "Admin sceglie un Campo che non appartiene alla
  // Palestra scelta" -> rifiutata, VALIDATION.
  it("rejects a Campo that does not belong to the chosen Palestra (I/O matrix)", async () => {
    trovaSlotTorneoPerIdMock.mockResolvedValue(slotGironeEsistente);
    trovaCampoPerIdMock.mockResolvedValue({ id: "campo-2", palestraId: "palestra-9" });

    const result = await aggiornaSlotTorneoAction(
      undefined,
      buildFormData(campiModificaGironeValidi)
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Il Campo scelto non appartiene alla Palestra selezionata.",
      },
    });
    expect(aggiornaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("rejects a campoId that no longer exists", async () => {
    trovaSlotTorneoPerIdMock.mockResolvedValue(slotGironeEsistente);
    trovaCampoPerIdMock.mockResolvedValue(null);

    const result = await aggiornaSlotTorneoAction(
      undefined,
      buildFormData(campiModificaGironeValidi)
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Il Campo scelto non appartiene alla Palestra selezionata.",
      },
    });
    expect(aggiornaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when palestraId is missing", async () => {
    trovaSlotTorneoPerIdMock.mockResolvedValue(slotGironeEsistente);

    const result = await aggiornaSlotTorneoAction(
      undefined,
      buildFormData({ ...campiModificaGironeValidi, palestraId: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "La Palestra è obbligatoria." },
    });
    expect(aggiornaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error, not a generic INTERNAL, when the Palestra no longer exists", async () => {
    trovaSlotTorneoPerIdMock.mockResolvedValue(slotGironeEsistente);
    trovaPalestraPerIdMock.mockResolvedValue(null);

    const result = await aggiornaSlotTorneoAction(
      undefined,
      buildFormData(campiModificaGironeValidi)
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Palestra non trovata." },
    });
    expect(aggiornaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error, not a silent no-op, when id/edizioneTorneoId don't match any row at update time", async () => {
    trovaSlotTorneoPerIdMock.mockResolvedValue(slotSemifinaleEsistente);
    aggiornaSlotTorneoMock.mockResolvedValue({ count: 0 });

    const result = await aggiornaSlotTorneoAction(
      undefined,
      buildFormData(campiModificaSemifinaleValidi)
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Slot non trovato in questa Edizione." },
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("returns a friendly error, no crash, when the update fails", async () => {
    trovaSlotTorneoPerIdMock.mockResolvedValue(slotSemifinaleEsistente);
    aggiornaSlotTorneoMock.mockRejectedValue(new Error("db down"));

    const result = await aggiornaSlotTorneoAction(
      undefined,
      buildFormData(campiModificaSemifinaleValidi)
    );

    expect(result).toEqual({
      error: { code: "INTERNAL", message: "Impossibile aggiornare lo Slot. Riprova." },
    });
  });

  // AC: "Given uno Slot già assegnato a una Partita reale, when l'Admin lo
  // modifica, then la modifica è consentita senza alcun blocco legato
  // all'assegnazione esistente" - aggiornaSlotTorneo (lib/torneo.ts) non ha
  // alcuna guardia "partite: { none: {} } }" a differenza di
  // cancellaSlotTorneo: un count 1 e' restituito comunque.
  it("allows the update of a Slot already assigned to a Partita, no block", async () => {
    trovaSlotTorneoPerIdMock.mockResolvedValue(slotSemifinaleEsistente);
    aggiornaSlotTorneoMock.mockResolvedValue({ count: 1 });

    const result = await aggiornaSlotTorneoAction(
      undefined,
      buildFormData(campiModificaSemifinaleValidi)
    );

    expect(result).toEqual({ success: true });
  });
});

describe("cancellaSlotTorneoAction", () => {
  it("returns FORBIDDEN and does nothing if the caller is not Admin/Dirigente", async () => {
    requireRuoloMock.mockResolvedValue({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });

    const result = await cancellaSlotTorneoAction(
      undefined,
      buildFormData({ id: "slot-1", edizioneTorneoId: "edizione-1" })
    );

    expect(result).toEqual({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });
    expect(cancellaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when id/edizioneTorneoId are missing", async () => {
    const result = await cancellaSlotTorneoAction(undefined, buildFormData({ id: "" }));

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Slot non specificato." },
    });
    expect(cancellaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("deletes the Slot and revalidates the Slot page", async () => {
    cancellaSlotTorneoMock.mockResolvedValue({ count: 1 });

    const result = await cancellaSlotTorneoAction(
      undefined,
      buildFormData({ id: "slot-1", edizioneTorneoId: "edizione-1" })
    );

    expect(result).toEqual({ success: true });
    expect(cancellaSlotTorneoMock).toHaveBeenCalledWith("slot-1", "edizione-1");
    expect(revalidatePathMock).toHaveBeenCalledWith("/app/torneo/edizione-1/slot");
  });

  it("returns an explicit message when the Slot is still assigned to a Partita", async () => {
    cancellaSlotTorneoMock.mockResolvedValue({ count: 0 });
    trovaSlotTorneoPerIdMock.mockResolvedValue({ id: "slot-1", edizioneTorneoId: "edizione-1" });

    const result = await cancellaSlotTorneoAction(
      undefined,
      buildFormData({ id: "slot-1", edizioneTorneoId: "edizione-1" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Impossibile cancellare: questo Slot è già assegnato a un incontro.",
      },
    });
  });

  it("returns 'not found' when the Slot doesn't exist / doesn't match the Edizione", async () => {
    cancellaSlotTorneoMock.mockResolvedValue({ count: 0 });
    trovaSlotTorneoPerIdMock.mockResolvedValue(null);

    const result = await cancellaSlotTorneoAction(
      undefined,
      buildFormData({ id: "slot-1", edizioneTorneoId: "edizione-1" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Slot non trovato in questa Edizione." },
    });
  });

  it("returns a friendly error, no crash, when the delete fails", async () => {
    cancellaSlotTorneoMock.mockRejectedValue(new Error("db down"));

    const result = await cancellaSlotTorneoAction(
      undefined,
      buildFormData({ id: "slot-1", edizioneTorneoId: "edizione-1" })
    );

    expect(result).toEqual({
      error: { code: "INTERNAL", message: "Impossibile cancellare lo Slot. Riprova." },
    });
  });
});

describe("assegnaSlotPartitaTorneoAction", () => {
  const partitaSemifinale = {
    id: "partita-1",
    categoriaTorneoId: "categoria-1",
    fase: "SEMIFINALE",
    tabellone: "POSIZIONI_1_4",
  };

  it("returns FORBIDDEN and does nothing if the caller is not Admin/Dirigente", async () => {
    requireRuoloMock.mockResolvedValue({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });

    const result = await assegnaSlotPartitaTorneoAction(
      undefined,
      buildFormData({ id: "partita-1", categoriaTorneoId: "categoria-1", slotTorneoId: "slot-1" })
    );

    expect(result).toEqual({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });
    expect(assegnaSlotPartitaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when id/categoriaTorneoId are missing", async () => {
    const result = await assegnaSlotPartitaTorneoAction(
      undefined,
      buildFormData({ id: "", categoriaTorneoId: "categoria-1", slotTorneoId: "slot-1" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Incontro non specificato." },
    });
    expect(assegnaSlotPartitaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error, not a generic INTERNAL, when the Categoria no longer exists", async () => {
    trovaCategoriaTorneoPerIdMock.mockResolvedValue(null);

    const result = await assegnaSlotPartitaTorneoAction(
      undefined,
      buildFormData({ id: "partita-1", categoriaTorneoId: "categoria-1", slotTorneoId: "slot-1" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Categoria non trovata." },
    });
    expect(assegnaSlotPartitaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns 'not found' when the Partita doesn't exist / doesn't match the Categoria", async () => {
    trovaPartitaTorneoPerIdMock.mockResolvedValue(null);

    const result = await assegnaSlotPartitaTorneoAction(
      undefined,
      buildFormData({ id: "partita-1", categoriaTorneoId: "categoria-1", slotTorneoId: "slot-1" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Incontro non trovato in questa Categoria." },
    });
    expect(assegnaSlotPartitaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns 'Slot non trovato' when the given slotTorneoId doesn't exist", async () => {
    trovaPartitaTorneoPerIdMock.mockResolvedValue(partitaSemifinale);
    trovaSlotTorneoPerIdMock.mockResolvedValue(null);

    const result = await assegnaSlotPartitaTorneoAction(
      undefined,
      buildFormData({ id: "partita-1", categoriaTorneoId: "categoria-1", slotTorneoId: "slot-1" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Slot non trovato." },
    });
    expect(assegnaSlotPartitaTorneoMock).not.toHaveBeenCalled();
  });

  // I/O matrix (spec-20-9): "Assegnazione di uno Slot con fase/tabellone
  // non corrispondenti alla Partita" -> rifiutata, VALIDATION - mai fidarsi
  // del client, fase/tabellone della Partita sono sempre riletti server-side.
  it("rejects a Slot whose fase/tabellone don't match the Partita's real fase/tabellone (I/O matrix)", async () => {
    trovaPartitaTorneoPerIdMock.mockResolvedValue(partitaSemifinale);
    trovaSlotTorneoPerIdMock.mockResolvedValue({
      id: "slot-1",
      fase: "GIRONE",
      tabellone: null,
    });

    const result = await assegnaSlotPartitaTorneoAction(
      undefined,
      buildFormData({ id: "partita-1", categoriaTorneoId: "categoria-1", slotTorneoId: "slot-1" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Lo Slot selezionato non corrisponde alla fase di questo incontro.",
      },
    });
    expect(assegnaSlotPartitaTorneoMock).not.toHaveBeenCalled();
  });

  it("assigns the Slot when fase/tabellone match, and revalidates both pages", async () => {
    trovaPartitaTorneoPerIdMock.mockResolvedValue(partitaSemifinale);
    trovaSlotTorneoPerIdMock.mockResolvedValue({
      id: "slot-1",
      fase: "SEMIFINALE",
      tabellone: "POSIZIONI_1_4",
      edizioneTorneoId: "edizione-1",
    });
    assegnaSlotPartitaTorneoMock.mockResolvedValue({ count: 1 });

    const result = await assegnaSlotPartitaTorneoAction(
      undefined,
      buildFormData({ id: "partita-1", categoriaTorneoId: "categoria-1", slotTorneoId: "slot-1" })
    );

    expect(result).toEqual({ success: true });
    expect(assegnaSlotPartitaTorneoMock).toHaveBeenCalledWith("partita-1", "categoria-1", "slot-1");
    expect(revalidatePathMock).toHaveBeenCalledWith("/app/torneo/edizione-1/categoria-1/risultati");
    expect(revalidatePathMock).toHaveBeenCalledWith("/app/torneo/edizione-1/categoria-1/tabellone");
  });

  // Review fix (Blind Hunter): fase/tabellone GIRONE/null combaciano sempre,
  // quindi uno Slot di un'altra Edizione con fase/tabellone coincidenti
  // andrebbe accettato per errore senza questo controllo dedicato.
  it("rejects a Slot whose fase/tabellone match but which belongs to a different Edizione", async () => {
    trovaPartitaTorneoPerIdMock.mockResolvedValue(partitaSemifinale);
    trovaSlotTorneoPerIdMock.mockResolvedValue({
      id: "slot-1",
      fase: "SEMIFINALE",
      tabellone: "POSIZIONI_1_4",
      edizioneTorneoId: "edizione-2",
    });

    const result = await assegnaSlotPartitaTorneoAction(
      undefined,
      buildFormData({ id: "partita-1", categoriaTorneoId: "categoria-1", slotTorneoId: "slot-1" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Lo Slot selezionato appartiene a un'altra Edizione.",
      },
    });
    expect(assegnaSlotPartitaTorneoMock).not.toHaveBeenCalled();
  });

  // spec-20-9 Code Map: slotTorneoId vuoto = RIMUOVI l'assegnazione
  // esistente, non un valore mancante da rifiutare.
  it("removes an existing assignment when slotTorneoId is empty", async () => {
    trovaPartitaTorneoPerIdMock.mockResolvedValue(partitaSemifinale);
    assegnaSlotPartitaTorneoMock.mockResolvedValue({ count: 1 });

    const result = await assegnaSlotPartitaTorneoAction(
      undefined,
      buildFormData({ id: "partita-1", categoriaTorneoId: "categoria-1", slotTorneoId: "" })
    );

    expect(result).toEqual({ success: true });
    expect(trovaSlotTorneoPerIdMock).not.toHaveBeenCalled();
    expect(assegnaSlotPartitaTorneoMock).toHaveBeenCalledWith("partita-1", "categoria-1", null);
  });

  it("returns a validation error, not a silent no-op, when the update matches no row (count 0)", async () => {
    trovaPartitaTorneoPerIdMock.mockResolvedValue(partitaSemifinale);
    trovaSlotTorneoPerIdMock.mockResolvedValue({
      id: "slot-1",
      fase: "SEMIFINALE",
      tabellone: "POSIZIONI_1_4",
      edizioneTorneoId: "edizione-1",
    });
    assegnaSlotPartitaTorneoMock.mockResolvedValue({ count: 0 });

    const result = await assegnaSlotPartitaTorneoAction(
      undefined,
      buildFormData({ id: "partita-1", categoriaTorneoId: "categoria-1", slotTorneoId: "slot-1" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Incontro non trovato in questa Categoria." },
    });
  });

  it("returns a friendly error, no crash, when the assignment fails", async () => {
    trovaPartitaTorneoPerIdMock.mockResolvedValue(partitaSemifinale);
    trovaSlotTorneoPerIdMock.mockRejectedValue(new Error("db down"));

    const result = await assegnaSlotPartitaTorneoAction(
      undefined,
      buildFormData({ id: "partita-1", categoriaTorneoId: "categoria-1", slotTorneoId: "slot-1" })
    );

    expect(result).toEqual({
      error: { code: "INTERNAL", message: "Impossibile assegnare lo Slot. Riprova." },
    });
  });
});

// Story 20.35 (Epic 20, Torneo Memorial): assegnazione del Refertista come
// azione indipendente dal risultato - mirror di assegnaSlotPartitaTorneoAction
// sopra (spec-20-35 Code Map), con in piu' la stessa validazione di
// lunghezza gia' esistente (REFERTISTA_MAX, spostata qui dal revert della
// Story 20.34) e SENZA alcuna chiamata a erroreModificaBloccata (a
// differenza di salvaRisultatoPartitaTorneoAction).
describe("assegnaRefertistaPartitaTorneoAction", () => {
  it("returns FORBIDDEN and does nothing if the caller is not Admin/Dirigente", async () => {
    requireRuoloMock.mockResolvedValue({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });

    const result = await assegnaRefertistaPartitaTorneoAction(
      undefined,
      buildFormData({ id: "partita-1", categoriaTorneoId: "categoria-1", refertista: "Mario Rossi" })
    );

    expect(result).toEqual({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });
    expect(assegnaRefertistaPartitaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when id/categoriaTorneoId are missing", async () => {
    const result = await assegnaRefertistaPartitaTorneoAction(
      undefined,
      buildFormData({ id: "", categoriaTorneoId: "categoria-1", refertista: "Mario Rossi" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Incontro non specificato." },
    });
    expect(assegnaRefertistaPartitaTorneoMock).not.toHaveBeenCalled();
  });

  // AC (spec-20-35): un incontro senza alcun risultato inserito puo'
  // comunque ricevere un Refertista - nessun set1/set2 nel FormData qui,
  // a differenza di ogni test di salvaRisultatoPartitaTorneoAction sopra.
  it("saves a refertista on an incontro with no score at all yet (AC)", async () => {
    assegnaRefertistaPartitaTorneoMock.mockResolvedValue({ count: 1 });

    const result = await assegnaRefertistaPartitaTorneoAction(
      undefined,
      buildFormData({ id: "partita-1", categoriaTorneoId: "categoria-1", refertista: "  Mario Rossi  " })
    );

    expect(result).toEqual({ success: true });
    expect(assegnaRefertistaPartitaTorneoMock).toHaveBeenCalledWith(
      "partita-1",
      "categoria-1",
      "Mario Rossi"
    );
    expect(revalidatePathMock).toHaveBeenCalledWith(
      "/app/torneo/edizione-1/categoria-1/risultati"
    );
    expect(revalidatePathMock).toHaveBeenCalledWith(
      "/app/torneo/edizione-1/categoria-1/tabellone"
    );
  });

  it("stores null, not an empty string, when refertista is left empty (AC)", async () => {
    assegnaRefertistaPartitaTorneoMock.mockResolvedValue({ count: 1 });

    await assegnaRefertistaPartitaTorneoAction(
      undefined,
      buildFormData({ id: "partita-1", categoriaTorneoId: "categoria-1", refertista: "   " })
    );

    expect(assegnaRefertistaPartitaTorneoMock).toHaveBeenCalledWith(
      "partita-1",
      "categoria-1",
      null
    );
  });

  it("rejects a refertista longer than 20 characters with an explicit message (AC)", async () => {
    const result = await assegnaRefertistaPartitaTorneoAction(
      undefined,
      buildFormData({ id: "partita-1", categoriaTorneoId: "categoria-1", refertista: "a".repeat(21) })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Il nome del Refertista non può superare i 20 caratteri.",
      },
    });
    expect(assegnaRefertistaPartitaTorneoMock).not.toHaveBeenCalled();
  });

  it("accepts a refertista exactly at the 20 character limit", async () => {
    assegnaRefertistaPartitaTorneoMock.mockResolvedValue({ count: 1 });

    const result = await assegnaRefertistaPartitaTorneoAction(
      undefined,
      buildFormData({ id: "partita-1", categoriaTorneoId: "categoria-1", refertista: "a".repeat(20) })
    );

    expect(result).toEqual({ success: true });
    expect(assegnaRefertistaPartitaTorneoMock).toHaveBeenCalledWith(
      "partita-1",
      "categoria-1",
      "a".repeat(20)
    );
  });

  it("returns a validation error, not a generic INTERNAL, when the Categoria no longer exists", async () => {
    trovaCategoriaTorneoPerIdMock.mockResolvedValue(null);

    const result = await assegnaRefertistaPartitaTorneoAction(
      undefined,
      buildFormData({ id: "partita-1", categoriaTorneoId: "categoria-1", refertista: "Mario Rossi" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Categoria non trovata." },
    });
    expect(assegnaRefertistaPartitaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns 'not found' when the Partita doesn't exist / doesn't match the Categoria", async () => {
    trovaPartitaTorneoPerIdMock.mockResolvedValue(null);

    const result = await assegnaRefertistaPartitaTorneoAction(
      undefined,
      buildFormData({ id: "partita-1", categoriaTorneoId: "categoria-1", refertista: "Mario Rossi" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Incontro non trovato in questa Categoria." },
    });
    expect(assegnaRefertistaPartitaTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error, not a silent no-op, when the update matches no row (count 0)", async () => {
    assegnaRefertistaPartitaTorneoMock.mockResolvedValue({ count: 0 });

    const result = await assegnaRefertistaPartitaTorneoAction(
      undefined,
      buildFormData({ id: "partita-1", categoriaTorneoId: "categoria-1", refertista: "Mario Rossi" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Incontro non trovato in questa Categoria." },
    });
  });

  it("returns a friendly error, no crash, when the assignment fails", async () => {
    assegnaRefertistaPartitaTorneoMock.mockRejectedValue(new Error("db down"));

    const result = await assegnaRefertistaPartitaTorneoAction(
      undefined,
      buildFormData({ id: "partita-1", categoriaTorneoId: "categoria-1", refertista: "Mario Rossi" })
    );

    expect(result).toEqual({
      error: { code: "INTERNAL", message: "Impossibile assegnare il Refertista. Riprova." },
    });
  });

  // spec-20-35 I/O matrix: a differenza del risultato, il Refertista resta
  // modificabile anche con modifica del risultato bloccata (finali gia'
  // generate a valle) - nessuna chiamata a contaPartiteTorneoTabellone/
  // elencaPartiteTorneo qui, a differenza di salvaRisultatoPartitaTorneoAction.
  it("is never blocked by erroreModificaBloccata, unlike the score (AC)", async () => {
    trovaPartitaTorneoPerIdMock.mockResolvedValue({
      id: "partita-1",
      categoriaTorneoId: "categoria-1",
      fase: "GIRONE",
      tabellone: null,
    });
    // Se questa azione chiamasse erroreModificaBloccata come il risultato,
    // un conteggio > 0 qui bloccherebbe il salvataggio - non lo fa.
    contaPartiteTorneoTabelloneMock.mockResolvedValue(1);
    assegnaRefertistaPartitaTorneoMock.mockResolvedValue({ count: 1 });

    const result = await assegnaRefertistaPartitaTorneoAction(
      undefined,
      buildFormData({ id: "partita-1", categoriaTorneoId: "categoria-1", refertista: "Mario Rossi" })
    );

    expect(result).toEqual({ success: true });
    expect(contaPartiteTorneoTabelloneMock).not.toHaveBeenCalled();
    expect(assegnaRefertistaPartitaTorneoMock).toHaveBeenCalledWith(
      "partita-1",
      "categoria-1",
      "Mario Rossi"
    );
  });
});

// Story 20.21 (Epic 20, Torneo Memorial): prenotazione anticipata di uno
// Slot per una riga precisa del prospetto ipotetico - mirror di
// assegnaSlotPartitaTorneoAction sopra, con in piu' il requisito di formato
// "8 squadre" (4+4), mai fidato dal client.
describe("prenotaSlotIpoteticoAction", () => {
  const squadre4a4 = [
    { id: "a1", girone: "GIRONE_A" },
    { id: "a2", girone: "GIRONE_A" },
    { id: "a3", girone: "GIRONE_A" },
    { id: "a4", girone: "GIRONE_A" },
    { id: "b1", girone: "GIRONE_B" },
    { id: "b2", girone: "GIRONE_B" },
    { id: "b3", girone: "GIRONE_B" },
    { id: "b4", girone: "GIRONE_B" },
  ];

  const campiRigaValidi = {
    categoriaTorneoId: "categoria-1",
    fase: "SEMIFINALE",
    tabellone: "POSIZIONI_1_4",
    ordinale: "1",
    slotTorneoId: "slot-1",
  };

  it("returns FORBIDDEN and does nothing if the caller is not Admin/Dirigente", async () => {
    requireRuoloMock.mockResolvedValue({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });

    const result = await prenotaSlotIpoteticoAction(undefined, buildFormData(campiRigaValidi));

    expect(result).toEqual({
      error: { code: "FORBIDDEN", message: "Non autorizzato." },
    });
    expect(prenotaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error when categoriaTorneoId is missing", async () => {
    const result = await prenotaSlotIpoteticoAction(
      undefined,
      buildFormData({ ...campiRigaValidi, categoriaTorneoId: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Categoria non specificata." },
    });
    expect(prenotaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("rejects fase GIRONE (no reservation makes sense for a girone incontro)", async () => {
    const result = await prenotaSlotIpoteticoAction(
      undefined,
      buildFormData({ ...campiRigaValidi, fase: "GIRONE", ordinale: "" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Fase non valida per una prenotazione." },
    });
    expect(prenotaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("rejects an invalid fase value", async () => {
    const result = await prenotaSlotIpoteticoAction(
      undefined,
      buildFormData({ ...campiRigaValidi, fase: "QUALCOSA" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Fase non valida per una prenotazione." },
    });
  });

  it("rejects an invalid tabellone value", async () => {
    const result = await prenotaSlotIpoteticoAction(
      undefined,
      buildFormData({ ...campiRigaValidi, tabellone: "QUALCOSA" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Tabellone non valido." },
    });
  });

  it("requires ordinale 1 or 2 for a SEMIFINALE row", async () => {
    const result = await prenotaSlotIpoteticoAction(
      undefined,
      buildFormData({ ...campiRigaValidi, ordinale: "3" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "L'ordinale della semifinale deve essere 1 o 2." },
    });
    expect(prenotaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("rejects an ordinale sent for a FINALE_VINCENTI/FINALE_PERDENTI row (always null, no ambiguity)", async () => {
    const result = await prenotaSlotIpoteticoAction(
      undefined,
      buildFormData({ ...campiRigaValidi, fase: "FINALE_VINCENTI", ordinale: "1" })
    );

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Una finale non ha un ordinale." },
    });
    expect(prenotaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error, not a generic INTERNAL, when the Categoria no longer exists", async () => {
    trovaCategoriaTorneoPerIdMock.mockResolvedValue(null);

    const result = await prenotaSlotIpoteticoAction(undefined, buildFormData(campiRigaValidi));

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Categoria non trovata." },
    });
    expect(prenotaSlotTorneoMock).not.toHaveBeenCalled();
  });

  // spec-20-21 Boundaries "Always" (esteso da spec-20-26 al formato 6) -
  // disponibile SOLO per il formato 4+4 o 3+3, mai fidarsi del client,
  // ricalcolato qui dalle Squadre reali.
  it("rejects the reservation when the Categoria isn't in the 4+4/3+3 format (e.g. 3+4)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue([
      { id: "a1", girone: "GIRONE_A" },
      { id: "a2", girone: "GIRONE_A" },
      { id: "a3", girone: "GIRONE_A" },
      { id: "b1", girone: "GIRONE_B" },
      { id: "b2", girone: "GIRONE_B" },
      { id: "b3", girone: "GIRONE_B" },
      { id: "b4", girone: "GIRONE_B" },
    ]);

    const result = await prenotaSlotIpoteticoAction(undefined, buildFormData(campiRigaValidi));

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message:
          "La prenotazione anticipata è disponibile solo per Categorie con 4 Squadre in ciascun girone, oppure 3 in ciascuno.",
      },
    });
    expect(prenotaSlotTorneoMock).not.toHaveBeenCalled();
  });

  // spec-20-26 (Epic 20, Torneo Memorial): decisione del checkpoint - la
  // prenotazione anticipata e' ora disponibile anche per il formato 6
  // (3+3), stesso meccanismo generico gia' usato per il formato 8.
  it("accepts the reservation for a Categoria in the 3+3 format on the direct finalina 5°-6° row (spec-20-26)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue([
      { id: "a1", girone: "GIRONE_A" },
      { id: "a2", girone: "GIRONE_A" },
      { id: "a3", girone: "GIRONE_A" },
      { id: "b1", girone: "GIRONE_B" },
      { id: "b2", girone: "GIRONE_B" },
      { id: "b3", girone: "GIRONE_B" },
    ]);
    trovaSlotTorneoPerIdMock.mockResolvedValue({
      id: "slot-1",
      fase: "FINALE_VINCENTI",
      tabellone: "POSIZIONI_5_8",
      edizioneTorneoId: "edizione-1",
    });
    prenotaSlotTorneoMock.mockResolvedValue({ count: 1 });

    const result = await prenotaSlotIpoteticoAction(
      undefined,
      buildFormData({
        categoriaTorneoId: "categoria-1",
        fase: "FINALE_VINCENTI",
        tabellone: "POSIZIONI_5_8",
        slotTorneoId: "slot-1",
      })
    );

    expect(result).toEqual({ success: true });
    expect(prenotaSlotTorneoMock).toHaveBeenCalledWith(
      "slot-1",
      "edizione-1",
      "categoria-1",
      null
    );
  });

  // Review fix (3-layer review, Story 20.26): in formato 6 il tabellone
  // POSIZIONI_5_8 e' SOLO la finalina diretta (FINALE_VINCENTI) - una
  // SEMIFINALE su quel tabellone non avra' mai una riga reale corrispondente
  // (generaTabelloneAction non la crea in questo formato), quindi sarebbe
  // una prenotazione orfana che blocca lo Slot per sempre.
  it("rejects a SEMIFINALE/POSIZIONI_5_8 reservation for a Categoria in the 3+3 format (no such row exists in this format)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue([
      { id: "a1", girone: "GIRONE_A" },
      { id: "a2", girone: "GIRONE_A" },
      { id: "a3", girone: "GIRONE_A" },
      { id: "b1", girone: "GIRONE_B" },
      { id: "b2", girone: "GIRONE_B" },
      { id: "b3", girone: "GIRONE_B" },
    ]);

    const result = await prenotaSlotIpoteticoAction(
      undefined,
      buildFormData({
        categoriaTorneoId: "categoria-1",
        fase: "SEMIFINALE",
        tabellone: "POSIZIONI_5_8",
        ordinale: "1",
        slotTorneoId: "slot-1",
      })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Questa combinazione di fase e tabellone non esiste per il formato a 6 squadre.",
      },
    });
    expect(prenotaSlotTorneoMock).not.toHaveBeenCalled();
  });

  // Stesso principio del test sopra, per FINALE_PERDENTI - anch'essa mai
  // creata su POSIZIONI_5_8 in formato 6.
  it("rejects a FINALE_PERDENTI/POSIZIONI_5_8 reservation for a Categoria in the 3+3 format (no such row exists in this format)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue([
      { id: "a1", girone: "GIRONE_A" },
      { id: "a2", girone: "GIRONE_A" },
      { id: "a3", girone: "GIRONE_A" },
      { id: "b1", girone: "GIRONE_B" },
      { id: "b2", girone: "GIRONE_B" },
      { id: "b3", girone: "GIRONE_B" },
    ]);

    const result = await prenotaSlotIpoteticoAction(
      undefined,
      buildFormData({
        categoriaTorneoId: "categoria-1",
        fase: "FINALE_PERDENTI",
        tabellone: "POSIZIONI_5_8",
        slotTorneoId: "slot-1",
      })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Questa combinazione di fase e tabellone non esiste per il formato a 6 squadre.",
      },
    });
    expect(prenotaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("returns 'Slot non trovato' when the given slotTorneoId doesn't exist", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadre4a4);
    trovaSlotTorneoPerIdMock.mockResolvedValue(null);

    const result = await prenotaSlotIpoteticoAction(undefined, buildFormData(campiRigaValidi));

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Slot non trovato." },
    });
    expect(prenotaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("rejects a Slot whose fase/tabellone don't match this riga", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadre4a4);
    trovaSlotTorneoPerIdMock.mockResolvedValue({
      id: "slot-1",
      fase: "SEMIFINALE",
      tabellone: "POSIZIONI_5_8",
      edizioneTorneoId: "edizione-1",
    });

    const result = await prenotaSlotIpoteticoAction(undefined, buildFormData(campiRigaValidi));

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Lo Slot selezionato non corrisponde alla fase di questa riga.",
      },
    });
    expect(prenotaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("rejects a Slot belonging to a different Edizione", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadre4a4);
    trovaSlotTorneoPerIdMock.mockResolvedValue({
      id: "slot-1",
      fase: "SEMIFINALE",
      tabellone: "POSIZIONI_1_4",
      edizioneTorneoId: "edizione-2",
    });

    const result = await prenotaSlotIpoteticoAction(undefined, buildFormData(campiRigaValidi));

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Lo Slot selezionato appartiene a un'altra Edizione.",
      },
    });
    expect(prenotaSlotTorneoMock).not.toHaveBeenCalled();
  });

  // Review fix (3-layer review, Story 20.21 - Patch E): mirror della
  // guardia di idempotenza di generaTabelloneAction (contaPartiteTorneoTabellone)
  // - una volta che il tabellone reale esiste, una prenotazione non
  // verrebbe mai piu' consumata (assegnaSlotAutomaticamente gira una sola
  // volta, al momento della generazione) e bloccherebbe permanentemente
  // quello Slot.
  it("rejects the reservation once the real tabellone has already been generated for this Categoria (Patch E)", async () => {
    contaPartiteTorneoTabelloneMock.mockResolvedValue(4);

    const result = await prenotaSlotIpoteticoAction(undefined, buildFormData(campiRigaValidi));

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message:
          "Il tabellone è già stato generato per questa Categoria: la prenotazione anticipata non è più disponibile.",
      },
    });
    expect(elencaSquadreTorneoMock).not.toHaveBeenCalled();
    expect(prenotaSlotTorneoMock).not.toHaveBeenCalled();
  });

  // Review fix (3-layer review, Story 20.21 - Patch B, difesa in
  // profondita'): mai fidarsi che il client abbia filtrato correttamente
  // slotDisponibili - uno Slot gia' agganciato a una Partita reale (di
  // qualunque Categoria dell'Edizione) non deve mai essere "rubato" da una
  // prenotazione.
  it("rejects a Slot already linked to a real Partita of any Categoria in the Edizione (Patch B)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadre4a4);
    trovaSlotTorneoPerIdMock.mockResolvedValue({
      id: "slot-1",
      fase: "SEMIFINALE",
      tabellone: "POSIZIONI_1_4",
      edizioneTorneoId: "edizione-1",
    });
    elencaSlotOccupatiEdizioneMock.mockResolvedValue(["slot-1"]);

    const result = await prenotaSlotIpoteticoAction(undefined, buildFormData(campiRigaValidi));

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Lo Slot selezionato è già assegnato a un incontro reale.",
      },
    });
    expect(prenotaSlotTorneoMock).not.toHaveBeenCalled();
  });

  // Review fix (3-layer review, Story 20.21 - Patch B): uno Slot gia'
  // prenotato per una riga DIVERSA (altra Categoria o altro ordinale) non
  // deve mai essere sovrascritto silenziosamente da questa prenotazione.
  it("rejects a Slot already reserved for a different riga (Patch B)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadre4a4);
    trovaSlotTorneoPerIdMock.mockResolvedValue({
      id: "slot-1",
      fase: "SEMIFINALE",
      tabellone: "POSIZIONI_1_4",
      edizioneTorneoId: "edizione-1",
      prenotazioneCategoriaTorneoId: "categoria-2",
      prenotazioneOrdinale: 1,
    });

    const result = await prenotaSlotIpoteticoAction(undefined, buildFormData(campiRigaValidi));

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message: "Lo Slot selezionato è già prenotato per un'altra riga del prospetto ipotetico.",
      },
    });
    expect(prenotaSlotTorneoMock).not.toHaveBeenCalled();
  });

  // Lo Slot gia' prenotato per QUESTA STESSA riga (stessa Categoria/
  // ordinale) non deve mai essere respinto dal controllo "riga diversa" -
  // re-inviare lo stesso Slot deve restare un no-op di successo.
  it("does not reject a Slot already reserved for THIS SAME riga (re-submitting unchanged)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadre4a4);
    trovaSlotTorneoPerIdMock.mockResolvedValue({
      id: "slot-1",
      fase: "SEMIFINALE",
      tabellone: "POSIZIONI_1_4",
      edizioneTorneoId: "edizione-1",
      prenotazioneCategoriaTorneoId: "categoria-1",
      prenotazioneOrdinale: 1,
    });
    trovaSlotPrenotatoMock.mockResolvedValue({ id: "slot-1" });
    prenotaSlotTorneoMock.mockResolvedValue({ count: 1 });

    const result = await prenotaSlotIpoteticoAction(undefined, buildFormData(campiRigaValidi));

    expect(result).toEqual({ success: true });
    expect(prenotaSlotTorneoMock).toHaveBeenCalledWith("slot-1", "edizione-1", "categoria-1", 1);
  });

  it("books the Slot for this exact riga when everything checks out", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadre4a4);
    trovaSlotTorneoPerIdMock.mockResolvedValue({
      id: "slot-1",
      fase: "SEMIFINALE",
      tabellone: "POSIZIONI_1_4",
      edizioneTorneoId: "edizione-1",
    });
    prenotaSlotTorneoMock.mockResolvedValue({ count: 1 });

    const result = await prenotaSlotIpoteticoAction(undefined, buildFormData(campiRigaValidi));

    expect(result).toEqual({ success: true });
    expect(prenotaSlotTorneoMock).toHaveBeenCalledWith("slot-1", "edizione-1", "categoria-1", 1);
    expect(revalidatePathMock).toHaveBeenCalledWith("/app/torneo/edizione-1/categoria-1/tabellone");
  });

  it("passes a null ordinale through for a FINALE_VINCENTI riga", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadre4a4);
    trovaSlotTorneoPerIdMock.mockResolvedValue({
      id: "slot-1",
      fase: "FINALE_VINCENTI",
      tabellone: "POSIZIONI_1_4",
      edizioneTorneoId: "edizione-1",
    });
    prenotaSlotTorneoMock.mockResolvedValue({ count: 1 });

    const result = await prenotaSlotIpoteticoAction(
      undefined,
      buildFormData({
        categoriaTorneoId: "categoria-1",
        fase: "FINALE_VINCENTI",
        tabellone: "POSIZIONI_1_4",
        slotTorneoId: "slot-1",
      })
    );

    expect(result).toEqual({ success: true });
    expect(prenotaSlotTorneoMock).toHaveBeenCalledWith(
      "slot-1",
      "edizione-1",
      "categoria-1",
      null
    );
  });

  // spec-20-21 Boundaries "Always": riassegnare sovrascrive la prenotazione
  // precedente sulla STESSA riga - lo Slot liberato torna disponibile.
  it("frees the previous reservation on the same riga when it is replaced by a different Slot", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadre4a4);
    trovaSlotTorneoPerIdMock.mockResolvedValue({
      id: "slot-nuovo",
      fase: "SEMIFINALE",
      tabellone: "POSIZIONI_1_4",
      edizioneTorneoId: "edizione-1",
    });
    trovaSlotPrenotatoMock.mockResolvedValue({ id: "slot-vecchio" });
    prenotaSlotTorneoMock.mockResolvedValue({ count: 1 });

    const result = await prenotaSlotIpoteticoAction(
      undefined,
      buildFormData({ ...campiRigaValidi, slotTorneoId: "slot-nuovo" })
    );

    expect(result).toEqual({ success: true });
    expect(rimuoviPrenotazioneSlotTorneoMock).toHaveBeenCalledWith("slot-vecchio", "edizione-1");
    expect(prenotaSlotTorneoMock).toHaveBeenCalledWith(
      "slot-nuovo",
      "edizione-1",
      "categoria-1",
      1
    );
  });

  it("does not needlessly free/re-book when re-submitting the same already-reserved Slot", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadre4a4);
    trovaSlotTorneoPerIdMock.mockResolvedValue({
      id: "slot-1",
      fase: "SEMIFINALE",
      tabellone: "POSIZIONI_1_4",
      edizioneTorneoId: "edizione-1",
    });
    trovaSlotPrenotatoMock.mockResolvedValue({ id: "slot-1" });
    prenotaSlotTorneoMock.mockResolvedValue({ count: 1 });

    const result = await prenotaSlotIpoteticoAction(undefined, buildFormData(campiRigaValidi));

    expect(result).toEqual({ success: true });
    expect(rimuoviPrenotazioneSlotTorneoMock).not.toHaveBeenCalled();
  });

  // spec-20-21 Code Map: slotTorneoId vuoto = RIMUOVI la prenotazione
  // esistente su questa riga, non un valore mancante da rifiutare (mirror
  // assegnaSlotPartitaTorneoAction).
  it("removes an existing reservation on this riga when slotTorneoId is empty", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadre4a4);
    trovaSlotPrenotatoMock.mockResolvedValue({ id: "slot-vecchio" });

    const result = await prenotaSlotIpoteticoAction(
      undefined,
      buildFormData({ ...campiRigaValidi, slotTorneoId: "" })
    );

    expect(result).toEqual({ success: true });
    expect(trovaSlotTorneoPerIdMock).not.toHaveBeenCalled();
    expect(rimuoviPrenotazioneSlotTorneoMock).toHaveBeenCalledWith("slot-vecchio", "edizione-1");
    expect(prenotaSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("is a no-op success when removing a reservation that no longer exists on this riga", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadre4a4);
    trovaSlotPrenotatoMock.mockResolvedValue(null);

    const result = await prenotaSlotIpoteticoAction(
      undefined,
      buildFormData({ ...campiRigaValidi, slotTorneoId: "" })
    );

    expect(result).toEqual({ success: true });
    expect(rimuoviPrenotazioneSlotTorneoMock).not.toHaveBeenCalled();
  });

  it("returns a validation error, not a silent no-op, when the update matches no row (count 0)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadre4a4);
    trovaSlotTorneoPerIdMock.mockResolvedValue({
      id: "slot-1",
      fase: "SEMIFINALE",
      tabellone: "POSIZIONI_1_4",
      edizioneTorneoId: "edizione-1",
    });
    prenotaSlotTorneoMock.mockResolvedValue({ count: 0 });

    const result = await prenotaSlotIpoteticoAction(undefined, buildFormData(campiRigaValidi));

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Slot non trovato in questa Edizione." },
    });
  });

  it("returns a friendly error, no crash, when the reservation fails", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadre4a4);
    trovaSlotTorneoPerIdMock.mockRejectedValue(new Error("db down"));

    const result = await prenotaSlotIpoteticoAction(undefined, buildFormData(campiRigaValidi));

    expect(result).toEqual({
      error: { code: "INTERNAL", message: "Impossibile prenotare lo Slot. Riprova." },
    });
  });
});

// Story 20.9: wiring dell'auto-assegnazione best-effort dentro
// generaTabelloneAction (4 semifinali) e generaFinaliSeCompletate (2
// finali, side-effect di salvaRisultatoPartitaTorneoAction) - i test di
// generaTabelloneAction/salvaRisultatoPartitaTorneoAction sopra coprono gia'
// implicitamente il caso "nessuno Slot libero" (default beforeEach,
// elencaSlotTorneoLiberiMock risolve []): qui si verifica invece che
// un'assegnazione avvenga DAVVERO quando Slot liberi esistono, e che un suo
// fallimento non blocchi comunque la generazione.
describe("automatic Slot assignment wiring (spec-20-9)", () => {
  const squadreComplete = [
    { id: "a1", girone: "GIRONE_A" },
    { id: "a2", girone: "GIRONE_A" },
    { id: "a3", girone: "GIRONE_A" },
    { id: "a4", girone: "GIRONE_A" },
    { id: "b1", girone: "GIRONE_B" },
    { id: "b2", girone: "GIRONE_B" },
    { id: "b3", girone: "GIRONE_B" },
    { id: "b4", girone: "GIRONE_B" },
  ];

  function partita2a0(casaId: string, ospiteId: string, girone: string) {
    return {
      id: `${casaId}-${ospiteId}`,
      categoriaTorneoId: "categoria-1",
      squadraCasaId: casaId,
      squadraCasa: { id: casaId, girone },
      squadraOspiteId: ospiteId,
      squadraOspite: { id: ospiteId, girone },
      fase: "GIRONE",
      tabellone: null,
      set1Casa: 25,
      set1Ospite: 10,
      set2Casa: 25,
      set2Ospite: 10,
      set3Casa: null,
      set3Ospite: null,
    };
  }

  const partiteGironeComplete = [
    partita2a0("a1", "a2", "GIRONE_A"),
    partita2a0("a1", "a3", "GIRONE_A"),
    partita2a0("a1", "a4", "GIRONE_A"),
    partita2a0("a2", "a3", "GIRONE_A"),
    partita2a0("a2", "a4", "GIRONE_A"),
    partita2a0("a3", "a4", "GIRONE_A"),
    partita2a0("b1", "b2", "GIRONE_B"),
    partita2a0("b1", "b3", "GIRONE_B"),
    partita2a0("b1", "b4", "GIRONE_B"),
    partita2a0("b2", "b3", "GIRONE_B"),
    partita2a0("b2", "b4", "GIRONE_B"),
    partita2a0("b3", "b4", "GIRONE_B"),
  ];

  it("assigns a free Slot to each newly-generated semifinale, one per tabellone, in a deterministic order (AC #7)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadreComplete);
    creaPartiteTorneoMock.mockResolvedValue({ count: 4 });
    assegnaSlotPartitaTorneoMock.mockResolvedValue({ count: 1 });

    const semi1_1_4 = { id: "semi-1", fase: "SEMIFINALE", tabellone: "POSIZIONI_1_4", slotTorneoId: null };
    const semi2_1_4 = { id: "semi-2", fase: "SEMIFINALE", tabellone: "POSIZIONI_1_4", slotTorneoId: null };
    const semi1_5_8 = { id: "semi-3", fase: "SEMIFINALE", tabellone: "POSIZIONI_5_8", slotTorneoId: null };
    const semi2_5_8 = { id: "semi-4", fase: "SEMIFINALE", tabellone: "POSIZIONI_5_8", slotTorneoId: null };

    elencaPartiteTorneoMock
      .mockResolvedValueOnce(partiteGironeComplete) // classifica di girone
      .mockResolvedValueOnce([semi1_1_4, semi2_1_4]) // assegnaSlotAutomaticamente POSIZIONI_1_4
      .mockResolvedValueOnce([semi1_5_8, semi2_5_8]); // assegnaSlotAutomaticamente POSIZIONI_5_8

    elencaSlotTorneoLiberiMock.mockImplementation(
      (_edizioneTorneoId: string, _fase: string, tabellone: string | null) => {
        if (tabellone === "POSIZIONI_1_4") return Promise.resolve([{ id: "slot-a" }, { id: "slot-b" }]);
        if (tabellone === "POSIZIONI_5_8") return Promise.resolve([{ id: "slot-c" }]);
        return Promise.resolve([]);
      }
    );

    const result = await generaTabelloneAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({ success: true });
    expect(assegnaSlotPartitaTorneoMock).toHaveBeenCalledWith("semi-1", "categoria-1", "slot-a");
    expect(assegnaSlotPartitaTorneoMock).toHaveBeenCalledWith("semi-2", "categoria-1", "slot-b");
    expect(assegnaSlotPartitaTorneoMock).toHaveBeenCalledWith("semi-3", "categoria-1", "slot-c");
    // Un solo Slot libero per POSIZIONI_5_8 - la seconda semifinale di quel
    // tabellone resta senza Slot, nessun errore (best-effort, AC #8).
    expect(assegnaSlotPartitaTorneoMock).not.toHaveBeenCalledWith(
      "semi-4",
      "categoria-1",
      expect.anything()
    );
  });

  it("still generates the tabellone successfully when the auto-assignment itself errors (best-effort, AC #8)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadreComplete);
    elencaPartiteTorneoMock.mockResolvedValue(partiteGironeComplete);
    creaPartiteTorneoMock.mockResolvedValue({ count: 4 });
    elencaSlotTorneoLiberiMock.mockRejectedValue(new Error("db down"));

    const result = await generaTabelloneAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({ success: true });
  });

  it("assigns a free Slot to each of the 2 newly-generated finali (side-effect of salvaRisultatoPartitaTorneoAction)", async () => {
    const campiRisultato2a0 = {
      id: "partita-1",
      categoriaTorneoId: "categoria-1",
      set1Casa: "25",
      set1Ospite: "20",
      set2Casa: "25",
      set2Ospite: "18",
    };
    aggiornaRisultatoPartitaTorneoMock.mockResolvedValue({ count: 1 });
    trovaPartitaTorneoPerIdMock.mockResolvedValue({
      id: "partita-1",
      categoriaTorneoId: "categoria-1",
      fase: "SEMIFINALE",
      tabellone: "POSIZIONI_1_4",
    });
    creaPartiteTorneoMock.mockResolvedValue({ count: 2 });
    assegnaSlotPartitaTorneoMock.mockResolvedValue({ count: 1 });

    const semifinaliComplete = [
      {
        id: "partita-1",
        categoriaTorneoId: "categoria-1",
        squadraCasaId: "a1",
        squadraOspiteId: "b2",
        fase: "SEMIFINALE",
        tabellone: "POSIZIONI_1_4",
        set1Casa: 25,
        set1Ospite: 20,
        set2Casa: 25,
        set2Ospite: 18,
        set3Casa: null,
        set3Ospite: null,
      },
      {
        id: "partita-2",
        categoriaTorneoId: "categoria-1",
        squadraCasaId: "b1",
        squadraOspiteId: "a2",
        fase: "SEMIFINALE",
        tabellone: "POSIZIONI_1_4",
        set1Casa: 20,
        set1Ospite: 25,
        set2Casa: 15,
        set2Ospite: 25,
        set3Casa: null,
        set3Ospite: null,
      },
    ];
    const finaleVincenti = {
      id: "finale-vincenti-1",
      fase: "FINALE_VINCENTI",
      tabellone: "POSIZIONI_1_4",
      slotTorneoId: null,
    };
    const finalePerdenti = {
      id: "finale-perdenti-1",
      fase: "FINALE_PERDENTI",
      tabellone: "POSIZIONI_1_4",
      slotTorneoId: null,
    };

    elencaPartiteTorneoMock
      .mockResolvedValueOnce(semifinaliComplete) // erroreModificaBloccata
      .mockResolvedValueOnce(semifinaliComplete) // generaFinaliSeCompletate (check semifinali+finaliEsistenti)
      .mockResolvedValueOnce([finaleVincenti]) // assegnaSlotAutomaticamente FINALE_VINCENTI
      .mockResolvedValueOnce([finalePerdenti]); // assegnaSlotAutomaticamente FINALE_PERDENTI

    elencaSlotTorneoLiberiMock.mockImplementation((_edizioneTorneoId: string, fase: string) => {
      if (fase === "FINALE_VINCENTI") return Promise.resolve([{ id: "slot-vincenti" }]);
      if (fase === "FINALE_PERDENTI") return Promise.resolve([{ id: "slot-perdenti" }]);
      return Promise.resolve([]);
    });

    const result = await salvaRisultatoPartitaTorneoAction(
      undefined,
      buildFormData(campiRisultato2a0)
    );

    expect(result).toEqual({ success: true });
    expect(assegnaSlotPartitaTorneoMock).toHaveBeenCalledWith(
      "finale-vincenti-1",
      "categoria-1",
      "slot-vincenti"
    );
    expect(assegnaSlotPartitaTorneoMock).toHaveBeenCalledWith(
      "finale-perdenti-1",
      "categoria-1",
      "slot-perdenti"
    );
    // Review fix (Verification Gap Reviewer): elencaSlotTorneoLiberiMock
    // ignorava deliberatamente il primo argomento (prefisso "_") - nessuna
    // asserzione dimostrava che l'edizioneTorneoId ricevuto fosse quello
    // vero della Categoria (non un valore qualsiasi che facesse comunque
    // compilare/passare il test).
    expect(elencaSlotTorneoLiberiMock).toHaveBeenCalledWith(
      "edizione-1",
      "FINALE_VINCENTI",
      "POSIZIONI_1_4"
    );
    expect(elencaSlotTorneoLiberiMock).toHaveBeenCalledWith(
      "edizione-1",
      "FINALE_PERDENTI",
      "POSIZIONI_1_4"
    );
  });

  // Story 20.21: prenotazione anticipata di uno Slot per una riga precisa
  // del prospetto ipotetico (Categoria + fase/tabellone/ordinale) - deve
  // avere sempre priorita' sul pool generico sopra (spec-20-21 Boundaries
  // "Always": "per ciascuna semifinale/finale si cerca prima uno Slot
  // prenotato per quella riga esatta").
  it("assigns the exact reserved Slot to each of the 2 semifinali of a tabellone when both rows have a reservation (spec-20-21 AC #1)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadreComplete);
    elencaPartiteTorneoMock.mockResolvedValue(partiteGironeComplete);
    creaPartiteTorneoMock.mockResolvedValue({ count: 4 });
    assegnaSlotPartitaTorneoMock.mockResolvedValue({ count: 1 });

    const semi1_1_4 = { id: "semi-1", fase: "SEMIFINALE", tabellone: "POSIZIONI_1_4", slotTorneoId: null };
    const semi2_1_4 = { id: "semi-2", fase: "SEMIFINALE", tabellone: "POSIZIONI_1_4", slotTorneoId: null };
    const semi1_5_8 = { id: "semi-3", fase: "SEMIFINALE", tabellone: "POSIZIONI_5_8", slotTorneoId: null };
    const semi2_5_8 = { id: "semi-4", fase: "SEMIFINALE", tabellone: "POSIZIONI_5_8", slotTorneoId: null };

    elencaPartiteTorneoMock
      .mockResolvedValueOnce(partiteGironeComplete) // classifica di girone
      .mockResolvedValueOnce([semi1_1_4, semi2_1_4]) // assegnaSlotAutomaticamente POSIZIONI_1_4
      .mockResolvedValueOnce([semi1_5_8, semi2_5_8]); // assegnaSlotAutomaticamente POSIZIONI_5_8

    trovaSlotPrenotatoMock.mockImplementation(
      (_categoriaTorneoId: string, fase: string, tabellone: string, ordinale: number | null) => {
        if (fase === "SEMIFINALE" && tabellone === "POSIZIONI_1_4" && ordinale === 1) {
          return Promise.resolve({ id: "slot-riservato-1" });
        }
        if (fase === "SEMIFINALE" && tabellone === "POSIZIONI_1_4" && ordinale === 2) {
          return Promise.resolve({ id: "slot-riservato-2" });
        }
        return Promise.resolve(null);
      }
    );

    const result = await generaTabelloneAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({ success: true });
    expect(assegnaSlotPartitaTorneoMock).toHaveBeenCalledWith(
      "semi-1",
      "categoria-1",
      "slot-riservato-1"
    );
    expect(assegnaSlotPartitaTorneoMock).toHaveBeenCalledWith(
      "semi-2",
      "categoria-1",
      "slot-riservato-2"
    );
    // Nessuna Partita di POSIZIONI_1_4 tocca il pool generico (vuoto di
    // default in questo test) - entrambe le righe sono state gia' risolte
    // per corrispondenza esatta.
    expect(assegnaSlotPartitaTorneoMock).not.toHaveBeenCalledWith(
      "semi-3",
      "categoria-1",
      expect.anything()
    );
    expect(assegnaSlotPartitaTorneoMock).not.toHaveBeenCalledWith(
      "semi-4",
      "categoria-1",
      expect.anything()
    );
    // Review fix (Patch A): entrambe le prenotazioni appena consumate con
    // successo vanno liberate, altrimenti cancellaCategoriaTorneo (guardia
    // "slotPrenotati: none") bloccherebbe questa Categoria per sempre.
    expect(rimuoviPrenotazioneSlotTorneoMock).toHaveBeenCalledWith(
      "slot-riservato-1",
      "edizione-1"
    );
    expect(rimuoviPrenotazioneSlotTorneoMock).toHaveBeenCalledWith(
      "slot-riservato-2",
      "edizione-1"
    );
  });

  it("falls back to the generic pool only for the row without a reservation, while the reserved row still gets its exact Slot (spec-20-21, partial reservation)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadreComplete);
    creaPartiteTorneoMock.mockResolvedValue({ count: 4 });
    assegnaSlotPartitaTorneoMock.mockResolvedValue({ count: 1 });

    const semi1_1_4 = { id: "semi-1", fase: "SEMIFINALE", tabellone: "POSIZIONI_1_4", slotTorneoId: null };
    const semi2_1_4 = { id: "semi-2", fase: "SEMIFINALE", tabellone: "POSIZIONI_1_4", slotTorneoId: null };
    const semi1_5_8 = { id: "semi-3", fase: "SEMIFINALE", tabellone: "POSIZIONI_5_8", slotTorneoId: null };
    const semi2_5_8 = { id: "semi-4", fase: "SEMIFINALE", tabellone: "POSIZIONI_5_8", slotTorneoId: null };

    elencaPartiteTorneoMock
      .mockResolvedValueOnce(partiteGironeComplete) // classifica di girone
      .mockResolvedValueOnce([semi1_1_4, semi2_1_4]) // assegnaSlotAutomaticamente POSIZIONI_1_4
      .mockResolvedValueOnce([semi1_5_8, semi2_5_8]); // assegnaSlotAutomaticamente POSIZIONI_5_8

    // Solo l'ordinale 1 (Semifinale 1) del tabellone 1°-4° ha una
    // prenotazione - l'ordinale 2 ricade quindi sul pool generico.
    trovaSlotPrenotatoMock.mockImplementation(
      (_categoriaTorneoId: string, fase: string, tabellone: string, ordinale: number | null) => {
        if (fase === "SEMIFINALE" && tabellone === "POSIZIONI_1_4" && ordinale === 1) {
          return Promise.resolve({ id: "slot-riservato-1" });
        }
        return Promise.resolve(null);
      }
    );
    elencaSlotTorneoLiberiMock.mockImplementation(
      (_edizioneTorneoId: string, _fase: string, tabellone: string | null) => {
        if (tabellone === "POSIZIONI_1_4") return Promise.resolve([{ id: "slot-generico" }]);
        return Promise.resolve([]);
      }
    );

    const result = await generaTabelloneAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({ success: true });
    expect(assegnaSlotPartitaTorneoMock).toHaveBeenCalledWith(
      "semi-1",
      "categoria-1",
      "slot-riservato-1"
    );
    expect(assegnaSlotPartitaTorneoMock).toHaveBeenCalledWith(
      "semi-2",
      "categoria-1",
      "slot-generico"
    );
    // Review fix (Patch A): la prenotazione consumata con successo va
    // liberata subito, altrimenti cancellaCategoriaTorneo (guardia
    // "slotPrenotati: none") bloccherebbe questa Categoria per sempre.
    expect(rimuoviPrenotazioneSlotTorneoMock).toHaveBeenCalledWith(
      "slot-riservato-1",
      "edizione-1"
    );
    // Nessuna prenotazione da liberare per lo Slot generico - non e' mai
    // stato uno Slot prenotato.
    expect(rimuoviPrenotazioneSlotTorneoMock).not.toHaveBeenCalledWith(
      "slot-generico",
      expect.anything()
    );
  });

  // Review fix (3-layer review, Story 20.21 - Patch C): l'ordinale di
  // ciascuna riga e' la sua posizione nell'array COMPLETO delle Partite di
  // questa fase/tabellone (ordinate per numero), MAI nell'array gia'
  // filtrato per "senza Slot" - qui la prima semifinale (posizione 0,
  // ordinale 1) e' GIA' assegnata quando la funzione gira: se l'ordinale
  // fosse derivato dalla posizione nel filtrato, la seconda semifinale
  // (unico elemento del filtrato, posizione 0) riceverebbe per errore la
  // prenotazione dell'ordinale 1 invece di quella dell'ordinale 2.
  it("derives the ordinale from the full array position, not the already-filtered one, when one row is already assigned (spec-20-21 Patch C)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadreComplete);
    creaPartiteTorneoMock.mockResolvedValue({ count: 4 });
    assegnaSlotPartitaTorneoMock.mockResolvedValue({ count: 1 });

    // semi-1 (ordinale 1) e' GIA' assegnato - solo semi-2 (ordinale 2) va
    // ancora processato.
    const semi1_1_4 = {
      id: "semi-1",
      fase: "SEMIFINALE",
      tabellone: "POSIZIONI_1_4",
      slotTorneoId: "slot-gia-assegnato",
    };
    const semi2_1_4 = { id: "semi-2", fase: "SEMIFINALE", tabellone: "POSIZIONI_1_4", slotTorneoId: null };
    const semi1_5_8 = { id: "semi-3", fase: "SEMIFINALE", tabellone: "POSIZIONI_5_8", slotTorneoId: null };
    const semi2_5_8 = { id: "semi-4", fase: "SEMIFINALE", tabellone: "POSIZIONI_5_8", slotTorneoId: null };

    elencaPartiteTorneoMock
      .mockResolvedValueOnce(partiteGironeComplete) // classifica di girone
      .mockResolvedValueOnce([semi1_1_4, semi2_1_4]) // assegnaSlotAutomaticamente POSIZIONI_1_4
      .mockResolvedValueOnce([semi1_5_8, semi2_5_8]); // assegnaSlotAutomaticamente POSIZIONI_5_8

    trovaSlotPrenotatoMock.mockImplementation(
      (_categoriaTorneoId: string, fase: string, tabellone: string, ordinale: number | null) => {
        if (fase === "SEMIFINALE" && tabellone === "POSIZIONI_1_4" && ordinale === 2) {
          return Promise.resolve({ id: "slot-riservato-2" });
        }
        return Promise.resolve(null);
      }
    );

    const result = await generaTabelloneAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({ success: true });
    // semi-2 e' in posizione 1 dell'array COMPLETO (ordinale 2) - mai in
    // posizione 0 dell'array filtrato (che darebbe ordinale 1 per errore).
    expect(trovaSlotPrenotatoMock).toHaveBeenCalledWith(
      "categoria-1",
      "SEMIFINALE",
      "POSIZIONI_1_4",
      2
    );
    expect(assegnaSlotPartitaTorneoMock).toHaveBeenCalledWith(
      "semi-2",
      "categoria-1",
      "slot-riservato-2"
    );
    // semi-1 era gia' assegnato - mai ritoccato.
    expect(assegnaSlotPartitaTorneoMock).not.toHaveBeenCalledWith(
      "semi-1",
      "categoria-1",
      expect.anything()
    );
  });

  // Review fix (3-layer review, Story 20.21 - Patch D): un errore nella
  // ricerca della corrispondenza esatta per UNA riga non deve interrompere
  // l'elaborazione delle righe restanti ne' il fallback sul pool generico -
  // ogni iterazione fallisce in isolamento (mirror del blocco gia' esistente
  // per il pool generico sotto).
  it("isolates a failure in the exact-match lookup to a single row, falling back to the generic pool for it (spec-20-21 Patch D)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadreComplete);
    creaPartiteTorneoMock.mockResolvedValue({ count: 4 });
    assegnaSlotPartitaTorneoMock.mockResolvedValue({ count: 1 });

    const semi1_1_4 = { id: "semi-1", fase: "SEMIFINALE", tabellone: "POSIZIONI_1_4", slotTorneoId: null };
    const semi2_1_4 = { id: "semi-2", fase: "SEMIFINALE", tabellone: "POSIZIONI_1_4", slotTorneoId: null };
    const semi1_5_8 = { id: "semi-3", fase: "SEMIFINALE", tabellone: "POSIZIONI_5_8", slotTorneoId: null };
    const semi2_5_8 = { id: "semi-4", fase: "SEMIFINALE", tabellone: "POSIZIONI_5_8", slotTorneoId: null };

    elencaPartiteTorneoMock
      .mockResolvedValueOnce(partiteGironeComplete) // classifica di girone
      .mockResolvedValueOnce([semi1_1_4, semi2_1_4]) // assegnaSlotAutomaticamente POSIZIONI_1_4
      .mockResolvedValueOnce([semi1_5_8, semi2_5_8]); // assegnaSlotAutomaticamente POSIZIONI_5_8

    // L'ordinale 1 fallisce (errore transitorio); l'ordinale 2 ha una
    // prenotazione regolare.
    trovaSlotPrenotatoMock.mockImplementation(
      (_categoriaTorneoId: string, fase: string, tabellone: string, ordinale: number | null) => {
        if (fase === "SEMIFINALE" && tabellone === "POSIZIONI_1_4" && ordinale === 1) {
          return Promise.reject(new Error("db down"));
        }
        if (fase === "SEMIFINALE" && tabellone === "POSIZIONI_1_4" && ordinale === 2) {
          return Promise.resolve({ id: "slot-riservato-2" });
        }
        return Promise.resolve(null);
      }
    );
    elencaSlotTorneoLiberiMock.mockImplementation(
      (_edizioneTorneoId: string, _fase: string, tabellone: string | null) => {
        if (tabellone === "POSIZIONI_1_4") return Promise.resolve([{ id: "slot-generico" }]);
        return Promise.resolve([]);
      }
    );

    const result = await generaTabelloneAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({ success: true });
    // La riga con l'errore ricade sul pool generico, invece di restare
    // senza Slot in silenzio o di far fallire l'intera funzione.
    expect(assegnaSlotPartitaTorneoMock).toHaveBeenCalledWith(
      "semi-1",
      "categoria-1",
      "slot-generico"
    );
    // La riga con la prenotazione regolare non e' comunque compromessa
    // dall'errore sull'altra.
    expect(assegnaSlotPartitaTorneoMock).toHaveBeenCalledWith(
      "semi-2",
      "categoria-1",
      "slot-riservato-2"
    );
  });

  // Review fix (Patch D + Patch G, terzo giro di review): assegnaSlotPartitaTorneo
  // puo' risolvere con count 0 (nessuna riga aggiornata) senza lanciare -
  // anche in quel caso la Partita deve ricadere sul pool generico (Patch D)
  // E la prenotazione trovata va comunque liberata (Patch G) - il suo
  // tentativo di consumo e' comunque avvenuto, e questa funzione gira una
  // sola volta al momento della generazione: lasciarla agganciata la
  // bloccherebbe per sempre (stesso rischio che la Patch A voleva chiudere).
  it("falls back to the generic pool AND frees the reservation when the exact-match assignment resolves with count 0 (spec-20-21 Patch D + Patch G)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadreComplete);
    creaPartiteTorneoMock.mockResolvedValue({ count: 4 });

    const semi1_1_4 = { id: "semi-1", fase: "SEMIFINALE", tabellone: "POSIZIONI_1_4", slotTorneoId: null };
    const semi2_1_4 = { id: "semi-2", fase: "SEMIFINALE", tabellone: "POSIZIONI_1_4", slotTorneoId: null };
    const semi1_5_8 = { id: "semi-3", fase: "SEMIFINALE", tabellone: "POSIZIONI_5_8", slotTorneoId: null };
    const semi2_5_8 = { id: "semi-4", fase: "SEMIFINALE", tabellone: "POSIZIONI_5_8", slotTorneoId: null };

    elencaPartiteTorneoMock
      .mockResolvedValueOnce(partiteGironeComplete) // classifica di girone
      .mockResolvedValueOnce([semi1_1_4, semi2_1_4]) // assegnaSlotAutomaticamente POSIZIONI_1_4
      .mockResolvedValueOnce([semi1_5_8, semi2_5_8]); // assegnaSlotAutomaticamente POSIZIONI_5_8

    trovaSlotPrenotatoMock.mockImplementation(
      (_categoriaTorneoId: string, fase: string, tabellone: string, ordinale: number | null) => {
        if (fase === "SEMIFINALE" && tabellone === "POSIZIONI_1_4" && ordinale === 1) {
          return Promise.resolve({ id: "slot-riservato-1" });
        }
        return Promise.resolve(null);
      }
    );
    // La corrispondenza esatta "fallisce silenziosamente" (count 0, es. lo
    // Slot e' stato cancellato nel frattempo) - mai un throw.
    assegnaSlotPartitaTorneoMock.mockImplementation((_id: string, _cat: string, slotId: string) => {
      if (slotId === "slot-riservato-1") return Promise.resolve({ count: 0 });
      return Promise.resolve({ count: 1 });
    });
    elencaSlotTorneoLiberiMock.mockImplementation(
      (_edizioneTorneoId: string, _fase: string, tabellone: string | null) => {
        if (tabellone === "POSIZIONI_1_4") return Promise.resolve([{ id: "slot-generico" }]);
        return Promise.resolve([]);
      }
    );

    const result = await generaTabelloneAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({ success: true });
    expect(assegnaSlotPartitaTorneoMock).toHaveBeenCalledWith(
      "semi-1",
      "categoria-1",
      "slot-generico"
    );
    // Patch G: il tentativo e' comunque avvenuto - la prenotazione trovata
    // va liberata anche se l'assegnazione specifica e' fallita (count 0),
    // altrimenti resterebbe agganciata per sempre.
    expect(rimuoviPrenotazioneSlotTorneoMock).toHaveBeenCalledWith(
      "slot-riservato-1",
      "edizione-1"
    );
  });

  // Review fix (3-layer review, Story 20.21 - Patch G): stesso principio
  // del test sopra, ma per il ramo "eccezione" invece di "count 0" -
  // assegnaSlotPartitaTorneo che LANCIA (non solo che risolve con count 0)
  // non deve impedire la pulizia della prenotazione appena tentata.
  it("frees the reservation even when the exact-match assignment throws (spec-20-21 Patch G)", async () => {
    elencaSquadreTorneoMock.mockResolvedValue(squadreComplete);
    creaPartiteTorneoMock.mockResolvedValue({ count: 4 });

    const semi1_1_4 = { id: "semi-1", fase: "SEMIFINALE", tabellone: "POSIZIONI_1_4", slotTorneoId: null };
    const semi2_1_4 = { id: "semi-2", fase: "SEMIFINALE", tabellone: "POSIZIONI_1_4", slotTorneoId: null };
    const semi1_5_8 = { id: "semi-3", fase: "SEMIFINALE", tabellone: "POSIZIONI_5_8", slotTorneoId: null };
    const semi2_5_8 = { id: "semi-4", fase: "SEMIFINALE", tabellone: "POSIZIONI_5_8", slotTorneoId: null };

    elencaPartiteTorneoMock
      .mockResolvedValueOnce(partiteGironeComplete) // classifica di girone
      .mockResolvedValueOnce([semi1_1_4, semi2_1_4]) // assegnaSlotAutomaticamente POSIZIONI_1_4
      .mockResolvedValueOnce([semi1_5_8, semi2_5_8]); // assegnaSlotAutomaticamente POSIZIONI_5_8

    trovaSlotPrenotatoMock.mockImplementation(
      (_categoriaTorneoId: string, fase: string, tabellone: string, ordinale: number | null) => {
        if (fase === "SEMIFINALE" && tabellone === "POSIZIONI_1_4" && ordinale === 1) {
          return Promise.resolve({ id: "slot-riservato-1" });
        }
        return Promise.resolve(null);
      }
    );
    assegnaSlotPartitaTorneoMock.mockImplementation((_id: string, _cat: string, slotId: string) => {
      if (slotId === "slot-riservato-1") return Promise.reject(new Error("db down"));
      return Promise.resolve({ count: 1 });
    });
    elencaSlotTorneoLiberiMock.mockImplementation(
      (_edizioneTorneoId: string, _fase: string, tabellone: string | null) => {
        if (tabellone === "POSIZIONI_1_4") return Promise.resolve([{ id: "slot-generico" }]);
        return Promise.resolve([]);
      }
    );

    const result = await generaTabelloneAction(
      undefined,
      buildFormData({ categoriaTorneoId: "categoria-1" })
    );

    expect(result).toEqual({ success: true });
    expect(assegnaSlotPartitaTorneoMock).toHaveBeenCalledWith(
      "semi-1",
      "categoria-1",
      "slot-generico"
    );
    expect(rimuoviPrenotazioneSlotTorneoMock).toHaveBeenCalledWith(
      "slot-riservato-1",
      "edizione-1"
    );
  });
});

// Story 5.1 (referto elettronico): caratterizzazione di salvaRisultatoPartitaTorneoAction
// scritta PRIMA di spostare la registrazione del risultato in lib/ - fissa il
// comportamento di oggi che i test sopra non coprivano.
describe("salvaRisultatoPartitaTorneoAction (caratterizzazione, story 5.1)", () => {
  const campi = {
    id: "partita-1",
    categoriaTorneoId: "categoria-1",
    set1Casa: "25",
    set1Ospite: "20",
    set2Casa: "25",
    set2Ospite: "18",
  };

  const erroreInterno = {
    error: { code: "INTERNAL", message: "Impossibile salvare il risultato. Riprova." },
  };

  // partita-1: a1 batte b2 al terzo set; partita-2: a2 (ospite) batte b1 al
  // terzo set dopo aver perso il primo.
  const semifinali = [
    {
      id: "partita-1",
      categoriaTorneoId: "categoria-1",
      squadraCasaId: "a1",
      squadraOspiteId: "b2",
      fase: "SEMIFINALE",
      tabellone: "POSIZIONI_1_4",
      set1Casa: 20,
      set1Ospite: 25,
      set2Casa: 25,
      set2Ospite: 18,
      set3Casa: 15,
      set3Ospite: 12,
    },
    {
      id: "partita-2",
      categoriaTorneoId: "categoria-1",
      squadraCasaId: "b1",
      squadraOspiteId: "a2",
      fase: "SEMIFINALE",
      tabellone: "POSIZIONI_1_4",
      set1Casa: 25,
      set1Ospite: 20,
      set2Casa: 15,
      set2Ospite: 25,
      set3Casa: 10,
      set3Ospite: 15,
    },
  ];

  const finali = [
    {
      id: "finale-vincenti",
      fase: "FINALE_VINCENTI",
      tabellone: "POSIZIONI_1_4",
      slotTorneoId: null,
    },
    {
      id: "finale-perdenti",
      fase: "FINALE_PERDENTI",
      tabellone: "POSIZIONI_1_4",
      slotTorneoId: null,
    },
  ];

  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    aggiornaRisultatoPartitaTorneoMock.mockResolvedValue({ count: 1 });
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  function secondaSemifinale() {
    trovaPartitaTorneoPerIdMock.mockResolvedValue({
      id: "partita-1",
      categoriaTorneoId: "categoria-1",
      fase: "SEMIFINALE",
      tabellone: "POSIZIONI_1_4",
    });
    let create = false;
    elencaPartiteTorneoMock.mockImplementation(async () =>
      create ? [...semifinali, ...finali] : semifinali
    );
    creaPartiteTorneoMock.mockImplementation(async () => {
      create = true;
      return { count: 2 };
    });
    assegnaSlotPartitaTorneoMock.mockResolvedValue({ count: 1 });
  }

  function slotLiberiPerFase() {
    elencaSlotTorneoLiberiMock.mockImplementation(async (_edizione: string, fase: string) =>
      fase === "FINALE_VINCENTI" ? [{ id: "slot-v" }] : [{ id: "slot-p" }]
    );
  }

  const salva = () => salvaRisultatoPartitaTorneoAction(undefined, buildFormData(campi));

  it("does not read nor write anything when the third set is missing on a 1-1", async () => {
    const result = await salvaRisultatoPartitaTorneoAction(
      undefined,
      buildFormData({ ...campi, set2Casa: "18", set2Ospite: "25" })
    );

    expect(result).toEqual({
      error: {
        code: "VALIDATION",
        message:
          "Il punteggio inserito non è coerente con il regolamento (al meglio dei 3 set).",
      },
    });
    expect(trovaCategoriaTorneoPerIdMock).not.toHaveBeenCalled();
    expect(aggiornaRisultatoPartitaTorneoMock).not.toHaveBeenCalled();
  });

  it("stops before reading the Partita when the Categoria does not exist", async () => {
    trovaCategoriaTorneoPerIdMock.mockResolvedValue(null);

    const result = await salva();

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Categoria non trovata." },
    });
    expect(trovaPartitaTorneoPerIdMock).not.toHaveBeenCalled();
    expect(aggiornaRisultatoPartitaTorneoMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("reports the Incontro not found, without finali nor revalidation, when no row is updated", async () => {
    trovaPartitaTorneoPerIdMock.mockResolvedValue(null);
    aggiornaRisultatoPartitaTorneoMock.mockResolvedValue({ count: 0 });

    const result = await salva();

    expect(result).toEqual({
      error: { code: "VALIDATION", message: "Incontro non trovato in questa Categoria." },
    });
    expect(elencaPartiteTorneoMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("turns a failing read into INTERNAL and logs it", async () => {
    const errore = new Error("db down");
    trovaCategoriaTorneoPerIdMock.mockRejectedValue(errore);

    const result = await salva();

    expect(result).toEqual(erroreInterno);
    expect(consoleErrorSpy).toHaveBeenCalledWith(errore);
  });

  it("derives winners and losers of semifinali decided at the third set", async () => {
    secondaSemifinale();

    await salva();

    expect(creaPartiteTorneoMock).toHaveBeenCalledWith([
      expect.objectContaining({
        fase: "FINALE_VINCENTI",
        squadraCasaId: "a1",
        squadraOspiteId: "a2",
      }),
      expect.objectContaining({
        fase: "FINALE_PERDENTI",
        squadraCasaId: "b2",
        squadraOspiteId: "b1",
      }),
    ]);
  });

  it("assigns a free Slot to each of the finali just created", async () => {
    secondaSemifinale();
    slotLiberiPerFase();

    const result = await salva();

    expect(result).toEqual({ success: true });
    expect(elencaSlotTorneoLiberiMock.mock.calls).toEqual([
      ["edizione-1", "FINALE_VINCENTI", "POSIZIONI_1_4"],
      ["edizione-1", "FINALE_PERDENTI", "POSIZIONI_1_4"],
    ]);
    expect(assegnaSlotPartitaTorneoMock.mock.calls).toEqual([
      ["finale-vincenti", "categoria-1", "slot-v"],
      ["finale-perdenti", "categoria-1", "slot-p"],
    ]);
  });

  it("assigns the reserved Slot to a finale and releases the reservation", async () => {
    secondaSemifinale();
    trovaSlotPrenotatoMock.mockImplementation(async (_categoria: string, fase: string) =>
      fase === "FINALE_VINCENTI" ? { id: "slot-riservato" } : null
    );

    const result = await salva();

    expect(result).toEqual({ success: true });
    expect(trovaSlotPrenotatoMock).toHaveBeenCalledWith(
      "categoria-1",
      "FINALE_VINCENTI",
      "POSIZIONI_1_4",
      null
    );
    expect(assegnaSlotPartitaTorneoMock.mock.calls).toEqual([
      ["finale-vincenti", "categoria-1", "slot-riservato"],
    ]);
    expect(rimuoviPrenotazioneSlotTorneoMock).toHaveBeenCalledWith("slot-riservato", "edizione-1");
  });

  it("creates the finali without Slot, still succeeding, when no Slot is free", async () => {
    secondaSemifinale();

    const result = await salva();

    expect(result).toEqual({ success: true });
    expect(creaPartiteTorneoMock).toHaveBeenCalled();
    expect(assegnaSlotPartitaTorneoMock).not.toHaveBeenCalled();
  });

  it.each([
    ["reading the reservation", trovaSlotPrenotatoMock],
    ["reading the free Slots", elencaSlotTorneoLiberiMock],
    ["writing the Slot", assegnaSlotPartitaTorneoMock],
  ])("only logs a failure while %s and still succeeds", async (_descrizione, mock) => {
    secondaSemifinale();
    slotLiberiPerFase();
    const errore = new Error("slot down");
    mock.mockRejectedValue(errore);

    const result = await salva();

    expect(result).toEqual({ success: true });
    expect(consoleErrorSpy).toHaveBeenCalledWith(errore);
    expect(revalidatePathMock).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["a generic error", new Error("db down")],
    [
      "a collision on the numero constraint",
      Object.assign(new Error("Unique constraint failed"), {
        code: "P2002",
        meta: { target: ["edizioneTorneoId", "numero"] },
      }),
    ],
  ])(
    "keeps the saved result but returns INTERNAL, without revalidating, on %s creating the finali",
    async (_descrizione, errore) => {
      secondaSemifinale();
      creaPartiteTorneoMock.mockRejectedValue(errore);

      const result = await salva();

      expect(result).toEqual(erroreInterno);
      expect(aggiornaRisultatoPartitaTorneoMock).toHaveBeenCalledTimes(1);
      expect(consoleErrorSpy).toHaveBeenCalledWith(errore);
      expect(revalidatePathMock).not.toHaveBeenCalled();
      expect(assegnaSlotPartitaTorneoMock).not.toHaveBeenCalled();
    }
  );
});
