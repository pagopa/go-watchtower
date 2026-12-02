# Architettura

[← Torna al README](../../README.md)

## Struttura del monorepo

```
go-watchtower/
├── packages/
│   ├── shared/              # Costanti, tipi, label e logica di dominio condivisi (zero I/O)
│   │   └── src/
│   │       ├── constants/   # Enum applicativi (tipi/stati analisi, azioni audit, priorità, …)
│   │       ├── types/       # Tipi condivisi (analisi, permessi, impostazioni, paginazione, …)
│   │       ├── labels/      # Etichette in italiano per la UI
│   │       ├── utils/       # Logica pura: risoluzione priorità, classificazione eventi, diff, date
│   │       └── validation/  # Motore di regole di validità e qualità delle analisi
│   │
│   ├── database/            # Prisma: schema, migrazioni, seed, client generato
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   ├── migrations/  # Migrazioni SQL versionate
│   │   │   ├── seed.ts      # Seed di sistema (idempotente)
│   │   │   └── run-sql.ts   # Runner SQL generico (seed di istanza)
│   │   ├── scripts/         # Import di analisi storiche da CSV
│   │   ├── prisma.config.ts
│   │   └── src/             # Esporta il client Prisma configurato con adapter-pg
│   │
│   ├── backend/             # API REST Fastify
│   │   ├── src/
│   │   │   ├── config/      # Lettura e validazione delle variabili d'ambiente
│   │   │   ├── plugins/     # CORS, JWT, Google OAuth, rate limit, Swagger, audit
│   │   │   ├── routes/      # Un modulo per dominio (auth, products, analyses, reports, …)
│   │   │   ├── services/    # Auth, token, permessi, priorità, scoring, audit
│   │   │   ├── schemas/     # Schemi TypeBox comuni
│   │   │   ├── scripts/     # Script di manutenzione (rescore delle analisi)
│   │   │   └── utils/
│   │   ├── test/            # Test unitari (node:test)
│   │   ├── Dockerfile       # Immagine di produzione (esegue le migrazioni all'avvio)
│   │   └── Dockerfile.dev
│   │
│   ├── frontend/            # Applicazione Next.js
│   │   ├── src/
│   │   │   ├── app/
│   │   │   │   ├── (authenticated)/  # Pagine protette (dashboard, analisi, report, impostazioni, …)
│   │   │   │   ├── login/
│   │   │   │   └── api/auth/         # Route handler di NextAuth
│   │   │   ├── components/  # UI (layout, data-table, analysis, primitive Radix)
│   │   │   ├── hooks/       # Permessi, preferenze, colonne, ordinamento, punteggi
│   │   │   ├── lib/         # Client API, configurazione auth, query key, utility
│   │   │   ├── providers/
│   │   │   └── types/
│   │   ├── e2e/             # Test Playwright
│   │   └── Dockerfile       # Build standalone di Next.js
│   │
│   └── slack-ingestor/      # Lambda che trasforma i messaggi Slack in AlarmEvent
│       ├── src/
│       │   ├── handler.ts   # Entry point della Lambda
│       │   ├── config.ts    # Registro dei canali Slack monitorati
│       │   ├── parsers/     # Un parser per sorgente (amazon-q, opsgenie, email-sns, jsm)
│       │   ├── cursor-store.ts
│       │   ├── alarm-resolver.ts
│       │   └── run-local.ts # Esecuzione locale (non inclusa nella Lambda)
│       └── Dockerfile       # Immagine Lambda arm64
│
├── scripts/                 # Script operativi (inventario AWS, deploy, sync DB)
├── docs/                    # Documentazione e asset (logo)
├── docker-compose.yml       # Stack completo in locale (postgres + backend + frontend)
├── docker-compose.dev.yml   # Override di sviluppo per il backend
├── docker-compose.prod.yml  # Stack di produzione (immagini da ECR)
├── eslint.config.mjs
├── tsconfig.base.json
└── pnpm-workspace.yaml
```

## Grafo delle dipendenze

```
frontend        → shared
backend         → shared + database
slack-ingestor  → shared + database
database        → shared
shared          → (nessuna dipendenza interna)
```

