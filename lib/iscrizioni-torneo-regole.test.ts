import { describe, expect, it } from "vitest";
import {
  compilatoTroppoInFretta,
  controllaCategorie,
  daOraItaliana,
  inOraItaliana,
  iscrizioniAperte,
  nuovoCodice,
  statoCategoria,
  statoRichiesta,
  validaApertura,
  validaModulo,
} from "./iscrizioni-torneo-regole";

const ADESSO = new Date("2027-01-02T10:00:00Z");

function modulo(campi: Record<string, string> = {}): FormData {
  const formData = new FormData();
  const base = {
    societa: "Volley Prova",
    referenteNome: "Maria Rossi",
    referenteEmail: "Maria@Esempio.it",
    referenteTelefono: "+39 333 1234567",
    squadraCategoria0: "cat-1",
    squadraNome0: "Prova Rossa",
    privacy: "on",
    ...campi,
  };
  for (const [k, v] of Object.entries(base)) formData.set(k, v);
  return formData;
}

const errore = (r: object) => ("errore" in r ? (r as { errore: string }).errore : null);

describe("ora italiana", () => {
  it("usa UTC+1 d'inverno e UTC+2 d'estate", () => {
    expect(daOraItaliana("2027-01-15T18:00")?.toISOString()).toBe("2027-01-15T17:00:00.000Z");
    expect(daOraItaliana("2027-07-15T18:00")?.toISOString()).toBe("2027-07-15T16:00:00.000Z");
  });

  it("rifiuta l'ora saltata di marzo e date inesistenti", () => {
    expect(daOraItaliana("2027-03-28T02:30")).toBeNull();
    expect(daOraItaliana("2027-02-30T10:00")).toBeNull();
    expect(daOraItaliana("domani")).toBeNull();
  });

  it("per l'ora ripetuta di ottobre prende la prima", () => {
    expect(daOraItaliana("2027-10-31T02:30")?.toISOString()).toBe("2027-10-31T00:30:00.000Z");
  });

  it("torna al testo di partenza", () => {
    expect(inOraItaliana(daOraItaliana("2027-05-31T00:00")!)).toBe("2027-05-31T00:00");
  });
});

describe("iscrizioniAperte", () => {
  it("richiede flag attivo e chiusura assente o futura", () => {
    const futura = new Date(ADESSO.getTime() + 1000);
    expect(iscrizioniAperte({ iscrizioniAperte: true, chiusuraIscrizioni: null }, ADESSO)).toBe(true);
    expect(iscrizioniAperte({ iscrizioniAperte: true, chiusuraIscrizioni: futura }, ADESSO)).toBe(true);
    expect(iscrizioniAperte({ iscrizioniAperte: true, chiusuraIscrizioni: ADESSO }, ADESSO)).toBe(false);
    expect(iscrizioniAperte({ iscrizioniAperte: false, chiusuraIscrizioni: futura }, ADESSO)).toBe(false);
  });
});

describe("validaApertura", () => {
  const apertura = (campi: Record<string, string>) => {
    const formData = new FormData();
    for (const [k, v] of Object.entries(campi)) formData.set(k, v);
    return validaApertura(formData, ADESSO);
  };

  it("rifiuta l'apertura con chiusura passata, ma non da chiuse", () => {
    const chiusura = "2026-12-31T12:00";
    expect(errore(apertura({ iscrizioniAperte: "on", chiusura }))).toContain("già passata");
    expect(errore(apertura({ chiusura }))).toBeNull();
  });

  it("valida email e lunghezza del testo", () => {
    expect(errore(apertura({ emailIscrizioni: "no" }))).toContain("email");
    expect(errore(apertura({ testoIscrizione: "a".repeat(2001) }))).toContain("2000");
    expect(errore(apertura({ informativaPrivacy: "a".repeat(5001) }))).toContain("5000");
    expect(apertura({ informativaPrivacy: "Titolare: X\r\n<b>no</b>" })).toMatchObject({
      dati: { informativaPrivacy: "Titolare: X\n<b>no</b>" },
    });
    expect(apertura({ iscrizioniAperte: "on" })).toEqual({
      dati: {
        iscrizioniAperte: true,
        chiusuraIscrizioni: null,
        testoIscrizione: null,
        emailIscrizioni: null,
        informativaPrivacy: null,
      },
    });
  });
});

