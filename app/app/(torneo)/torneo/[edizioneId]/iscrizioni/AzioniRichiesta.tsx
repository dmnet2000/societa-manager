"use client";

import { useActionState, useState } from "react";
import {
  confermaSquadraIscrittaAction,
  eliminaRichiestaIscrizioneAction,
  rifiutaSquadraIscrittaAction,
} from "../../iscrizioni-actions";
import type { TorneoActionState } from "../../actions";
import { GIRONI_TORNEO } from "@/lib/girone-torneo";
import styles from "../../torneo.module.css";

function Errore({ state }: { state: TorneoActionState }) {
  return state && "error" in state ? (
    <p role="alert" className={styles.errore}>
      {state.error.message}
    </p>
  ) : null;
}

// Bottone con conferma dentro la pagina (due passi), mai window.confirm.
function ConConferma({
  id,
  edizioneTorneoId,
  azione,
  etichetta,
  domanda,
}: {
  id: string;
  edizioneTorneoId: string;
  azione: typeof rifiutaSquadraIscrittaAction;
  etichetta: string;
  domanda: string;
}) {
  const [state, formAction, pending] = useActionState(azione, undefined);
  const [chiedeConferma, setChiedeConferma] = useState(false);

  if (!chiedeConferma) {
    return (
      <>
        <button type="button" className={styles.bottoneDecisione} onClick={() => setChiedeConferma(true)}>
          {etichetta}
        </button>
        <Errore state={state} />
      </>
    );
  }

  return (
    <form action={formAction} className={styles.formDecisione}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="edizioneTorneoId" value={edizioneTorneoId} />
      <p role="status">{domanda}</p>
      <button disabled={pending} type="submit" className={styles.bottoneDecisione}>
        Conferma: {etichetta.toLowerCase()}
      </button>
      <button
        disabled={pending}
        type="button"
        className={styles.bottoneDecisione}
        onClick={() => setChiedeConferma(false)}
      >
        Annulla
      </button>
      <Errore state={state} />
    </form>
  );
}

export function DecisioneSquadra({
  id,
  edizioneTorneoId,
  nome,
}: {
  id: string;
  edizioneTorneoId: string;
  nome: string;
}) {
  const [state, formAction, pending] = useActionState(confermaSquadraIscrittaAction, undefined);

  return (
    <div className={styles.formDecisione}>
      <form action={formAction} className={styles.formDecisione}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="edizioneTorneoId" value={edizioneTorneoId} />
        <select name="girone" required defaultValue="" aria-label={`Girone per ${nome}`} className={styles.selectDecisione}>
          <option value="" disabled>
            Girone…
          </option>
          {GIRONI_TORNEO.map((g) => (
            <option key={g.value} value={g.value}>
              {g.label}
            </option>
          ))}
        </select>
        <button disabled={pending} type="submit" className={styles.bottoneDecisione}>
          Conferma
        </button>
      </form>
      <ConConferma
        id={id}
        edizioneTorneoId={edizioneTorneoId}
        azione={rifiutaSquadraIscrittaAction}
        etichetta="Rifiuta"
        domanda={`Rifiutare la squadra «${nome}»?`}
      />
      <Errore state={state} />
    </div>
  );
}

export function EliminaRichiesta({
  id,
  edizioneTorneoId,
  societa,
}: {
  id: string;
  edizioneTorneoId: string;
  societa: string;
}) {
  return (
    <div className={styles.formDecisione}>
      <ConConferma
        id={id}
        edizioneTorneoId={edizioneTorneoId}
        azione={eliminaRichiestaIscrizioneAction}
        etichetta="Elimina richiesta"
        domanda={`Eliminare la richiesta di «${societa}»? I dati del referente vengono cancellati; le squadre già create restano nel torneo, con il loro referente e contatto.`}
      />
    </div>
  );
}
