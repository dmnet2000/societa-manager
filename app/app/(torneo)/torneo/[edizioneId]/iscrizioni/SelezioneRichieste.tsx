"use client";

import {
  createContext,
  startTransition,
  useActionState,
  useContext,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { eliminaRichiesteIscrizioneAction } from "../../iscrizioni-actions";
import { ELIMINA_MAX_PER_VOLTA } from "@/lib/iscrizioni-torneo-regole";
import styles from "../../torneo.module.css";

// Epic 29: eliminazione di piu' richieste insieme (solo ADMIN, ricontrollato
// nell'azione), con conferma in pagina che dice quante.
const Selezione = createContext<{ scelte: string[]; cambia: (id: string) => void } | null>(null);

export function SpuntaRichiesta({ id, societa }: { id: string; societa: string }) {
  const selezione = useContext(Selezione);
  if (!selezione) return null;
  const scelta = selezione.scelte.includes(id);
  return (
    <label className={styles.rigaSpunta}>
      <input
        type="checkbox"
        checked={scelta}
        disabled={!scelta && selezione.scelte.length >= ELIMINA_MAX_PER_VOLTA}
        onChange={() => selezione.cambia(id)}
        aria-label={`Seleziona la richiesta di ${societa}`}
      />
      Seleziona
    </label>
  );
}

export function SelezioneRichieste({
  edizioneTorneoId,
  ids,
  children,
}: {
  edizioneTorneoId: string;
  /** Richieste visibili con il filtro corrente. */
  ids: string[];
  children: ReactNode;
}) {
  const [spuntate, setSpuntate] = useState<string[]>([]);
  const [chiedeConferma, setChiedeConferma] = useState(false);
  const [state, formAction, pending] = useActionState(eliminaRichiesteIscrizioneAction, undefined);
  // Contano solo le richieste ancora in elenco (filtro cambiato, gia' eliminate).
  const scelte = spuntate.filter((id) => ids.includes(id));
  const quante = scelte.length === 1 ? "1 richiesta" : `${scelte.length} richieste`;

  function cambia(id: string) {
    setChiedeConferma(false);
    setSpuntate((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  function elimina(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formData = new FormData(evento.currentTarget);
    setChiedeConferma(false);
    startTransition(() => formAction(formData));
  }

  return (
    <Selezione.Provider value={{ scelte, cambia }}>
      {ids.length > 0 && (
        <div className={styles.formDecisione}>
          <button
            type="button"
            className={styles.bottoneDecisione}
            onClick={() => {
              setChiedeConferma(false);
              setSpuntate(scelte.length > 0 ? [] : ids.slice(0, ELIMINA_MAX_PER_VOLTA));
            }}
          >
            {scelte.length > 0
              ? "Deseleziona tutte"
              : ids.length > ELIMINA_MAX_PER_VOLTA
                ? `Seleziona le prime ${ELIMINA_MAX_PER_VOLTA}`
                : "Seleziona tutte"}
          </button>
          {scelte.length > 0 && !chiedeConferma && (
            <button
              type="button"
              disabled={pending}
              className={styles.bottoneDecisione}
              onClick={() => setChiedeConferma(true)}
            >
              Elimina selezionate ({scelte.length})
            </button>
          )}
          {scelte.length > 0 && chiedeConferma && (
            <form action={formAction} onSubmit={elimina} className={styles.formDecisione}>
              <input type="hidden" name="edizioneTorneoId" value={edizioneTorneoId} />
              {scelte.map((id) => (
                <input key={id} type="hidden" name="id" value={id} />
              ))}
              <p role="status">
                Eliminare {quante}? I dati dei referenti vengono cancellati; le squadre già create
                restano nel torneo, con il loro referente e contatto.
              </p>
              <button disabled={pending} type="submit" className={styles.bottoneDecisione}>
                Conferma: elimina {quante}
              </button>
              <button type="button" className={styles.bottoneDecisione} onClick={() => setChiedeConferma(false)}>
                Annulla
              </button>
            </form>
          )}
          {state && "error" in state && (
            <p role="alert" className={styles.errore}>
              {state.error.message}
            </p>
          )}
        </div>
      )}
      {children}
    </Selezione.Provider>
  );
}
