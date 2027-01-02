import Link from "next/link";
import { notFound } from "next/navigation";
import { trovaEdizioneTorneoPerId, elencaCategorieTorneo, elencaIdSquadreEdizioneTorneo } from "@/lib/torneo";
import { contenutoPerRotta } from "@/lib/guida/contenuti";
import { risolviRuoliPerAiutoContestuale } from "@/lib/guida/risolvi-ruoli-pagina";
import { TitoloPagina } from "@/app/AiutoContestuale";
import { createClient } from "@/lib/supabase/server";
import { leggiInfoVolantinoTorneo, urlPubblicoVolantinoTorneo } from "@/lib/storage/volantino-torneo";
import { contaRoseEdizione } from "@/lib/db-rls/rosa";
import { CancellaRoseEdizioneForm } from "../CancellaRoseEdizioneForm";
import { NuovaCategoriaTorneoForm } from "../NuovaCategoriaTorneoForm";
import { CategoriaTorneoRow } from "../CategoriaTorneoRow";
import { VolantinoTorneoForm } from "./VolantinoTorneoForm";
import { AperturaIscrizioniForm } from "./AperturaIscrizioniForm";
import { contaRichiesteInAttesa } from "@/lib/iscrizioni-torneo";
import { formattaDataOra, inOraItaliana, iscrizioniAperte } from "@/lib/iscrizioni-torneo-regole";
import { NomiSettimaneTorneoForm } from "./NomiSettimaneTorneoForm";
import { TabellaOrdinabile } from "@/app/TabellaOrdinabile";
import styles from "../torneo.module.css";

// Story 20.1 (Epic 20, Torneo Memorial): mirror di
// app/(configurazione)/pagine-pubbliche/[id]/page.tsx per il 404 su id
// inesistente, e di app/(orari-palestre)/slot/page.tsx per lo schema
// form-di-creazione + tabella. Dati mutabili in tempo reale (creazione/
// modifica/cancellazione Categoria tramite Server Action sulla stessa
// pagina) - stesso motivo di /app/torneo.
export const dynamic = "force-dynamic";

