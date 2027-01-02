"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import {
  LUNGHEZZE_MAX,
  SQUADRE_MAX_PER_RICHIESTA,
  type CategoriaModulo,
} from "@/lib/iscrizioni-torneo-regole";
import { inviaIscrizioneAction, type IscrizioneState } from "./actions";
import styles from "./iscrizione.module.css";

// Errore di rete: si resta sul modulo, con i dati scritti.
async function invia(precedente: IscrizioneState, formData: FormData): Promise<IscrizioneState> {
  try {
    return await inviaIscrizioneAction(precedente, formData);
  } catch {
    return { error: { code: "RETE", message: "Invio non riuscito. Controlla la connessione e riprova." } };
  }
}

type Squadra = { chiave: number; categoria: string; nome: string };

export function ModuloIscrizione({
  categorie,
  chiaveInvio,
  apertoAlle,
  informativa,
}: {
  categorie: CategoriaModulo[];
  chiaveInvio: string;
  apertoAlle: number;
  informativa: string | null;
}) {
  const [state, formAction, pending] = useActionState(invia, undefined);
  // Fissati al primo caricamento: un aggiornamento della pagina non li cambia.
  const [invio] = useState({ chiaveInvio, apertoAlle });
  const [campi, setCampi] = useState({
    societa: "",
    referenteNome: "",
    referenteEmail: "",
    referenteTelefono: "",
    note: "",
    campoControllo: "",
  });
  const [privacy, setPrivacy] = useState(false);
  const [squadre, setSquadre] = useState<Squadra[]>([{ chiave: 0, categoria: "", nome: "" }]);
  const nessunPosto = !categorie.some((c) => c.stato === "libera");

  if (state && "success" in state) {
    return (
      <section className={styles.esito} role="status">
        <h3>Richiesta ricevuta</h3>
        <p>
          <strong>L&apos;iscrizione non è ancora confermata.</strong>{" "}
          L&apos;organizzazione controlla la
          richiesta e ricontatta il referente.
        </p>
        <p>
          Codice della richiesta: <strong className={styles.codice}>{state.codice}</strong>
        </p>
        <p>Annota il codice: non riceverai un&apos;email automatica.</p>
      </section>
    );
  }

  // Invio a mano: con la sola "action" React svuota il modulo dopo la risposta.
  function alInvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formData = new FormData(evento.currentTarget);
    startTransition(() => formAction(formData));
  }

  const scrivi = (nome: keyof typeof campi) => ({
    name: nome,
    value: campi[nome],
    onChange: (e: { target: { value: string } }) => setCampi((c) => ({ ...c, [nome]: e.target.value })),
  });

  function modificaSquadra(chiave: number, modifica: Partial<Squadra>) {
    setSquadre((elenco) => elenco.map((s) => (s.chiave === chiave ? { ...s, ...modifica } : s)));
  }

  return (
    <form action={formAction} onSubmit={alInvio} className={styles.modulo}>
      <input type="hidden" name="chiaveInvio" value={invio.chiaveInvio} />
      <input type="hidden" name="apertoAlle" value={invio.apertoAlle} />
      <div className={styles.esca} aria-hidden="true">
        <label htmlFor="campoControllo">Lascia vuoto questo campo</label>
        <input id="campoControllo" type="text" tabIndex={-1} autoComplete="off" {...scrivi("campoControllo")} />
      </div>

      <label className={styles.campo}>
        Società
        <input type="text" required maxLength={LUNGHEZZE_MAX.societa} autoComplete="organization" {...scrivi("societa")} />
      </label>

      <fieldset className={styles.gruppo}>
        <legend>Referente</legend>
        <label className={styles.campo}>
          Nome e cognome
          <input type="text" required maxLength={LUNGHEZZE_MAX.referenteNome} autoComplete="name" {...scrivi("referenteNome")} />
        </label>
        <label className={styles.campo}>
          Email
          <input type="email" required maxLength={LUNGHEZZE_MAX.email} autoComplete="email" {...scrivi("referenteEmail")} />
        </label>
        <label className={styles.campo}>
          Telefono
          <input type="tel" required maxLength={LUNGHEZZE_MAX.telefono} autoComplete="tel" {...scrivi("referenteTelefono")} />
        </label>
      </fieldset>

      {nessunPosto && (
        <p className={styles.errore}>Al momento non ci sono posti disponibili in nessuna categoria.</p>
      )}

      {squadre.map((squadra, i) => (
        <fieldset key={squadra.chiave} className={styles.gruppo}>
          <legend>Squadra {i + 1}</legend>
          <label className={styles.campo}>
            Categoria
            <select
              name={`squadraCategoria${i}`}
              required
              value={squadra.categoria}
              onChange={(e) => modificaSquadra(squadra.chiave, { categoria: e.target.value })}
            >
              <option value="">Scegli…</option>
              {categorie.map((c) => (
                <option key={c.id} value={c.id} disabled={c.stato !== "libera"}>
                  {c.nome}
                  {c.stato === "esaurita" ? " — posti esauriti" : ""}
                  {c.stato === "chiusa" ? " — iscrizioni chiuse" : ""}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.campo}>
            Nome della squadra
            <input
              type="text"
              name={`squadraNome${i}`}
              required
              maxLength={LUNGHEZZE_MAX.nomeSquadra}
              value={squadra.nome}
              onChange={(e) => modificaSquadra(squadra.chiave, { nome: e.target.value })}
            />
          </label>
          {squadre.length > 1 && (
            <button
              type="button"
              className={styles.bottoneSecondario}
              onClick={() => setSquadre((elenco) => elenco.filter((s) => s.chiave !== squadra.chiave))}
            >
              Togli la squadra {i + 1}
            </button>
          )}
        </fieldset>
      ))}
      {squadre.length < SQUADRE_MAX_PER_RICHIESTA && (
        <button
          type="button"
          className={styles.bottoneSecondario}
          onClick={() =>
            setSquadre((elenco) => [
              ...elenco,
              { chiave: Math.max(...elenco.map((s) => s.chiave)) + 1, categoria: "", nome: "" },
            ])
          }
        >
          Aggiungi un&apos;altra squadra
        </button>
      )}

      <label className={styles.campo}>
        Note (facoltative)
        <textarea rows={4} maxLength={LUNGHEZZE_MAX.note} {...scrivi("note")} />
        <span className={styles.aiuto}>Non scrivere nomi o dati delle atlete.</span>
      </label>

      {/* Testo semplice: React non interpreta HTML, gli a capo li tiene il CSS. */}
      <p className={informativa ? styles.informativa : styles.aiuto}>
        {informativa ??
          "Privacy: i dati del referente servono solo a gestire l'iscrizione al Torneo e li vede l'organizzazione, che non li usa per altro. Puoi chiedere all'organizzazione di correggerli o cancellarli."}
      </p>
      <label className={styles.spunta}>
        <input type="checkbox" name="privacy" required checked={privacy} onChange={(e) => setPrivacy(e.target.checked)} />
        Ho letto l&apos;informativa sulla privacy
      </label>

      {state && "error" in state && (
        <p role="alert" className={styles.errore}>
          {state.error.message}
        </p>
      )}
      <button type="submit" className={styles.bottone} disabled={pending || nessunPosto}>
        {pending ? "Invio in corso…" : "Invia la richiesta"}
      </button>
    </form>
  );
}
