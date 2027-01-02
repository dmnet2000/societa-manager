// Epic 29: regole pure delle iscrizioni al Torneo (nessun accesso al DB, usate
// da server e browser). "adesso" e' sempre passato dal chiamante.

export const SQUADRE_MAX_PER_RICHIESTA = 6;
export const RICHIESTE_MAX_ORA_PER_EMAIL = 5;
export const RICHIESTE_IN_ATTESA_MAX_PER_EDIZIONE = 300;
export const TEMPO_MINIMO_COMPILAZIONE_MS = 5000;
export const TESTO_ISCRIZIONE_MAX = 2000;
export const INFORMATIVA_PRIVACY_MAX = 5000;
export const ELIMINA_MAX_PER_VOLTA = 100;

export const LUNGHEZZE_MAX = {
  societa: 100,
  referenteNome: 100,
  email: 254,
  telefono: 30,
  nomeSquadra: 60,
  note: 1000,
} as const;

const FUSO = "Europe/Rome";

// ---------------------------------------------------------------------------
// Date

const formatoRoma = new Intl.DateTimeFormat("en-GB", {
  timeZone: FUSO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Data in ora italiana nel formato di <input type="datetime-local">. */
export function inOraItaliana(data: Date): string {
  const parti = Object.fromEntries(formatoRoma.formatToParts(data).map((p) => [p.type, p.value]));
  return `${parti.year}-${parti.month}-${parti.day}T${parti.hour}:${parti.minute}`;
}

/**
 * "2027-05-31T23:59" inteso come ora italiana -> istante. null se il testo non
 * e' una data valida, compresa l'ora saltata dal passaggio all'ora legale.
 * L'ora ripetuta di ottobre vale la prima volta.
 */
export function daOraItaliana(testo: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(testo);
  if (!m) return null;
  const [anno, mese, giorno, ora, minuto] = m.slice(1).map(Number);
  if (anno < 2000 || anno > 2100) return null;
  const comeUtc = Date.UTC(anno, mese - 1, giorno, ora, minuto);
  // L'Italia e' a UTC+2 (ora legale) o UTC+1.
  for (const scarto of [2, 1]) {
    const candidata = new Date(comeUtc - scarto * 3_600_000);
    if (inOraItaliana(candidata) === testo) return candidata;
  }
  return null;
}

export function formattaDataOra(data: Date): string {
  return new Intl.DateTimeFormat("it-IT", {
    timeZone: FUSO,
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(data);
}

export function iscrizioniAperte(
  edizione: { iscrizioniAperte: boolean; chiusuraIscrizioni: Date | null },
  adesso: Date
): boolean {
  if (!edizione.iscrizioniAperte) return false;
  return edizione.chiusuraIscrizioni === null || edizione.chiusuraIscrizioni > adesso;
}

// ---------------------------------------------------------------------------
// Validazione

const EMAIL = /^[^\s@<>(),;:"\\[\]]+@[^\s@<>(),;:"\\[\]]+\.[^\s@<>(),;:"\\[\]]{2,}$/;

export function emailValida(email: string): boolean {
  return email.length <= LUNGHEZZE_MAX.email && EMAIL.test(email);
}

/** Campo di testo di un FormData: "" se assente o non testuale (es. un file). */
function testo(formData: FormData, nome: string): string {
  const valore = formData.get(nome);
  return typeof valore === "string" ? valore : "";
}

/** Una riga sola: spazi compattati. */
function riga(formData: FormData, nome: string): string {
  return testo(formData, nome).replace(/\s+/g, " ").trim();
}

// Caratteri di controllo (il NUL fa fallire il database). Restano \t \n \r.
const CONTROLLO = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

export type DatiApertura = {
  iscrizioniAperte: boolean;
  chiusuraIscrizioni: Date | null;
  testoIscrizione: string | null;
  emailIscrizioni: string | null;
  informativaPrivacy: string | null;
};

export function validaApertura(
  formData: FormData,
  adesso: Date
): { dati: DatiApertura } | { errore: string } {
  const aperte = testo(formData, "iscrizioniAperte") === "on";
  const chiusuraTesto = testo(formData, "chiusura").trim();
  const informativo = testo(formData, "testoIscrizione").replace(/\r\n/g, "\n").trim();
  const email = testo(formData, "emailIscrizioni").trim();
  const informativa = testo(formData, "informativaPrivacy").replace(/\r\n/g, "\n").trim();

  let chiusura: Date | null = null;
  if (chiusuraTesto) {
    chiusura = daOraItaliana(chiusuraTesto);
    if (!chiusura) {
      return {
        errore:
          "Data di chiusura non valida (attenzione: nella notte in cui scatta l'ora legale le 2 non esistono).",
      };
    }
  }
  if (informativo.length > TESTO_ISCRIZIONE_MAX) {
    return { errore: `Il testo informativo non può superare i ${TESTO_ISCRIZIONE_MAX} caratteri.` };
  }
  if (CONTROLLO.test(informativo)) {
    return { errore: "Il testo informativo contiene caratteri non validi." };
  }
  if (informativa.length > INFORMATIVA_PRIVACY_MAX) {
    return {
      errore: `L'informativa sulla privacy non può superare i ${INFORMATIVA_PRIVACY_MAX} caratteri.`,
    };
  }
  if (CONTROLLO.test(informativa)) {
    return { errore: "L'informativa sulla privacy contiene caratteri non validi." };
  }
  if (email && !emailValida(email)) {
    return { errore: "L'email per gli avvisi non è valida." };
  }
  if (aperte && chiusura && chiusura <= adesso) {
    return {
      errore:
        "La data di chiusura è già passata: scegline una futura, lasciala vuota oppure tieni le iscrizioni chiuse.",
    };
  }
  return {
    dati: {
      iscrizioniAperte: aperte,
      chiusuraIscrizioni: chiusura,
      testoIscrizione: informativo || null,
      emailIscrizioni: email || null,
      informativaPrivacy: informativa || null,
    },
  };
}

export type CategoriaModulo = {
  id: string;
  nome: string;
  stato: "libera" | "esaurita" | "chiusa";
};

/** "chiusa" = calendario gia' generato; "esaurita" = posti finiti. */
export function statoCategoria(categoria: {
  numeroMassimoSquadre: number;
  squadreIscritte: number;
  partite: number;
}): CategoriaModulo["stato"] {
  if (categoria.partite > 0) return "chiusa";
  if (categoria.squadreIscritte >= categoria.numeroMassimoSquadre) return "esaurita";
  return "libera";
}

export type RichiestaIscrizione = {
  societa: string;
  referenteNome: string;
  referenteEmail: string;
  referenteTelefono: string;
  note: string | null;
  squadre: { categoriaTorneoId: string; nome: string }[];
};

/**
 * Controlla il contenuto del modulo pubblico (input ostile). Le categorie
 * ammesse si controllano a parte con controllaCategorie.
 */
export function validaModulo(
  formData: FormData
): { dati: RichiestaIscrizione } | { errore: string } {
  const societa = riga(formData, "societa");
  const referenteNome = riga(formData, "referenteNome");
  const referenteEmail = riga(formData, "referenteEmail").toLowerCase();
  const referenteTelefono = riga(formData, "referenteTelefono");
  const note = testo(formData, "note").replace(/\r\n/g, "\n").trim();

  if (!societa) return { errore: "Scrivi il nome della società." };
  if (societa.length > LUNGHEZZE_MAX.societa) {
    return { errore: `Il nome della società è troppo lungo (massimo ${LUNGHEZZE_MAX.societa}).` };
  }
  if (!referenteNome) return { errore: "Scrivi nome e cognome del referente." };
  if (referenteNome.length > LUNGHEZZE_MAX.referenteNome) {
    return { errore: `Il nome del referente è troppo lungo (massimo ${LUNGHEZZE_MAX.referenteNome}).` };
  }
  if (!emailValida(referenteEmail)) return { errore: "Scrivi un indirizzo email valido." };
  const cifre = referenteTelefono.replace(/\D/g, "").length;
  if (
    referenteTelefono.length > LUNGHEZZE_MAX.telefono ||
    !/^\+?[0-9 ()./-]+$/.test(referenteTelefono) ||
    cifre < 6
  ) {
    return { errore: "Scrivi un numero di telefono valido." };
  }
  if (note.length > LUNGHEZZE_MAX.note) {
    return { errore: `Le note sono troppo lunghe (massimo ${LUNGHEZZE_MAX.note} caratteri).` };
  }
  if ([societa, referenteNome, referenteEmail, note].some((v) => CONTROLLO.test(v))) {
    return { errore: "Il testo contiene caratteri non validi." };
  }

  // Campi numerati: squadraCategoria0, squadraNome0, ...
  if (
    formData.has(`squadraNome${SQUADRE_MAX_PER_RICHIESTA}`) ||
    formData.has(`squadraCategoria${SQUADRE_MAX_PER_RICHIESTA}`)
  ) {
    return { errore: `Puoi iscrivere al massimo ${SQUADRE_MAX_PER_RICHIESTA} squadre per richiesta.` };
  }
  const squadre: RichiestaIscrizione["squadre"] = [];
  const viste = new Set<string>();
  for (let i = 0; i < SQUADRE_MAX_PER_RICHIESTA; i++) {
    if (!formData.has(`squadraNome${i}`) && !formData.has(`squadraCategoria${i}`)) continue;
    const categoriaTorneoId = testo(formData, `squadraCategoria${i}`);
    const nome = riga(formData, `squadraNome${i}`);
    const numero = squadre.length + 1;
    if (!categoriaTorneoId || categoriaTorneoId.length > 100) {
      return { errore: `Squadra ${numero}: scegli la categoria.` };
    }
    if (!nome) return { errore: `Squadra ${numero}: scrivi il nome della squadra.` };
    if (nome.length > LUNGHEZZE_MAX.nomeSquadra) {
      return { errore: `Squadra ${numero}: il nome è troppo lungo (massimo ${LUNGHEZZE_MAX.nomeSquadra}).` };
    }
    if (CONTROLLO.test(nome)) return { errore: `Squadra ${numero}: il nome contiene caratteri non validi.` };
    const chiave = JSON.stringify([categoriaTorneoId, nome.toLocaleLowerCase("it-IT")]);
    if (viste.has(chiave)) {
      return { errore: `Hai scritto due volte la squadra «${nome}» nella stessa categoria.` };
    }
    viste.add(chiave);
    squadre.push({ categoriaTorneoId, nome });
  }
  if (squadre.length === 0) return { errore: "Inserisci almeno una squadra." };

  if (testo(formData, "privacy") !== "on") {
    return { errore: "Per inviare la richiesta devi confermare di aver letto l'informativa sulla privacy." };
  }

  return {
    dati: { societa, referenteNome, referenteEmail, referenteTelefono, note: note || null, squadre },
  };
}

/** Ogni squadra deve stare in una categoria libera dell'Edizione aperta. */
export function controllaCategorie(
  squadre: RichiestaIscrizione["squadre"],
  categorie: CategoriaModulo[]
): string | null {
  for (const squadra of squadre) {
    const categoria = categorie.find((c) => c.id === squadra.categoriaTorneoId);
    if (!categoria) return "Una delle categorie scelte non è disponibile: ricarica la pagina.";
    if (categoria.stato === "esaurita") return `Posti esauriti per la categoria «${categoria.nome}».`;
    if (categoria.stato === "chiusa") return `Iscrizioni chiuse per la categoria «${categoria.nome}».`;
  }
  return null;
}

export function compilatoTroppoInFretta(apertoAlle: number, adesso: Date): boolean {
  return !Number.isFinite(apertoAlle) || adesso.getTime() - apertoAlle < TEMPO_MINIMO_COMPILAZIONE_MS;
}

// Senza 0/O e 1/I. 32 simboli: nessuna distorsione con byte % 32.
const ALFABETO_CODICE = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function nuovoCodice(): string {
  return Array.from(
    crypto.getRandomValues(new Uint8Array(8)),
    (b) => ALFABETO_CODICE[b % ALFABETO_CODICE.length]
  ).join("");
}

// ---------------------------------------------------------------------------
// Stato

export type StatoIscrizione = "IN_ATTESA" | "CONFERMATA" | "RIFIUTATA";

type SquadraConStato = { stato: StatoIscrizione; squadraTorneoId: string | null };

/** Da decidere: in attesa, oppure confermata ma poi cancellata dal torneo. */
export function squadraDaDecidere(squadra: SquadraConStato): boolean {
  return squadra.stato === "IN_ATTESA" || (squadra.stato === "CONFERMATA" && !squadra.squadraTorneoId);
}

export function statoRichiesta(squadre: SquadraConStato[]): StatoIscrizione {
  if (squadre.some(squadraDaDecidere)) return "IN_ATTESA";
  return squadre.some((s) => s.stato === "CONFERMATA") ? "CONFERMATA" : "RIFIUTATA";
}

// ---------------------------------------------------------------------------
// Log

/** Per i log: tipo e codice dell'errore, mai il messaggio (puo' avere dati). */
export function descriviErrore(err: unknown): string {
  if (!(typeof err === "object" && err !== null)) return "errore";
  const { name, code } = err as { name?: unknown; code?: unknown };
  return [typeof name === "string" ? name : "errore", typeof code === "string" ? code : ""]
    .join(" ")
    .trim();
}
