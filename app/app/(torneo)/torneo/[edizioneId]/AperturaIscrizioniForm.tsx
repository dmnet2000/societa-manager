"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { salvaAperturaIscrizioniAction } from "../iscrizioni-actions";
import { INFORMATIVA_PRIVACY_MAX, TESTO_ISCRIZIONE_MAX } from "@/lib/iscrizioni-torneo-regole";
import styles from "../torneo.module.css";

// Epic 29: apertura delle iscrizioni (solo ADMIN, ricontrollato nell'azione).
export function AperturaIscrizioniForm({
  edizioneTorneoId,
  iniziale,
}: {
  edizioneTorneoId: string;
  iniziale: { aperte: boolean; chiusura: string; testo: string; email: string; privacy: string };
}) {
  const [state, formAction, pending] = useActionState(salvaAperturaIscrizioniAction, undefined);
  const [valori, setValori] = useState(iniziale);

  // Invio a mano: con la sola "action" React svuota il modulo anche su errore.
  function alInvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formData = new FormData(evento.currentTarget);
    startTransition(() => formAction(formData));
  }

  return (
    <form action={formAction} onSubmit={alInvio} className={`${styles.form} ${styles.formApertura}`}>
      <input type="hidden" name="edizioneTorneoId" value={edizioneTorneoId} />
      <label className={styles.rigaSpunta}>
        <input
          type="checkbox"
          name="iscrizioniAperte"
          checked={valori.aperte}
          onChange={(e) => setValori({ ...valori, aperte: e.target.checked })}
        />
        Iscrizioni aperte
      </label>
      <div className={styles.campo}>
        <label htmlFor="chiusura">Chiusura, ora italiana (facoltativa)</label>
        <input
          id="chiusura"
          type="datetime-local"
          name="chiusura"
          value={valori.chiusura}
          onChange={(e) => setValori({ ...valori, chiusura: e.target.value })}
        />
      </div>
      <div className={styles.campo}>
        <label htmlFor="testoIscrizione">Testo informativo mostrato sul modulo (facoltativo)</label>
        <textarea
          id="testoIscrizione"
          name="testoIscrizione"
          rows={5}
          maxLength={TESTO_ISCRIZIONE_MAX}
          value={valori.testo}
          onChange={(e) => setValori({ ...valori, testo: e.target.value })}
        />
      </div>
      <div className={styles.campo}>
        <label htmlFor="emailIscrizioni">Email che riceve gli avvisi (facoltativa)</label>
        <input
          id="emailIscrizioni"
          type="email"
          name="emailIscrizioni"
          value={valori.email}
          onChange={(e) => setValori({ ...valori, email: e.target.value })}
        />
      </div>
      <div className={styles.campo}>
        <label htmlFor="informativaPrivacy">Informativa sulla privacy (facoltativa)</label>
        <p id="aiutoInformativa">
          Sostituisce il testo breve predefinito del modulo. Indica chi è il titolare del
          trattamento, a chi scrivere per chiedere la cancellazione dei dati e per quanto tempo li
          conservate. Solo testo: gli a capo restano.
        </p>
        <textarea
          id="informativaPrivacy"
          name="informativaPrivacy"
          aria-describedby="aiutoInformativa"
          rows={8}
          maxLength={INFORMATIVA_PRIVACY_MAX}
          value={valori.privacy}
          onChange={(e) => setValori({ ...valori, privacy: e.target.value })}
        />
      </div>
      <button disabled={pending} type="submit" className={styles.bottone}>
        Salva
      </button>
      {state && "error" in state && (
        <p role="alert" className={styles.errore}>
          {state.error.message}
        </p>
      )}
      {state && "success" in state && (
        <p role="status" className={styles.successo}>
          Salvato.
        </p>
      )}
    </form>
  );
}
