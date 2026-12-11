"use client";

import { useActionState, useState } from "react";
import { segnaRegistrataAManoAction } from "../../actions";
import styles from "../../torneo.module.css";

// Referto elettronico, story 5.3 (AD-18): «Segna come registrata a mano» per una
// gara respinta dal sito, dopo aver confrontato i parziali respinti con il form
// manuale. Conferma dentro la pagina (due passi), mai alert/confirm del browser;
// l'autorizzazione vera e' nell'azione.
export function SegnaRegistrataAManoForm({
  garaId,
  edizioneTorneoId,
}: {
  garaId: string;
  edizioneTorneoId: string;
}) {
  const [state, formAction, pending] = useActionState(segnaRegistrataAManoAction, undefined);
  const [chiedeConferma, setChiedeConferma] = useState(false);

  if (!chiedeConferma) {
    return (
      <>
        <button
          type="button"
          className={styles.bottoneCompatto}
          onClick={() => setChiedeConferma(true)}
        >
          Segna come registrata a mano
        </button>
        {state && "error" in state && (
          <p role="alert" className={styles.errore}>
            {state.error.message}
          </p>
        )}
      </>
    );
  }

  return (
    <form action={formAction} className={`${styles.formCompatto} ${styles.formInline}`}>
      <input type="hidden" name="id" value={garaId} />
      <input type="hidden" name="edizioneTorneoId" value={edizioneTorneoId} />
      <p role="status">
        Hai già inserito il risultato con il form manuale? La gara risulterà registrata a mano.
      </p>
      <button disabled={pending} type="submit" className={styles.bottoneCompatto}>
        Conferma
      </button>
      <button
        disabled={pending}
        type="button"
        className={styles.bottoneSecondario}
        onClick={() => setChiedeConferma(false)}
      >
        Annulla
      </button>
    </form>
  );
}