describe("validaModulo", () => {
  it("accetta un modulo completo e normalizza", () => {
    const risultato = validaModulo(modulo({ societa: "  Volley   Prova " }));
    expect(risultato).toMatchObject({
      dati: {
        societa: "Volley Prova",
        referenteEmail: "maria@esempio.it",
        note: null,
        squadre: [{ categoriaTorneoId: "cat-1", nome: "Prova Rossa" }],
      },
    });
  });

  it.each<Record<string, string>>([
    { societa: "" },
    { societa: "a".repeat(101) },
    { referenteNome: " " },
    { referenteEmail: "a@b" },
    { referenteEmail: "a@b.it,c@d.it" },
    { referenteTelefono: "chiamami" },
    { note: "a".repeat(1001) },
    { note: "a\u0000b" },
    { squadraNome0: "" },
    { squadraNome0: "a".repeat(61) },
    { squadraCategoria0: "" },
    { privacy: "" },
    { squadraNome6: "Settima" },
  ])("rifiuta %o", (campi) => {
    expect(errore(validaModulo(modulo(campi)))).not.toBeNull();
  });

  it("rifiuta un file al posto di un testo", () => {
    const formData = modulo();
    formData.set("societa", new Blob(["x"]), "x.txt");
    expect(errore(validaModulo(formData))).not.toBeNull();
  });

  it("rifiuta nessuna squadra e squadre doppie, non lo stesso nome in due categorie", () => {
    const senza = modulo();
    senza.delete("squadraNome0");
    senza.delete("squadraCategoria0");
    expect(errore(validaModulo(senza))).toContain("almeno una squadra");
    const doppia = { squadraCategoria1: "cat-1", squadraNome1: "prova  rossa" };
    expect(errore(validaModulo(modulo(doppia)))).toContain("due volte");
    expect(errore(validaModulo(modulo({ ...doppia, squadraCategoria1: "cat-2" })))).toBeNull();
  });
});

describe("categorie", () => {
  it("calcola lo stato", () => {
    const base = { numeroMassimoSquadre: 4, squadreIscritte: 3, partite: 0 };
    expect(statoCategoria(base)).toBe("libera");
    expect(statoCategoria({ ...base, squadreIscritte: 4 })).toBe("esaurita");
    expect(statoCategoria({ ...base, partite: 1 })).toBe("chiusa");
  });

  it("accetta solo categorie libere di quella Edizione", () => {
    const categorie = [
      { id: "a", nome: "U14", stato: "libera" as const },
      { id: "b", nome: "U16", stato: "esaurita" as const },
      { id: "c", nome: "U18", stato: "chiusa" as const },
    ];
    const con = (categoriaTorneoId: string) =>
      controllaCategorie([{ categoriaTorneoId, nome: "x" }], categorie);
    expect(con("a")).toBeNull();
    expect(con("b")).toContain("Posti esauriti");
    expect(con("c")).toContain("chiuse");
    expect(con("di-un-altra-edizione")).toContain("non è disponibile");
  });
});

describe("anti-abuso e stato", () => {
  it("tempo minimo", () => {
    const ora = ADESSO.getTime();
    expect(compilatoTroppoInFretta(ora - 1000, ADESSO)).toBe(true);
    expect(compilatoTroppoInFretta(Number.NaN, ADESSO)).toBe(true);
    expect(compilatoTroppoInFretta(ora - 60_000, ADESSO)).toBe(false);
  });

  it("codice di 8 caratteri leggibili", () => {
    expect(nuovoCodice()).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
  });

  it("stato della richiesta dalle squadre", () => {
    const s = (stato: "IN_ATTESA" | "CONFERMATA" | "RIFIUTATA", id: string | null = null) => ({
      stato,
      squadraTorneoId: id,
    });
    expect(statoRichiesta([s("CONFERMATA", "1"), s("IN_ATTESA")])).toBe("IN_ATTESA");
    expect(statoRichiesta([s("CONFERMATA", "1"), s("RIFIUTATA")])).toBe("CONFERMATA");
    expect(statoRichiesta([s("RIFIUTATA")])).toBe("RIFIUTATA");
    expect(statoRichiesta([s("CONFERMATA", null)])).toBe("IN_ATTESA");
  });
});
