# Deploy in produzione

Guida ai 7 passi per portare Società Manager in produzione. Stack: **Supabase** (Postgres + Auth, progetto EU) + **Cloudflare Workers** (hosting, via adapter `@opennextjs/cloudflare`, piano **Paid** $5/mese) con integrazione Git automatica.

Stato aggiornato al 2026-07-25. Le fasi completate sono marcate `[x]`.

## Fase 1 — Progetto Supabase di produzione `[x]`

1. Dashboard Supabase (https://supabase.com/dashboard, login con GitHub) → progetto EU creato.
2. Variabili raccolte e scritte in `.env.production` (file locale, **mai committato** — già escluso da `.gitignore`):

   | Variabile | Dove si trova |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Project Settings → Data API / API Keys → Project URL (dominio base, **senza** `/rest/v1/`) |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Project Settings → API Keys → chiave `anon` `public` |
   | `SUPABASE_SERVICE_ROLE_KEY` | Project Settings → API Keys → chiave `service_role` (segreta, dietro "Reveal") |
   | `DATABASE_URL` | Project Settings → Database → Connect → tab **Transaction pooler** (porta 6543) + `?pgbouncer=true&sslmode=require` in coda |
   | `DIRECT_URL` | Project Settings → Database → Connect → tab **Direct connection** (porta 5432), host `db.<project-ref>.supabase.co` + `?sslmode=require` in coda |
   | `CRON_SECRET` | generato a mano (stringa casuale lunga, es. `openssl rand -hex 32` o `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) |

   **Attenzione password DB con caratteri speciali**: se la password del database contiene `@`, `:`, `/`, `%` o altri caratteri riservati negli URL, vanno URL-encodati (es. `@` → `%40`) sia in `DATABASE_URL` sia in `DIRECT_URL`, altrimenti il parsing della connection string si rompe silenziosamente.

   **Attenzione `sslmode=require` obbligatorio in produzione**: il pooler Supabase (Supavisor) richiede sempre TLS sulle connessioni esterne, ma `pg`/`@prisma/adapter-pg` non attivano SSL a meno che non sia esplicito nella connection string. Senza `sslmode=require` il login sembra fallire con "Servizio momentaneamente non disponibile" (la query Prisma che verifica l'utente in `app/(auth)/accedi/actions.ts` va in errore silenzioso, senza messaggio utile nei log Cloudflare — verificato in produzione il 2026-07-25). In locale (Supabase locale, `127.0.0.1`) non serve, quindi non è nell'esempio di `.env.example`.

## Fase 2 — Account Cloudflare + progetto collegato a GitHub `[x]`

1. Account creato su https://dash.cloudflare.com/sign-up.
2. Progetto **Workers** (non "Pages" a soli asset statici, dato che il progetto usa `wrangler.jsonc` con un vero Worker) creato e collegato al repo GitHub `dmnet2000/societa-manager` via Git integration ("Workers Builds").
3. Configurazione build impostata nel progetto Worker:
   - Build command: `npx opennextjs-cloudflare build`
   - Deploy command: `npx wrangler deploy`
   - Root directory: `/`
   - Build variable **`DIRECT_URL`** (vedi nota sotto — necessaria già in fase di build)
4. Piano upgradato a **Workers Paid** ($5/mese) per il limite Worker a 10 MiB (vedi Fase 4).
5. Una volta collegato: ogni push su `main` builda e deploya automaticamente in produzione; ogni branch/PR genera un deploy di anteprima automatico (URL temporaneo, usato come test informale — non esiste uno staging dedicato, contesto solo-dev).

**Nota su `DIRECT_URL` come build variable**: `prisma.config.ts` richiede sempre `DIRECT_URL` per caricare la configurazione, anche solo per `prisma generate` (lanciato dallo script `postinstall`) — va quindi impostata come **Build variable** (sezione "Build configuration" del progetto Worker), separata dalle variabili **runtime** del Worker (Fase 5).

## Fase 3 — Migrazioni Prisma sul DB di produzione `[x]`

```bash
DIRECT_URL="<valore da .env.production, con ?sslmode=require>" npx prisma migrate deploy
```

Tutte le migrazioni esistenti applicate con successo, incluse quelle dei bucket Storage (certificati medici, logo), già idempotenti (`ON CONFLICT DO NOTHING`).

**Nota tecnica — Direct connection IPv6-only**: la vera "Direct connection" Supabase (`db.<project-ref>.supabase.co`) risolve **solo su IPv6** (verificato con `nslookup`) — irraggiungibile da reti che non hanno connettività IPv6 in uscita (es. molte reti domestiche italiane). `DIRECT_URL` in `.env.production` usa quindi il **Session pooler** (stesso host del Transaction pooler `aws-0-<regione>.pooler.supabase.com`, ma porta 5432 invece di 6543) — IPv4-compatibile e con supporto ai prepared statement richiesti da Prisma Migrate (a differenza del Transaction pooler, pensato per connessioni brevi e non compatibile con Migrate).

## Fase 3bis — ⚠️ Ad ogni nuova migrazione: applicarla PRIMA o CONTESTUALMENTE al push del codice

**Regola non negoziabile, aggiunta dopo due incidenti reali in produzione nella stessa settimana** (Story 11.1 — colonna `Allenatore.cognome`; Story 11.2 — colonne `Palestra.latitudine`/`longitudine`, entrambe 2026-07-27): ogni volta che una storia aggiunge una migrazione Prisma, `postinstall: prisma generate` (Fase 4) rigenera il Client con le colonne nuove **ad ogni build su Cloudflare**, quindi il codice deployato interroga da subito quelle colonne — se la migrazione non è ancora stata applicata al database di produzione, ogni richiesta che tocca quella tabella fallisce (500 se la query non è avvolta in un `try/catch`, come per una pagina; risposta 200 con errore generico se è dentro una Server Action con gestione errori).

**Prima di fare `git push` su `main`** per una storia con una nuova cartella in `prisma/migrations/`:

```bash
DIRECT_URL="<valore da .env.production, con ?sslmode=require>" npx prisma migrate deploy
```

Poi (e solo poi) push del codice. Se il push è già avvenuto per errore, la stessa identica correzione va lanciata subito — il downtime dura solo fino a quando questo comando non viene eseguito.

## Fase 3ter — ⚠️ Dopo il deploy della Story 9.31: configurare l'Email Segreteria

**Regola aggiunta il 2026-08-06, prima che si ripeta lo stesso schema di incidente silenzioso di Fase 3bis** (lì una migrazione non applicata, qui una configurazione non impostata — stesso effetto: una funzionalità smette di funzionare senza errori visibili). La Story 9.31 ha sostituito l'invio dell'email di notifica "nuovo Certificato Medico caricato" (Story 4.3) — prima mandata a ogni Utente con Ruolo Segreteria — con un singolo indirizzo configurabile su `/impostazioni`. **Se quel campo resta vuoto dopo il deploy, nessuna notifica parte più**, anche se un Utente ha già il Ruolo Segreteria assegnato — comportamento silenzioso per design (AC #3), nessun errore in log.

**Subito dopo il primo deploy di questa storia**: accedere come Admin, andare su `/impostazioni` e impostare l'indirizzo email della Segreteria.

## Fase 4 — Adapter Cloudflare + wrangler + dimensione bundle `[x]`

**Setup adapter:**

- `next` aggiornato a `16.2.11` (richiesto da `@opennextjs/cloudflare`, che vuole `>=16.2.11`)
- Installati `@opennextjs/cloudflare` e `wrangler` come devDependencies
- Creati `wrangler.jsonc` (config Worker: assets, self-reference service binding, binding immagini) e `open-next.config.ts`
- `next.config.ts`: aggiunta `initOpenNextCloudflareForDev()` per i binding Cloudflare in dev locale, più `serverExternalPackages: ["pg", "pg-cloudflare"]`
- Script npm aggiunti: `cf:build`, `cf:preview`, `cf:deploy`
- `package.json`: script `postinstall: "prisma generate"` (necessario perché una `npm clean-install` — come quella di Cloudflare — non genera mai il client Prisma da sola)

**Nota tecnica — Proxy/Middleware**: Next.js 16 rinomina `middleware.ts` in `proxy.ts` e lo fa girare solo su runtime Node.js (non più configurabile su Edge, l'opzione `runtime` nel file lancia un errore). L'adapter `@opennextjs/cloudflare` però rifiuta il build se rileva un middleware/proxy Node.js. Soluzione verificata: il progetto resta sulla **vecchia convenzione `middleware.ts`** (deprecata solo con warning, non rimossa) con `export const config = { runtime: "experimental-edge", ... }` — l'unica combinazione compatibile sia con Cloudflare sia con AD-11 (che già prevedeva un middleware Edge). Nessuna logica di autenticazione è stata riscritta.

**Nota tecnica — `pg`/`pg-cloudflare`**: questi pacchetti (usati da `@prisma/adapter-pg` per le connessioni TCP dentro un Worker) hanno export condizionali diversi per il runtime `workerd`; senza `serverExternalPackages`, Next li impacchetta con le condizioni Node.js di default e il build Cloudflare fallisce a risolvere l'entry point corretto. Vedi https://opennext.js.org/cloudflare/howtos/workerd.

**Nota tecnica — patch su `pg-cloudflare` (scritture grandi)**: senza correzione, sul Worker una scrittura grande verso il database (da circa 64 KB, es. il backup del referto) chiude la connessione ("Connection terminated unexpectedly"), perché `pg-cloudflare` passa l'intero messaggio al socket di Cloudflare in una sola `write`. La patch `patches/pg-cloudflare+1.4.0.patch` divide la scrittura in pezzi da 16 KB; la applica `patch-package` nel `postinstall`, quindi anche con la `npm clean-install` di Workers Builds (nel log deve comparire `pg-cloudflare@1.4.0 ✔`). Il test `lib/pg-cloudflare-patch.test.ts` fallisce se la patch manca.
- La patch è legata alla versione: se aggiornando `pg` cambia `pg-cloudflare` e la patch non si applica, va rifatta (correggere `node_modules/pg-cloudflare/dist/index.js`, poi `npx patch-package pg-cloudflare`) e va aggiornata la versione citata qui.
- **Quando toglierla**: quando una versione pubblicata risolve l'issue node-postgres [#3757](https://github.com/brianc/node-postgres/issues/3757) (al 2026-12-14 nessuna lo fa). Si tolgono il file in `patches/`, `patch-package` da `package.json` (dipendenza e `postinstall`) e il test, poi si riprova sul worker di prova un backup da almeno 128 KB.

**Nota tecnica — cache incrementale R2**: rimossa dalla configurazione (`wrangler.jsonc`/`open-next.config.ts`) perché richiederebbe abilitare R2 sul dashboard Cloudflare; l'app è quasi interamente server-rendered dinamico, il beneficio dell'ISR/PPR su R2 non giustificava il servizio in più da gestire.

**Limite dimensione Worker e generator Prisma**: il piano Free di Cloudflare Workers limita ogni Worker a **3 MiB** (gzip); il bundle di questo progetto (Prisma + Next + Supabase + exceljs) lo supera. Migrato `prisma/schema.prisma` al nuovo generator Rust-free (`provider = "prisma-client"`, `output = "../generated/prisma"`, cartella generata esclusa da `.gitignore`/ESLint) — aggiornati tutti gli import da `"@prisma/client"` a `"@/generated/prisma/client"` in tutto il codebase. **Nota**: contrariamente a quanto promesso nella documentazione Prisma (fino a -90% di bundle), in pratica il motore WASM di fallback resta comunque nel bundle finale (dietro un `import()` dinamico mai eseguito quando si usa sempre un driver adapter, ma comunque incluso staticamente dal bundler) — la dimensione non è scesa sotto 3 MiB. Il generator `prisma-client` resta comunque adottato (è la direzione futura ufficiale, `prisma-client-js` verrà rimosso in una prossima major di Prisma), ma **il limite di dimensione è stato risolto passando al piano Cloudflare Workers Paid ($5/mese, limite 10 MiB)**, non con la migrazione del generator.

**Limite Windows**: `cf:build`/`cf:preview` creano symlink in `node_modules`; su Windows falliscono con `EPERM` a meno di attivare la Modalità sviluppatore (Impostazioni → Privacy e sicurezza → Per sviluppatori) o di eseguire da WSL. Il build su Cloudflare (Linux) non ha questo problema.

## Fase 5 — Variabili d'ambiente runtime su Cloudflare `[x]`

Nel progetto Worker su Cloudflare: **Settings → Variables and Secrets** (diverse dalle Build variables di Fase 2, usate solo in fase di build). Inserire come *secret*:

```
DATABASE_URL
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
CRON_SECRET
```

`DIRECT_URL` **non serve** qui: la usa solo il CLI Prisma (`migrate`, `generate` in build) via `prisma.config.ts`, mai `lib/prisma.ts` a runtime (che legge solo `DATABASE_URL`).

`DATABASE_URL` **deve** includere `&sslmode=require` (vedi nota in Fase 1) — senza, le query Prisma a runtime falliscono in modo silenzioso (nessun messaggio d'errore utile nei log Cloudflare) e il login resta bloccato su "Servizio momentaneamente non disponibile".

## Fase 6 — ⚠️ Cron Trigger nativo del Worker principale: NON possibile, serve un secondo Worker dedicato `[ ]`

**Scoperta durante lo sviluppo della Story 10.12 (2026-09-27):** il Worker principale non può avere un Cron Trigger nativo Cloudflare. Verificato leggendo il file Worker realmente generato (`node_modules/@opennextjs/cloudflare/dist/cli/templates/worker.js`, diventa `.open-next/worker.js` in produzione): esporta **solo** un handler `fetch`, mai `scheduled` — e non esiste alcun punto di estensione ufficiale in `defineCloudflareConfig()` (`@opennextjs/cloudflare` v1.20.2) per aggiungerne uno. Un Cron Trigger nativo invoca proprio quell'evento `scheduled()` sul Worker: se non esiste, il trigger non ha nulla da chiamare, indipendentemente da quanto accuratamente venga configurato lato dashboard o in `wrangler.jsonc`.

**Soluzione adottata (2026-09-28): un secondo Worker, piccolo e scritto a mano, in `cron-worker/`** — non generato da OpenNext, quindi può avere un vero Cron Trigger nativo. Vedi Fase 6bis per il deploy. (Prima di questa soluzione, in una versione intermedia, i due cron erano invocati da workflow GitHub Actions schedulati — abbandonati per restare interamente dentro l'infrastruttura Cloudflare, vedi Spec Change Log di `spec-10-12-sincronizzazione-fipav-cron.md`.)

## Fase 6bis — Deploy del Worker `cron-worker` (sincronizzazione FIPAV + promemoria Certificati Medici) `[ ]`

`cron-worker/` è un Worker Cloudflare **separato e minimo** (proprio `wrangler.jsonc`, nessuna dipendenza da Next.js/OpenNext) con due Cron Trigger nativi:
- `0,15,30,45 0,1 * * *` → ciclo notturno di sincronizzazione FIPAV alle **2:00 ora italiana** (richiesta utente 2026-10-01, prima era ogni 10 minuti con cadenza configurabile da `/app/impostazioni`, ora tolta). I Cron Trigger sono in UTC: le 2:00 di Roma sono 00:00 UTC con l'ora legale e 01:00 UTC con l'ora solare, quindi il trigger scatta in entrambe le ore e il Worker procede solo se a Roma sono le 2 (le altre invocazioni escono subito, senza chiamare l'app). Il Worker chiama `app/api/cron/sincronizza-fipav?dal=…` in sequenza: **un Campionato per chiamata**, **1 minuto di pausa** tra l'uno e l'altro, finché la risposta dice `rimanenti: 0`. Un'invocazione ha al massimo 15 minuti di tempo reale (limite Cloudflare, tutti i piani): il giro si ferma dopo ~12 minuti (≈ 13 Campionati) e le invocazioni delle 2:15/2:30/2:45 riprendono dai Campionati non ancora fatti (o ritentano quelli falliti). ⚠️ "Trigger now" da dashboard fuori dalle 2:00 di Roma non fa nulla (log "sincronizza-fipav saltato"): per un test, `curl -H "Authorization: Bearer $CRON_SECRET" "<url>/api/cron/sincronizza-fipav?dal=<ISO>"`.
- `0 6 * * *` (una volta al giorno, 6:00 UTC = 7:00 CET/8:00 CEST) → chiama `app/api/cron/promemoria-certificati` — l'endpoint confronta i giorni alla scadenza per data di calendario, non per timestamp: una seconda esecuzione nello stesso giorno rimanderebbe lo stesso promemoria a Dirigenti e famiglie collegate.

**Setup (una tantum):**

1. Dalla cartella `cron-worker/`, o dalla radice del progetto: `npx wrangler secret put CRON_SECRET --config cron-worker/wrangler.jsonc` — incolla lo stesso segreto già in `.env.production`/Fase 5 (Cloudflare Worker principale).
2. `npx wrangler secret put CRON_ENDPOINT_URL --config cron-worker/wrangler.jsonc` — l'URL pubblico dell'app in produzione, es. `https://societa-manager.dmnet2000.workers.dev` (senza slash finale, o con — `cron-worker/src/index.ts` lo rimuove comunque).
3. Deploy: `npm run cron-worker:deploy` (equivalente a `wrangler deploy --config cron-worker/wrangler.jsonc`) — crea/aggiorna il Worker `societa-manager-cron` e registra i due Cron Trigger su Cloudflare automaticamente (nessun passaggio manuale da dashboard).
4. Un cambio di schedule/logica (orario del ciclo notturno, pausa tra Campionati) richiede un nuovo `npm run cron-worker:deploy` — non c'è un pannello Admin. **Ordine di deploy**: prima l'app principale (la route richiede il nuovo parametro `dal`), poi `cron-worker`; fino al deploy del Worker, il vecchio battito ogni 10 minuti riceve un `400 PARAMETRO_DAL_NON_VALIDO` innocuo.

⚠️ **Stesso schema di incidente silenzioso della Fase 3ter**: l'endpoint `promemoria-certificati` risponde sempre `200` anche quando nessuna email parte davvero — SMTP non configurato (`/app/smtp`), nessun Utente con Ruolo Dirigente, o nessun Certificato che cade esattamente a 30/7 giorni dalla scadenza nel giorno dell'esecuzione producono tutti un riepilogo silenzioso (`inviati: 0`), mai un errore visibile. Controllare i log del Worker (`npx wrangler tail --config cron-worker/wrangler.jsonc`, o la dashboard Cloudflare) per il corpo della risposta (`processati`/`inviati`/`falliti`), non solo che l'invocazione sia andata a buon fine.

**Per testare davvero l'invio del promemoria** (un giorno qualunque quasi certamente non ha un Certificato esattamente a 30 o 7 giorni dalla scadenza): impostare temporaneamente `dataFineValidita` di un Certificato di prova a oggi+30 o oggi+7, poi far scattare manualmente il Cron Trigger da dashboard Cloudflare (**Worker `societa-manager-cron` → Triggers → Cron Triggers → Trigger now**, sull'espressione `0 6 * * *`), verificare `inviati: 1` nei log, poi ripristinare la data originale.

## Fase 7 — Deploy di verifica ed esposizione pubblica `[ ]`

Il build/deploy tecnico va a buon fine (verificato dopo l'upgrade a Workers Paid), ma resta da completare Fase 5 (variabili runtime) prima che l'app funzioni davvero end-to-end. Poi verificare:

- [ ] Build va a buon fine su Cloudflare (log della dashboard)
- [ ] Login funziona (Supabase Auth, redirect corretti da `middleware.ts`)
- [ ] Connessione DB funziona (una pagina che legge dati via Prisma)
- [ ] Upload Storage funziona (es. certificato medico o logo)
- [ ] Worker `cron-worker` deployato (Fase 6bis) e i suoi due Cron Trigger risultano attivi su Cloudflare (dashboard del Worker `societa-manager-cron` → Triggers)
- [ ] Un "Trigger now" manuale su ciascuno dei due Cron Trigger (per `sincronizza-fipav` solo durante le 2:00 di Roma, altrimenti usare il `curl` della Fase 6bis) risponde con un corpo coerente nei log (`sincronizza-fipav`: `eseguito`/`campionatoId`/`esito`/`rimanenti`; `promemoria-certificati`: `processati`/`inviati`/`falliti` — non solo l'assenza di errore, vedi l'avviso in Fase 6bis)

**Esposizione pubblica dell'app**, due strade:

1. **Sottodominio `workers.dev`** (automatico, gratis): `societa-manager.<account>.workers.dev`, va abilitato la prima volta nelle impostazioni del Worker se non già attivo — nessuna configurazione DNS.
2. **Dominio personalizzato**: il dominio deve avere la zona DNS su Cloudflare (gratis aggiungerlo, anche senza piano a pagamento del dominio), poi **Settings → Domains & Routes → Add Custom Domain** nel progetto Worker — record DNS e certificato SSL creati automaticamente.

## Fase 8 — Story 22.1: Cloudflare Web Analytics `[ ]`

1. Account Cloudflare → **Analytics & Logs → Web Analytics → Aggiungi un sito** (dominio di produzione) → copiare il `token` dal tag JS mostrato (`data-cf-beacon='{"token": "..."}'`). Non è un segreto (pensato per essere incluso lato client), ma va comunque impostato come le altre `NEXT_PUBLIC_*` di questo progetto: aggiungerlo alla stessa lista della Fase 5 (**Settings → Variables and Secrets**) come `NEXT_PUBLIC_CLOUDFLARE_ANALYTICS_TOKEN` — stesso meccanismo già verificato funzionante per `NEXT_PUBLIC_SUPABASE_URL`/`NEXT_PUBLIC_SUPABASE_ANON_KEY` sopra, non una Build variable di Fase 2.
2. **Attenzione ai deploy di anteprima** (Fase 2, punto 5: ogni branch/PR genera un deploy automatico): se le Variables and Secrets sono condivise a livello di intero progetto Worker (non scoping per ambiente), ogni visita a un URL di anteprima durante test/QA finisce nella STESSA dashboard Web Analytics della produzione, sporcando le statistiche. Se questo diventa un problema reale, valutare un secondo "sito" Web Analytics dedicato all'ambiente di anteprima (token diverso) o l'uso degli Environment separati di Cloudflare Workers Builds (non ancora configurati da questo progetto).
3. Dopo il deploy, verificare (DevTools → Network, su una pagina pubblica) la richiesta a `static.cloudflareinsights.com/beacon.min.js` - se assente, il token non è stato propagato in fase di build (mai a runtime per una `NEXT_PUBLIC_*`, vedi Fase 5 sopra).

## Ambiente di prova — progetto Supabase di prova + worker `societa-manager-preview` `[ ]`

Nato con la story 2.1 del referto elettronico tornei (2026-10-27): l'app tablet in modalità `prova` chiama `/api/tablet/v1/*` su questo worker. **Mai** collegarlo al database o al progetto Supabase di produzione.

1. **Progetto Supabase di prova**: Dashboard Supabase → nuovo progetto, regione EU, piano gratuito. Raccogliere le stesse variabili della Fase 1 (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `DIRECT_URL` con `sslmode=require`), più un `CRON_SECRET` diverso da quello di produzione.
2. **Migrazioni**: `DIRECT_URL="<session pooler del progetto di prova, ?sslmode=require>" npx prisma migrate deploy`. Verifica: `npx prisma migrate status` con la stessa `DIRECT_URL` dice che lo schema è aggiornato, e le migrazioni elencate coincidono con le cartelle di `prisma/migrations`; nella dashboard (Table Editor / Authentication → Policies) la RLS risulta attiva sulle stesse tabelle della produzione.
3. **Utente di prova**: Authentication → Users → Add user → email e password, "Auto confirm". È l'utente con cui si fa il login sul tablet.
4. **Segreti del worker di preview** (solo valori di prova), uno per uno:

   ```bash
   npx wrangler secret put NEXT_PUBLIC_SUPABASE_URL --config wrangler.preview.jsonc
   npx wrangler secret put NEXT_PUBLIC_SUPABASE_ANON_KEY --config wrangler.preview.jsonc
   npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY --config wrangler.preview.jsonc
   npx wrangler secret put DATABASE_URL --config wrangler.preview.jsonc
   npx wrangler secret put CRON_SECRET --config wrangler.preview.jsonc
   ```

5. **Build e deploy da Windows** (decisione 2026-10-27; richiede la Modalità sviluppatore, vedi "Limite Windows" in Fase 4).

   ⚠️ **Il build incorpora i file `.env*` della cartella.** `next build` inlinea le `NEXT_PUBLIC_*` lette da `.env`, `.env.production`, `.env.local`; in più `opennextjs-cloudflare build` copia **tutte** le variabili di quei file nel bundle del worker (`.open-next/cloudflare/next-env.mjs`) come valori di riserva per quelle non impostate su Cloudflare. Un build lanciato nella cartella di sviluppo, dove c'è `.env.production`, porterebbe nel worker di preview le chiavi e il database di **produzione**. Quindi il build si fa in un worktree separato che contiene solo i valori di prova:

   ```powershell
   git worktree add ..\societa-manager-prova <branch>
   cd ..\societa-manager-prova
   # .env.production con i SOLI valori di prova (gitignored); nessun .env né .env.local
   # postinstall lancia `prisma generate`: prisma.config.ts legge DIRECT_URL
   # (dotenv legge solo .env, che qui non c'è), quindi va impostata nella shell.
   # Anche questa è la DIRECT_URL del progetto di PROVA, mai quella di produzione.
   $env:DIRECT_URL="<session pooler del progetto di prova, ?sslmode=require>"
   npm ci
   npx opennextjs-cloudflare build
   npx wrangler deploy --config wrangler.preview.jsonc
   ```

   Prima del deploy, controllare che `.open-next/cloudflare/next-env.mjs` contenga solo l'URL del progetto di prova.
6. **Verifica**: `curl -i https://societa-manager-preview.<account>.workers.dev/api/tablet/v1/gare` → `401` con corpo JSON `{"error":{"code":"NON_AUTENTICATO",…}}`, mai un redirect a `/accedi`. Dalla story 2.2 serve anche l'header `-H "X-App-Versione: 1"`: senza, la risposta è `426` `APP_OBSOLETA`.
7. **Versione minima dell'app tablet** (story 2.2, opzionale; vale per preview e produzione). Variabili del worker, non segreti (Settings → Variables and Secrets, oppure `vars` nel wrangler):

   | Variabile | Significato | Default |
   | --- | --- | --- |
   | `TABLET_APP_VERSIONE_MINIMA` | Versione di protocollo minima accettata dall'API del tablet (header `X-App-Versione`, intero positivo). Sotto il minimo → `426 APP_OBSOLETA`. Un valore non valido vale 1 (con un avviso nel log). | assente = `1` |
   | `TABLET_APK_URL` | Dove scaricare il nuovo APK, citato nel messaggio di `APP_OBSOLETA`. Se assente, il messaggio dice di chiedere il nuovo APK all'organizzatore. | assente |

   Per rifiutare le APK vecchie basta alzare `TABLET_APP_VERSIONE_MINIMA` sul worker (e, se c'è, impostare `TABLET_APK_URL`): non serve ricompilare né l'app né il worker.

## Referto elettronico tornei — rilascio in produzione `[x]`

Fatto il 2026-11-15 (story 2.10 dell'initiative referto-elettronico). Riferimento per i rilasci successivi dell'app tablet e dell'API `/api/tablet/v1/*`.

1. **Il codice arriva in produzione da solo** con il merge su `main` (Fase 2). Quindi una story del referto con una migrazione segue la Fase 3bis: `scripts\migrate-produzione.bat` (mostra le migrazioni in sospeso e chiede conferma) **prima** o insieme al merge. Migrazioni dell'epic tablet: `20261110000000_add_tablet_ruolo`, `20261112000000_add_assegnazioni_tablet`. Migrazioni dell'epic pre-gara e rose (epic 3): `20261115000000_add_parametri_formato`, `20261116000000_add_rose_squadra`, `20261120000000_add_cancella_rose_edizione`.
2. **APK di produzione** (repo `referto-tornei`): `.env.produzione` (gitignored) con le sole `VITE_API_URL` (URL del sito, senza slash finale), `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (chiave pubblica). Poi `npm run android:produzione`, `gradlew assembleRelease` (se il daemon Gradle si chiude da solo: `--no-daemon`), `apksigner verify`, `adb install -r`. Prima di installare, controllare che negli asset dell'APK ci sia l'URL di produzione e non quello della preview.
3. **Tablet**: Amministrazione → "Nuovo tablet" (nome e password scelti dall'Admin). Gare assegnate da Torneo → Edizione → "Tablet del referto".
4. **Verifica di sicurezza** (la lancia l'Admin con le password di due tablet; sul database solo lettura. Dalla story 3.10 controlla anche le rose e i parametri: le righe delle rose lette dal tablet via PostgREST devono essere solo quelle delle sue gare, le rotte `rose` e `parametri` rifiutano le gare non assegnate, e i tentativi di scrittura su rose di altre squadre sono rifiutati. Dalla story 4.11 controlla anche risultati dei set e backup del referto: `PUT risultati-set/1`, `PUT backup` e `GET backup` rifiutano le gare non assegnate e le epoche diverse da quella corrente, rispondono per le gare del tablet con l'epoca corrente (PUT: `400 VALIDATION`; GET: `200`, di cui si controlla solo la forma) e danno `401` con la sola chiave pubblica; le tabelle `risultati_set_referto` e `backup_referto` devono essere negate via PostgREST (lettura, PATCH, DELETE, POST; tablet e chiave pubblica) e avere nel database RLS attiva, nessuna policy e nessun privilegio per `anon` e `authenticated`. Dalla story 5.10 controlla anche chiusura del referto e PDF archiviato: `PUT chiusura` e `PUT pdf-referto` seguono le stesse regole delle rotte di 4.11 (gara non assegnata o epoca diversa rifiutate, `400 VALIDATION` con corpo non valido per le gare del tablet, `401` con la sola chiave pubblica); il bucket privato `referti-pdf` deve essere negato a tablet e chiave pubblica (elenco, download firmato e per URL pubblico, upload POST/PUT con un file di testo, eseguiti solo se il catalogo conferma che il bucket accetta soltanto `application/pdf`; l'elenco vuoto vale solo se nel bucket ci sono file; la DELETE non si prova dal vivo, risponderebbe `200 []` in ogni caso, e la copre il controllo delle policy; i file non si leggono mai) e nel database deve essere privato, con limite e solo `application/pdf` e solo policy SELECT/DELETE riservate ad `ADMIN`/`DIRIGENTE` (mai INSERT/UPDATE/ALL, mai `TABLET`); le colonne `referto*` di `partite_torneo` e `datiRefertoCancellatiIl` di `edizioni_torneo` non si leggono né scrivono via PostgREST (GET, PATCH, DELETE con id inesistente), le due tabelle hanno RLS, nessuna policy e nessun privilegio client, e `cancella_rose_edizione` non ha EXECUTE per `anon` e risponde `FORBIDDEN` al tablet. Elenco e download sono «non verificabili» finché non c'è almeno un PDF archiviato. Se il tablet non ha gare assegnate, o non ce ne sono di non assegnate, i controlli relativi risultano "non verificabili", non superati (e da soli non cambiano il codice di uscita): lanciarla con un tablet che ha almeno una gara. Questi tentativi sono innocui per costruzione e non scrivono nulla, neanche se l'accesso fosse aperto):

   ```powershell
   node scripts\verifica-sicurezza-tablet.mjs --env .env.production --api https://societa-manager.dmnet2000.workers.dev --con-disattivazione
   ```

   Richiede Node >= 22.18. Esito del 2026-11-15: tutte le tabelle negate o filtrate (58 negate, 26 vuote con righe nel database), bucket privati protetti, gare uguali alle assegnazioni, disattivazione rispettata; 10 voci "lette" dall'elenco dei file di 5 bucket pubblici, da correggere con la Story 11.6 (`_bmad-output/planning-artifacts/epics.md`).
   Esito del 2026-11-21 (story 3.12, un solo tablet, senza `--con-disattivazione`, lanciata con `segreti\verifica-sicurezza-produzione-3-12.bat`): 11 ok, 63 negate, 26 vuote; rose e parametri di gare non assegnate rifiutati (409 RIASSEGNATA), scritture sulle rose rifiutate (403/400); restano solo le stesse 10 voci "lette" dei bucket pubblici (Story 11.6), per cui il codice di uscita e' 1.
   Esito del 2026-12-20 (story 5.10, un solo tablet `tablet1` con 1 gara, senza `--con-disattivazione`): 74 ok, 64 negate, 26 vuote, 13 non verificabili, 10 "lette". Tutti i controlli di chiusura e PDF superati: `PUT chiusura` e `PUT pdf-referto` rifiutano epoca diversa e gara non assegnata (409 RIASSEGNATA), danno 400 VALIDATION sulla gara del tablet e 401 senza token; bucket `referti-pdf` privato con solo SELECT/DELETE per ADMIN/DIRIGENTE; colonne del referto di `partite_torneo` ed `edizioni_torneo` negate via PostgREST (403 tablet, 401 chiave pubblica), tabelle con RLS e senza policy ne' privilegi client; `cancella_rose_edizione` FORBIDDEN al tablet e senza EXECUTE per `anon`. Non verificabili: elenco e download di `referti-pdf` (bucket ancora vuoto) e gli upload di prova, a cui Storage risponde 400 rifiutando il tipo `text/plain` prima di guardare le policy (le copre il controllo del catalogo); `tutori_atleta` vuota. Le 10 voci "lette" sono sempre e solo quelle note dei bucket pubblici (Story 11.6), quindi codice di uscita 1.
5. Variabili `TABLET_APP_VERSIONE_MINIMA` e `TABLET_APK_URL`: vedi il punto 7 di "Ambiente di prova"; in produzione non sono impostate (minimo 1).
6. **Rilascio dell'epic 3** (story 3.12, 2026-11-21): APK di produzione compilato da `referto-tornei` `b2e5371` (copia in `C:\d\bmad-project\apk\referto-tornei-produzione-3.12.apk`). Prova dal vivo su un'Edizione passata (2026 U17) con rose dai nomi finti: rosa confermata su una gara e ritrovata precompilata su un'altra gara con la stessa squadra, rosa senza libero rifiutata, "Inizia la gara" bloccato senza segnapunti/sorteggio, "Cambi per set" cambiato dall'Admin e visto sul tablet dopo "Aggiorna" (poi rimesso a 8).
7. **Privacy delle rose (GDPR)**: a fine torneo l'Admin preme "Cancella le rose" nella pagina dell'Edizione (funzione `cancella_rose_edizione`, solo ADMIN). Il tablet svuota la sua copia locale con "Esci" e per le gare non piu' assegnate. Usato anche per la pulizia dopo la prova del 2026-11-21.
   **Dalla story 5.7** (PDF del referto): la migrazione `20261215000000_add_referti_pdf` va applicata (prova, poi produzione) **prima** del merge. Crea il bucket privato `referti-pdf` (da non creare a mano) con 4 policy su `storage.objects`: SELECT e DELETE per ADMIN e DIRIGENTE, nessuna INSERT/UPDATE e nessuna policy per TABLET; dopo la migrazione controllarlo nella dashboard di Storage. Il caricamento usa `SUPABASE_SERVICE_ROLE_KEY`, gia' presente sul worker. Da questa migrazione "Cancella le rose" cancella anche backup, risultati dei set e PDF dell'Edizione, e da quel momento i tablet non possono piu' scrivere per quell'Edizione (non si annulla). Il PR dell'app (`referto-tornei`) si unisce dopo questo: la sua verifica del contratto confronta con `main`.
   **Dalla story 5.8** (pulizia dei dati): nessuna migrazione, va solo il deploy del worker. Backup e risultati dei set di una gara si cancellano appena la gara e' registrata (dal tablet o a mano) e il suo PDF e' archiviato; una gara "chiusa, non registrata" li tiene finche' l'Admin non la registra a mano. Le gare chiuse prima del deploy, e quelle in cui la pulizia e' fallita dopo il form senza un nuovo salvataggio, restano fino a "Cancella le rose". Controllo (SQL Editor, sola lettura): per le gare chiuse dopo il deploy i due conteggi devono dare 0.

   ```sql
   with concluse as (
     select id from partite_torneo
     where "refertoRegistroId" is not null
       and ("refertoStatoChiusura" is null or "refertoStatoChiusura" in ('REGISTRATA', 'REGISTRATA_A_MANO'))
       and "refertoPdfPercorso" is not null and "refertoPdfArchiviatoIl" is not null
   )
   select
     (select count(*) from backup_referto where "partitaTorneoId" in (select id from concluse)) as backup,
     (select count(*) from risultati_set_referto where "partitaTorneoId" in (select id from concluse)) as risultati_set;
   ```
8. **Rilascio dell'epic 4, gara al tavolo** (story 4.13, 2026-11-29). Migrazioni dell'epic: `20261121000000_add_risultati_set_referto`, `20261126000000_add_backup_referto`. APK di produzione da `referto-tornei` `09190a4` (copia in `C:\d\bmad-project\apk\referto-tornei-produzione-4.13b.apk`), portale `3c22c31`. Prova dal vivo: gara intera sul tablet vero (25-19, 25-13) con il Wi-Fi staccato e riattaccato e un'osservazione. Sul server il backup ha 92 eventi, numerati da 1 a 92 senza buchi né doppioni, e i risultati dei due set sono allineati (`seqFinale` 50 e 92). Verifica di sicurezza con `--con-disattivazione`: 49 ok, 64 negate, 26 vuote, 1 non verificabile (`tutori_atleta`, tabella vuota), 10 "lette", sempre e solo le voci note dei bucket pubblici (Story 11.6), quindi codice di uscita 1. La verifica disattiva il tablet indicato: riattivarlo dal sito.
   Controllo di una gara giocata (SQL Editor di Supabase, sola lettura, nessun nome nel risultato; mostra l'ultima gara sincronizzata):

   ```sql
   select b.epoca, b."ultimoSeq", b."updatedAt",
     count(*) as eventi, min((e->>'seq')::int) as primo, max((e->>'seq')::int) as ultimo,
     count(distinct e->>'seq') as distinti,
     count(*) filter (where e->>'tipo' = 'OSSERVAZIONE') as osservazioni,
     (select string_agg("numeroSet" || ') ' || casa || '-' || ospite || ' seq ' || "seqFinale", '; ' order by "numeroSet")
        from risultati_set_referto r where r."partitaTorneoId" = b."partitaTorneoId") as risultati
   from backup_referto b, jsonb_array_elements(b.blob::jsonb -> 'eventi') as e
   group by b.id
   order by b."updatedAt" desc
   limit 1;
   ```
9. **Rilascio dell'epic 5, chiusura del referto** (story 5.12, 2026-12-21). APK di produzione da `referto-tornei` `dc0a304`, copia in `C:\d\bmad-project\apk\referto-tornei-produzione-5.12.apk`, stessa chiave della 4.13. Va compilato con il JDK 21 (`JAVA_HOME`), perché con il JDK 17 `assembleRelease` fallisce con «invalid source release: 21». Portale `395b397`; nessuna migrazione nuova da applicare.
   - **Tablet:** due SM-T535 con LineageOS 18.1 userdebug, account `tablet1` e `tablet2`. Crash all'avvio in 6 avvii su 32, 5 dei quali in `EmojiCompatInit`; se succede, basta riaprire l'app.
   - **Edizione finta e partite:** edizione «Prova referto 5.12», anno **2000**. L'anno corrente è già occupato (una sola edizione per anno), e un anno più alto la renderebbe l'«edizione corrente». Categoria con 3+3 squadre: le semifinali nascono solo da «Genera tabellone», dopo tutti i risultati di girone. Due semifinali chiuse una per tablet (una con la firma del 1° arbitro offline, inviata dopo il nuovo accesso), poi la finale generata da sola, giocata 2-1 con il set decisivo. Risultato, refertista e PDF sono arrivati senza inserimenti a mano. Le copie temporanee dei risultati dei set e del backup sono state cancellate dopo la chiusura. Il PDF scaricato dall'Admin è completo, con le 7 firme.
   - **Cancellazione:** «Cancella le rose dell'Edizione» toglie rose, dati delle gare e PDF (bucket vuoto). Poi, in quest'ordine: partite («Cancella tutte le partite»), squadre, categoria, edizione. L'edizione non si cancella con categorie collegate, né la categoria con squadre. Dopo, nel DB non resta nulla dell'edizione finta.
   - **Verifica di sicurezza** (dopo la cancellazione, `tablet1`): 74 ok, 64 negate, 26 vuote, 13 non verificabili, 10 "lette". È identica alla 5.10: le 10 voci "lette" sono sempre e solo i bucket pubblici (Story 11.6). I controlli di `referti-pdf` restano non verificabili perché il bucket è di nuovo vuoto.
   - **Da sapere per la palestra:**
     - Il token del tablet dura circa 1 ora e non si rinnova. Il tablet lo segnala con «Non collegato: i risultati si inviano dopo l'accesso»: basta rientrare, non si perde nulla.
     - Sulla ROM userdebug la WebView espone il debug remoto via USB: tenere spento il debug USB.
     - In deferred-work anche: il fix di `EmojiCompatInitializer` e `allowBackup` nell'APK.
10. **Rilascio dell'epic 6, nuova grafica e partita di allenamento** (story 6.7 e 6.8, 2026-12-29). APK di produzione dal codice di `referto-tornei` `cb2f55a`, copia in `C:\d\bmad-project\apk\referto-tornei-produzione-6.8.apk` (md5 `a84bcea7c35c7a9759a2b692722285f0`), stessa chiave della 5.12, compilato con il JDK 21. Nessuna modifica al portale e nessuna migrazione.
    - **Tablet:** installato con `adb install -r` su tutti e due gli SM-T535, senza cancellare i dati: il tablet 2 passa dalla 5.12, il tablet 1 dalla 6.7 (la stessa grafica, senza allenamento). Dati locali identici prima e dopo.
    - **Partita di allenamento:** dalla schermata di accesso, pulsante «Allenamento» in alto a destra. Non servono password né gare sul portale. Non invia e non salva nulla: se si chiude l'app, l'allenamento si perde. Il PDF ha la scritta «ALLENAMENTO».
    - **Prova sul tablet 2:** partita breve intera (2-0), 7 firme, PDF aperto in Acrobat, nessuna chiamata di rete, dati del tablet invariati.
    - **Avvio:** `EmojiCompatInitializer` non è più nell'APK. Con la 6.7 sul tablet 1, 9 avvii riusciti su 10; l'altro è un crash nativo del componente grafico (`Chrome_InProcGp`): basta riaprire l'app.
    - **Da sapere:** al primo PDF aperto Acrobat mostra un avviso sulla condivisione dei dati con Adobe: deciderlo prima del torneo. Per fare pratica usare l'allenamento, non le gare vere: un referto di prova chiuso su una gara vera lascia sul portale il PDF e lo stato di chiusura.

11. **Iscrizione delle squadre al Torneo** (epic 29, versione essenziale, 2027-01-02). Solo portale, nessun nuovo APK.
    - **Prima del merge:** applicare in produzione la migrazione `20270102000000_add_iscrizioni_torneo` (solo aggiunte). Il merge su `main` pubblica il sito, che senza la migrazione darebbe errore nelle pagine del Torneo.
    - **Per aprire:** Torneo → Edizione → «Iscrizioni delle squadre» → «Iscrizioni aperte», solo ADMIN. Una sola Edizione aperta alla volta. Il modulo è su `/torneo/iscrizione`.
    - **Privacy:** prima di aprire, scrivere l'informativa (titolare, contatto, durata della conservazione). A torneo finito eliminare le richieste.
    - **Consigliato:** su Cloudflare una regola di rate limiting sui POST verso `/torneo/iscrizione`.

## Riferimenti

- Architettura completa: `_bmad-output/planning-artifacts/architecture/architecture-societa-manager-2026-07-13/ARCHITECTURE-SPINE.md` (AD-7 Cron, AD-11 Ruoli/Middleware, stack Cloudflare)
- `.env.example` per l'elenco delle variabili richieste
- `README.md` → sezione "Deploy in produzione" e "Convenzioni di sviluppo" per il riepilogo rapido
