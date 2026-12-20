"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { StatoChiusura as StatoChiusuraReferto } from "@/lib/api-tablet/contratto";
import { assegnaTabletPartitaTorneoAction, scaricaRefertoPdfAction } from "../../actions";
import { nomeTablet, tabletNelMenu, type TabletOpzione } from "./tablet-menu";
import { SegnaRegistrataAManoForm } from "./SegnaRegistrataAManoForm";
import styles from "../../torneo.module.css";

// Referto elettronico, story 2.5: una riga della pagina di assegnazione dei
// tablet - stesso schema del form "Slot" di RisultatoPartitaTorneoForm.tsx
// (select non controllato con key sul valore corrente, useActionState,
// messaggio di errore/successo sotto il form).

export type GaraConTablet = {
  id: string;
  edizioneTorneoId: string;
  numero: number;
  categoria: string;
  casa: string;
  ospite: string;
  slot: string | null;
  tablet: TabletOpzione | null;
  epoca: number | null;
  // Story 5.3: stato della chiusura (null = gara non chiusa dal referto). Per
  // una gara non registrata: messaggio del rifiuto, parziali e refertista del
  // referto respinto, e il form manuale dove registrare a mano.
  chiusura: StatoChiusuraReferto | null;
  motivo: string | null;
  // Story 5.7: il PDF del referto firmato e' archiviato (l'URL si genera solo al click).
  pdf: boolean;
  // Story 5.7: "Cancella le rose" ha cancellato i dati del referto dell'Edizione.
  pdfCancellato: boolean;
  respinto: { set: { casa: number; ospite: number }[]; refertista: string } | null;
  hrefForm: string;
};

const ETICHETTA_CHIUSURA = {
  REGISTRATA: "Chiusa, registrata dal referto",
  CHIUSA_NON_REGISTRATA: "Chiusa, non registrata",
  REGISTRATA_A_MANO: "Chiusa, registrata a mano",
} as const;

// Una gara chiusa non si riassegna: al posto del form, lo stato.
function StatoChiusura({ gara }: { gara: GaraConTablet & { chiusura: NonNullable<GaraConTablet["chiusura"]> } }) {
  const nonRegistrata = gara.chiusura === "CHIUSA_NON_REGISTRATA";
  return (
    <>
      <p>
        <strong>{ETICHETTA_CHIUSURA[gara.chiusura]}</strong>
        {gara.tablet ? ` (tablet ${nomeTablet(gara.tablet.email)})` : ""}
      </p>
      {gara.pdfCancellato ? (
        <p>PDF cancellato</p>
      ) : gara.pdf ? (
        <form action={scaricaRefertoPdfAction.bind(null, gara.id)}>
          <button type="submit" className={styles.bottoneCompatto}>
            Scarica il PDF
          </button>
        </form>
      ) : (
        <p>PDF non ancora arrivato</p>
      )}
      {nonRegistrata && (
        <>
          {gara.motivo && (
            <p role="alert" className={styles.errore}>
              Referto non registrato: {gara.motivo}
            </p>
          )}
          {gara.respinto && (
            <p>
              Parziali respinti:{" "}
              {gara.respinto.set.map((s) => `${s.casa}-${s.ospite}`).join(", ")}
              {gara.respinto.refertista ? ` · Refertista: ${gara.respinto.refertista}` : ""}
            </p>
          )}
          <p>
            <Link className={styles.link} href={gara.hrefForm}>
              Registra a mano
            </Link>
          </p>
          <SegnaRegistrataAManoForm garaId={gara.id} edizioneTorneoId={gara.edizioneTorneoId} />
        </>
      )}
    </>
  );
}

export function AssegnazioneTabletRow({
  gara,
  tablet,
}: {
  gara: GaraConTablet;
  tablet: readonly TabletOpzione[];
}) {
  const [state, formAction, pending] = useActionState(assegnaTabletPartitaTorneoAction, undefined);
  const assegnatoId = gara.tablet?.id ?? null;

  return (
    <tr>
      <td>{gara.numero}</td>
      <td>{gara.categoria}</td>
      <td>
        {gara.casa} – {gara.ospite}
      </td>
      <td>{gara.slot ?? "—"}</td>
      <td>
        {gara.chiusura !== null ? (
          <StatoChiusura gara={{ ...gara, chiusura: gara.chiusura }} />
        ) : (
        <>
        <form action={formAction} className={`${styles.formCompatto} ${styles.formInline}`}>
          <input type="hidden" name="id" value={gara.id} />
          <input type="hidden" name="edizioneTorneoId" value={gara.edizioneTorneoId} />
          <label htmlFor={`tablet-${gara.id}`}>Tablet</label>
          <select
            // key sul valore corrente: dopo un salvataggio (revalidatePath)
            // il select si rimonta e mostra il dato fresco, stesso motivo
            // del select dello Slot in RisultatoPartitaTorneoForm.tsx.
            key={assegnatoId ?? "nessuno"}
            id={`tablet-${gara.id}`}
            name="utenteId"
            defaultValue={assegnatoId ?? ""}
          >
            <option value="">Nessun tablet</option>
            {tabletNelMenu(tablet, assegnatoId).map((t) => (
              <option key={t.id} value={t.id}>
                {nomeTablet(t.email)}
                {t.attivo ? "" : " (disattivato)"}
              </option>
            ))}
          </select>
          <button disabled={pending} type="submit" className={styles.bottoneCompatto}>
            Salva
          </button>
        </form>
        {state && "error" in state && (
          <p role="alert" className={styles.errore}>
            {state.error.message}
          </p>
        )}
        {state && "success" in state && (
          <p role="status" className={styles.successo}>
            Tablet aggiornato.
          </p>
        )}
        </>
        )}
      </td>
      <td>{gara.epoca ?? "—"}</td>
    </tr>
  );
}