export default async function EdizioneTorneoPage({
  params,
}: {
  params: Promise<{ edizioneId: string }>;
}) {
  const { edizioneId } = await params;

  // Le risoluzioni non dipendono l'una dall'altra - eseguite in Promise.all,
  // stesso principio gia' stabilito altrove nel progetto (review fix Story
  // 17.2, mirror app/(orari-palestre)/slot/page.tsx). elencaCategorieTorneo
  // su un edizioneId inesistente restituisce semplicemente un array vuoto,
  // nessun problema a lanciarla in parallelo al controllo di esistenza
  // sotto. Story 20.5: supabase risolto qui (serve anche a
  // leggiInfoVolantinoTorneo/urlPubblicoVolantinoTorneo, quest'ultima usata
  // in modo sincrono nel JSX sotto) - stesso principio "risolvi il client
  // una volta, riusalo" gia' stabilito in impostazioni/page.tsx.
  const [ruoli, edizione, categorie, supabase] = await Promise.all([
    risolviRuoliPerAiutoContestuale(),
    trovaEdizioneTorneoPerId(edizioneId),
    elencaCategorieTorneo(edizioneId),
    createClient(),
  ]);

  // Un id inesistente/gia' eliminato (link obsoleto, doppia scheda con
  // un'eliminazione nel frattempo) - 404, stesso comportamento di ogni
  // altra pagina di dettaglio del progetto raggiunta per id.
  if (!edizione) {
    notFound();
  }

  // Story 20.5: stesso pattern fail-soft di leggiInfoFotoHero/leggiInfoLogoPolisportiva
  // in impostazioni/page.tsx - un errore Storage transitorio non deve far
  // fallire l'intera pagina, solo nascondere l'anteprima del volantino.
  const volantino = await leggiInfoVolantinoTorneo(supabase, edizione.id).catch((err) => {
    console.error(err);
    return { esiste: false, aggiornatoIl: null };
  });

  // Story 3.13: numero di rose salvate, letto con la sessione (RLS). Fail-soft:
  // un errore di lettura non deve rompere la pagina.
  const numeroRose = await elencaIdSquadreEdizioneTorneo(edizione.id)
    .then((squadraIds) => contaRoseEdizione(supabase, squadraIds))
    .catch((err) => {
      console.error("contaRoseEdizione", err instanceof Error ? err.name : "errore");
      return null;
    });
  const eAdmin = ruoli.includes("ADMIN");
  const richiesteInAttesa = await contaRichiesteInAttesa(edizione.id);
  const aperteAdesso = iscrizioniAperte(edizione, new Date());

  return (
    <main>
      {/* Review fix (Blind Hunter, Story 20.1): nessun percorso in-pagina
          per tornare all'elenco delle Edizioni prima di questo link. */}
      <Link className={styles.link} href="/app/torneo">
        ← Torna alle Edizioni
      </Link>
      <TitoloPagina
        titolo={`${edizione.nome} ${edizione.anno}`}
        contenuto={contenutoPerRotta("/app/torneo", ruoli)}
      />

      {/* Epic 29: apertura (solo ADMIN) e richieste di iscrizione. */}
      <section className={styles.sezione}>
        <h2>Iscrizioni delle squadre</h2>
        <p className={styles.riepilogo}>
          {aperteAdesso
            ? "Le iscrizioni sono aperte: il modulo è su /torneo/iscrizione."
            : "Le iscrizioni sono chiuse."}
          {edizione.chiusuraIscrizioni &&
            ` Chiusura impostata: ${formattaDataOra(edizione.chiusuraIscrizioni)}.`}
        </p>
        <p className={styles.riepilogo}>
          <Link className={styles.link} href={`/app/torneo/${edizione.id}/iscrizioni`}>
            Richieste di iscrizione ({richiesteInAttesa} in attesa) →
          </Link>
        </p>
        {eAdmin && (
          <AperturaIscrizioniForm
            edizioneTorneoId={edizione.id}
            iniziale={{
              aperte: edizione.iscrizioniAperte,
              chiusura: edizione.chiusuraIscrizioni ? inOraItaliana(edizione.chiusuraIscrizioni) : "",
              testo: edizione.testoIscrizione ?? "",
              email: edizione.emailIscrizioni ?? "",
              privacy: edizione.informativaPrivacy ?? "",
            }}
          />
        )}
      </section>

      <section className={styles.sezione}>
        <h2>Volantino</h2>
        <VolantinoTorneoForm
          edizioneTorneoId={edizione.id}
          edizioneNome={edizione.nome}
          edizioneAnno={edizione.anno}
          volantinoEsiste={volantino.esiste}
          volantinoUrl={urlPubblicoVolantinoTorneo(supabase, edizione.id)}
          volantinoAggiornatoIl={volantino.aggiornatoIl}
        />
      </section>

      {/* Story 20.13 (Epic 20, Torneo Memorial): nome personalizzato per
          ciascuna delle due Settimane del Torneo - mirror diretto della
          sezione "Volantino" sopra, accanto ad essa. Entrambi i campi sono
          facoltativi (fallback sull'etichetta generica esistente se non
          impostati). */}
      <section className={styles.sezione}>
        <h2>Nomi delle Settimane</h2>
        <NomiSettimaneTorneoForm
          edizioneTorneoId={edizione.id}
          nomeSettimana1={edizione.nomeSettimana1}
          nomeSettimana2={edizione.nomeSettimana2}
          nascondiConcluseSettimana1={edizione.nascondiConcluseSettimana1}
          nascondiConcluseSettimana2={edizione.nascondiConcluseSettimana2}
        />
      </section>

      {/* Story 20.9 (Epic 20, Torneo Memorial): link verso la gestione
          Slot orari/Palestre dell'Edizione - mirror del link "Categorie"
          nella riga Edizione di ../page.tsx. */}
      <p className={styles.riepilogo}>
        <Link className={styles.link} href={`/app/torneo/${edizione.id}/slot`}>
          Slot orari/Palestre →
        </Link>
      </p>
      {/* Referto elettronico, story 2.5: assegnazione delle gare ai tablet. */}
      <p className={styles.riepilogo}>
        <Link className={styles.link} href={`/app/torneo/${edizione.id}/tablet`}>
          Tablet del referto →
        </Link>
      </p>
      {/* Referto elettronico, story 3.8: parametri del formato di gara. */}
      <p className={styles.riepilogo}>
        <Link className={styles.link} href={`/app/torneo/${edizione.id}/parametri`}>
          Parametri del formato →
        </Link>
      </p>

      {/* Story 3.13: privacy delle rose (nomi di minori), solo l'Admin puo'
          cancellarle. */}
      <section className={styles.sezione}>
        <h2>Rose (dati personali)</h2>
        <p className={styles.riepilogo}>
          {numeroRose === null
            ? "Numero di rose salvate non disponibile."
            : numeroRose === 1
              ? "1 rosa salvata."
              : `${numeroRose} rose salvate.`}
        </p>
        <p>
          Le rose contengono i nomi dei ragazzi. Usa la cancellazione a torneo concluso: l&apos;operazione non è
          reversibile e i tablet riceveranno rose vuote.
        </p>
        {eAdmin && (
          <CancellaRoseEdizioneForm edizioneId={edizione.id} nome={edizione.nome} anno={edizione.anno} />
        )}
      </section>

      <section className={styles.sezione}>
        <h2>Nuova Categoria</h2>
        <NuovaCategoriaTorneoForm edizioneTorneoId={edizione.id} />
      </section>

      <section className={styles.sezione}>
        <h2>Elenco Categorie</h2>
        {categorie.length === 0 ? (
          <p className={styles.messaggioVuoto}>Nessuna Categoria inserita.</p>
        ) : (
          <TabellaOrdinabile
            className={styles.tabella}
            colonne={[
              { etichetta: "Nome" },
              { etichetta: "Settimana" },
              { etichetta: "Numero massimo squadre" },
              { etichetta: "Azioni", ordinabile: false },
            ]}
            righe={categorie.map((categoria) => ({
              chiave: categoria.id,
              // Settimana: valore dell'enum (SETTIMANA_1 < SETTIMANA_2), non
              // il nome personalizzato mostrato - ordine cronologico.
              valori: [categoria.nome, categoria.settimana, categoria.numeroMassimoSquadre, null],
              riga: <CategoriaTorneoRow categoria={categoria} edizione={edizione} />,
            }))}
          />
        )}
      </section>
    </main>
  );
}
