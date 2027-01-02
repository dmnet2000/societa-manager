import Link from "next/link";
import { notFound } from "next/navigation";
import { trovaEdizioneTorneoPerId } from "@/lib/torneo";
import { elencaRichieste } from "@/lib/iscrizioni-torneo";
import {
  formattaDataOra,
  squadraDaDecidere,
  statoRichiesta,
  type StatoIscrizione,
} from "@/lib/iscrizioni-torneo-regole";
import { contenutoPerRotta } from "@/lib/guida/contenuti";
import { risolviRuoliPerAiutoContestuale } from "@/lib/guida/risolvi-ruoli-pagina";
import { TitoloPagina } from "@/app/AiutoContestuale";
import { DecisioneSquadra, EliminaRichiesta } from "./AzioniRichiesta";
import { SelezioneRichieste, SpuntaRichiesta } from "./SelezioneRichieste";
import styles from "../../torneo.module.css";

// Epic 29: richieste di iscrizione dell'Edizione (ADMIN e DIRIGENTE, protetta
// dal route guard di /app/torneo; le azioni ricontrollano il ruolo).
export const dynamic = "force-dynamic";

const FILTRI: { valore: StatoIscrizione | null; etichetta: string }[] = [
  { valore: null, etichetta: "Tutte" },
  { valore: "IN_ATTESA", etichetta: "In attesa" },
  { valore: "CONFERMATA", etichetta: "Confermate" },
  { valore: "RIFIUTATA", etichetta: "Rifiutate" },
];

const ETICHETTA_STATO: Record<StatoIscrizione, string> = {
  IN_ATTESA: "In attesa",
  CONFERMATA: "Confermata",
  RIFIUTATA: "Rifiutata",
};

function Elenco({
  eAdmin,
  children,
  ...props
}: {
  eAdmin: boolean;
  edizioneTorneoId: string;
  ids: string[];
  children: React.ReactNode;
}) {
  return eAdmin ? <SelezioneRichieste {...props}>{children}</SelezioneRichieste> : <>{children}</>;
}

export default async function IscrizioniTorneoPage({
  params,
  searchParams,
}: {
  params: Promise<{ edizioneId: string }>;
  searchParams: Promise<{ stato?: string | string[] }>;
}) {
  const [{ edizioneId }, { stato }] = await Promise.all([params, searchParams]);
  const filtro = FILTRI.find((f) => f.valore === stato)?.valore ?? null;

  const [ruoli, edizione, richieste] = await Promise.all([
    risolviRuoliPerAiutoContestuale(),
    trovaEdizioneTorneoPerId(edizioneId),
    elencaRichieste(edizioneId),
  ]);

  if (!edizione) {
    notFound();
  }

  const eAdmin = ruoli.includes("ADMIN");
  const visibili = richieste.filter((r) => filtro === null || statoRichiesta(r.squadre) === filtro);
  const base = `/app/torneo/${edizione.id}/iscrizioni`;

  return (
    <main>
      <Link className={styles.link} href={`/app/torneo/${edizione.id}`}>
        ← Torna all&apos;Edizione
      </Link>
      <TitoloPagina
        titolo={`Richieste di iscrizione — ${edizione.nome} ${edizione.anno}`}
        contenuto={contenutoPerRotta("/app/torneo", ruoli)}
      />

      <nav className={styles.filtri} aria-label="Filtra per stato">
        {FILTRI.map((f) => (
          <Link
            key={f.etichetta}
            className={styles.filtro}
            href={f.valore ? `${base}?stato=${f.valore}` : base}
            aria-current={filtro === f.valore ? "page" : undefined}
          >
            {f.etichetta}
          </Link>
        ))}
      </nav>

      {visibili.length === 0 && <p className={styles.messaggioVuoto}>Nessuna richiesta.</p>}

      {/* Senza provider (Dirigente) le spunte non compaiono. */}
      <Elenco eAdmin={eAdmin} edizioneTorneoId={edizione.id} ids={visibili.map((r) => r.id)}>
        {visibili.map((richiesta) => (
          <section key={richiesta.id} className={styles.richiesta}>
            <h2>{richiesta.societa}</h2>
            <SpuntaRichiesta id={richiesta.id} societa={richiesta.societa} />
            <p>
              {ETICHETTA_STATO[statoRichiesta(richiesta.squadre)]} · inviata il{" "}
              {formattaDataOra(richiesta.createdAt)} · codice {richiesta.codice}
            </p>
            <p>
              Referente: {richiesta.referenteNome} ·{" "}
              <a className={styles.link} href={`mailto:${encodeURIComponent(richiesta.referenteEmail)}`}>
                {richiesta.referenteEmail}
              </a>{" "}
              ·{" "}
              <a className={styles.link} href={`tel:${richiesta.referenteTelefono.replace(/[^+0-9]/g, "")}`}>
                {richiesta.referenteTelefono}
              </a>
            </p>
            {richiesta.note && <p className={styles.note}>Note: {richiesta.note}</p>}
            <ul className={styles.squadreRichiesta}>
              {richiesta.squadre.map((squadra) => (
                <li key={squadra.id}>
                  <p>
                    <strong>{squadra.nome}</strong> — {squadra.categoriaTorneo.nome} —{" "}
                    {squadra.stato === "CONFERMATA" && !squadra.squadraTorneoId
                      ? "Era confermata, ma la squadra è stata poi cancellata: puoi confermarla di nuovo."
                      : ETICHETTA_STATO[squadra.stato]}
                  </p>
                  {squadraDaDecidere(squadra) && (
                    <DecisioneSquadra id={squadra.id} edizioneTorneoId={edizione.id} nome={squadra.nome} />
                  )}
                </li>
              ))}
            </ul>
            {eAdmin && (
              <EliminaRichiesta
                id={richiesta.id}
                edizioneTorneoId={edizione.id}
                societa={richiesta.societa}
              />
            )}
          </section>
        ))}
      </Elenco>
    </main>
  );
}
