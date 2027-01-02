import { randomUUID } from "node:crypto";
import Link from "next/link";
import { elencaCategorieModulo, trovaEdizioneAperta } from "@/lib/iscrizioni-torneo";
import { descriviErrore, formattaDataOra } from "@/lib/iscrizioni-torneo-regole";
import { HeaderPubblico } from "../../HeaderPubblico";
import { FooterPubblico } from "../../FooterPubblico";
import { ModuloIscrizione } from "./ModuloIscrizione";
import styles from "./iscrizione.module.css";

// Epic 29: modulo pubblico di iscrizione, senza account.
export const dynamic = "force-dynamic";

async function leggiDati() {
  const adesso = new Date();
  const edizione = await trovaEdizioneAperta(adesso);
  const categorie = edizione ? await elencaCategorieModulo(edizione.id) : [];
  return { edizione, categorie, apertoAlle: adesso.getTime(), chiaveInvio: randomUUID() };
}

export default async function IscrizioneTorneoPage() {
  const dati = await leggiDati().catch((err) => {
    console.error("moduloIscrizione", descriviErrore(err));
    return null;
  });
  const edizione = dati?.edizione ?? null;

  return (
    <>
      <HeaderPubblico />
      <main className={styles.main}>
        <h1 className={styles.titolo}>Iscrivi la tua squadra</h1>
        {!dati ? (
          <p className={styles.messaggio}>Non riusciamo a caricare il modulo. Riprova tra poco.</p>
        ) : !edizione ? (
          <p className={styles.messaggio}>Iscrizioni chiuse.</p>
        ) : (
          <>
            <h2 className={styles.sottotitolo}>
              {edizione.nome} {edizione.anno}
            </h2>
            {edizione.testoIscrizione && <p className={styles.testo}>{edizione.testoIscrizione}</p>}
            {edizione.chiusuraIscrizioni && (
              <p className={styles.messaggio}>
                Le iscrizioni chiudono il {formattaDataOra(edizione.chiusuraIscrizioni)}.
              </p>
            )}
            <ModuloIscrizione
              categorie={dati.categorie}
              chiaveInvio={dati.chiaveInvio}
              apertoAlle={dati.apertoAlle}
              informativa={edizione.informativaPrivacy}
            />
          </>
        )}
        <p className={styles.messaggio}>
          <Link className={styles.link} href="/torneo">
            ← Torna al Torneo
          </Link>
        </p>
      </main>
      <FooterPubblico />
    </>
  );
}