Ordine di build: **`shared` → `database` → `backend` / `slack-ingestor`**. È lo stesso ordine seguito dai Dockerfile.

## Flusso dei dati

```
                    ┌─────────────────────┐
 Canali Slack  ───▶ │   slack-ingestor    │  (AWS Lambda)
 di monitoraggio    │  parser per sorgente│
                    └──────────┬──────────┘
                               │ AlarmEvent (+ priorità risolta)
                               ▼
                    ┌─────────────────────┐
                    │     PostgreSQL      │
                    └──────────▲──────────┘
                               │ Prisma
                    ┌──────────┴──────────┐
                    │  backend (Fastify)  │  /auth, /api/*, /health, /docs
                    └──────────▲──────────┘
                               │ REST + JWT
                    ┌──────────┴──────────┐
 Operatori    ───▶  │ frontend (Next.js)  │  proxy /watchtower-api/* → backend
                    └─────────────────────┘
```

1. Lo `slack-ingestor` legge i nuovi messaggi dei canali configurati a partire dall'ultimo cursore salvato.
2. Il parser della sorgente estrae nome dell'allarme, istante, account e regione AWS, descrizione e motivo.
3. L'evento viene associato all'allarme censito del prodotto (se esiste) e gli viene assegnata una priorità con le regole attive.
4. Gli operatori, dal frontend, vedono gli eventi e creano o aggiornano le **analisi** collegate.
5. Il backend valida l'analisi, ne calcola il punteggio di qualità e scrive un evento nell'audit log.
6. I report aggregano analisi ed eventi per calcolare MTTA, KPI e carico di lavoro.

## Backend

`packages/backend` è un'API Fastify 5 in ESM. `src/app.ts` registra plugin e route in quest'ordine:

| Plugin                 | Ruolo                                                                                  |
| ---------------------- | -------------------------------------------------------------------------------------- |
| `rate-limit`           | 100 richieste/minuto globali; 5/minuto sul login; 60/minuto sul refresh                 |
| `cors`                 | Origini consentite: `FRONTEND_URL` e `http://localhost:3002`, con credenziali          |
| `jwt`                  | Verifica degli access token                                                            |
| `google-oauth`         | Flusso OAuth 2.0 con Google                                                            |
| `swagger`              | Spec OpenAPI 3.1 e Swagger UI su `/docs`                                               |
| `audit`                | Scrittura degli eventi di sistema                                                       |

Le route sono raggruppate per dominio:

| Prefisso    | Modulo                  | Contenuto                                                              |
| ----------- | ----------------------- | ---------------------------------------------------------------------- |
| `/`         | `health`                | `GET /health` con stato della connessione al database                  |
| `/auth`     | `auth`                  | `login`, `refresh`, `logout`, `logout-all`, `me`, `sessions`, callback Google OAuth |
| `/api`      | `products`              | Prodotti, ambienti, risorse, runbook, azioni finali, downstream, allarmi ignorati, opzioni di filtro |
| `/api`      | `analyses`              | Elenco, dettaglio, creazione/modifica, statistiche, metadati, export CSV/JSON |
| `/api`      | `alarms`                | Catalogo degli allarmi per prodotto                                    |
| `/api`      | `alarm-events`          | Eventi di allarme ingeriti                                             |
| `/api`      | `priority-levels`       | Livelli di priorità                                                    |
| `/api`      | `alarm-priority-rules`  | Regole di assegnazione della priorità                                  |
| `/api`      | `ignore-reasons`        | Motivi di esclusione                                                   |
| `/api`      | `resource-types`        | Tipi di risorsa                                                        |
| `/api`      | `reports`               | `daily-activity`, `monthly-kpi`, `mtta-trend`, `alarm-ranking`, `operator-workload`, `yearly-summary` |
| `/api`      | `users`, `permissions`  | Utenti, ruoli e permessi                                               |
| `/api`      | `settings`              | Impostazioni di sistema                                                |
| `/api`      | `system-events`         | Consultazione dell'audit log                                           |

Altri dettagli utili:

- Ogni richiesta ha un ID (header `x-request-id`, generato se assente) che compare nei log.
- In sviluppo i log sono formattati da `pino-pretty`; in produzione sono JSON a livello `info`.
- All'avvio, e poi ogni 6 ore, il server elimina i refresh token scaduti o revocati.
- I permessi effettivi di un utente sono messi in cache in memoria per 2 minuti.
- Lo script `rescore` ricalcola il punteggio di qualità di tutte le analisi esistenti (utile dopo una modifica alle regole di validazione).

## Frontend

`packages/frontend` è un'app Next.js 16 con App Router, output `standalone` e Turbopack in sviluppo. La root `/` reindirizza a `/dashboard`.

| Sezione         | Percorsi                                                                                       |
| --------------- | ---------------------------------------------------------------------------------------------- |
| Dashboard       | `/dashboard`                                                                                   |
| Eventi allarme  | `/alarm-events`                                                                                |
| Analisi         | `/analyses`                                                                                    |
| Allarmi         | `/alarms/[productId]/[alarmId]`                                                                |
| Prodotti        | `/products`, `/products/new`, `/products/[id]`, `/products/[id]/edit`                          |
| Report          | `/reports`, `/reports/daily-activity`, `/reports/monthly-kpi`, `/reports/mtta-trend`, `/reports/alarms`, `/reports/operators`, `/reports/yearly-summary` |
| Utenti e ruoli  | `/users`, `/users/new`, `/users/[id]`, `/users/[id]/edit`, `/roles`                            |
| Impostazioni    | `/settings/parameters`, `/settings/priority-levels`, `/settings/ignore-reasons`, `/settings/resource-types`, `/settings/system-events` |
| Profilo         | `/profile`                                                                                     |
| Login           | `/login`                                                                                       |

Scelte rilevanti:

- **Proxy API**: se `NEXT_PUBLIC_API_URL` è vuota o coincide con `NEXT_PUBLIC_API_PROXY_PREFIX`, Next riscrive `/watchtower-api/*` verso `API_PROXY_TARGET`. Le richieste server-side usano `API_URL_INTERNAL`.
- **Header di sicurezza** impostati in `next.config.ts`: CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`.
- **Versione e build**: `NEXT_PUBLIC_APP_VERSION` viene dal `package.json`, `NEXT_PUBLIC_BUILD_ID` da `BUILD_ID` o dall'hash git corto.
- **Etichetta d'ambiente**: `NEXT_PUBLIC_APP_ENV` (`development`, `staging`) mostra un banner e modifica titolo e favicon; in produzione va lasciata vuota.
- **Stato server** gestito con TanStack Query; tabelle virtualizzate con `@tanstack/react-virtual`.


## Package shared

`@go-watchtower/shared` è la fonte unica di verità per tipi, costanti e logica di dominio usata sia dal backend sia dal frontend. Non dipende da nessun altro package interno (solo da `luxon` per le date).

Contiene, tra l'altro:

- **Costanti** con il pattern *oggetto plurale / tipo singolare* (es. `SystemEventActions` / `SystemEventAction`).
- **Motore di validazione** (`@go-watchtower/shared/validation`): regole di *validità* (date, coerenza, link, tracking, azioni finali, analizzabilità) e di *qualità* (documentazione), usate dal frontend per il feedback in tempo reale e dal backend per il punteggio persistito.
- **`resolveAlarmPriority`**: assegna la priorità a un evento in base a livelli e regole attive. La stessa funzione è usata dallo `slack-ingestor` e dal backend.
- **Classificazione degli eventi**, **match degli allarmi ignorati**, **vincoli temporali**, **orari di lavoro e reperibilità**.
- **Label** in italiano per la UI.

Dopo ogni modifica a `shared` ricompila il package (`pnpm --filter @go-watchtower/shared build`) prima di usarlo dal backend.

## Approfondimenti

- [Slack ingestor](slack-ingestor.md): parser, registro dei canali, esecuzione locale
- [Database](database.md): modelli, enum, migrazioni e seed
- [Autenticazione e permessi](authentication.md): token, refresh, ruoli e scope
