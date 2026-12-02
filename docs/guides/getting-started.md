# Avvio in locale

[← Torna al README](../../README.md)

Questa guida porta da un clone pulito a frontend e backend in esecuzione in locale.

## Prerequisiti

- **Node.js 24** o superiore
- **pnpm 10.28** o superiore (`npm install -g pnpm`)
- **Docker** e Docker Compose (per PostgreSQL in locale, o per l'intero stack)
- In alternativa a Docker: **PostgreSQL 18** con l'estensione `pg_trgm` disponibile (usata dagli indici di ricerca)
- Facoltativo: un progetto **Google Cloud** con credenziali OAuth 2.0, per il login con Google
- Facoltativo: un **bot Slack** con scope `channels:history`, `groups:history`, `channels:read`, per far girare lo `slack-ingestor`
- Solo per il deploy: **AWS CLI** configurata con un profilo SSO

---


I passi seguenti portano da un clone pulito a frontend e backend in esecuzione in locale.

## 1. Clona il repository e installa le dipendenze

```bash
git clone <url-del-repository> go-watchtower
cd go-watchtower
pnpm install
```

`pnpm install` installa le dipendenze di tutti i package e compila i moduli nativi consentiti in `pnpm-workspace.yaml` (`bcrypt`, `prisma`, `esbuild`, `sharp`, …).

## 2. Avvia PostgreSQL

Il modo più semplice è usare il servizio `postgres` del `docker-compose.yml`:

```bash
docker compose up -d postgres
```

Crea il database `go_watchtower` (utente e password `postgres`) su `localhost:5432`, con un volume persistente `postgres_data`.

## 3. Configura le variabili d'ambiente

Ogni package legge il proprio file `.env`. Copia gli esempi:

```bash
cp packages/database/.env.example  packages/database/.env
cp packages/backend/.env.example   packages/backend/.env
cp packages/frontend/.env.example  packages/frontend/.env.local
```

Poi modifica almeno questi valori:

| File                           | Variabile             | Valore per lo sviluppo locale                                         |
| ------------------------------ | --------------------- | --------------------------------------------------------------------- |
| `packages/database/.env`       | `DATABASE_URL`        | `postgresql://postgres:postgres@localhost:5432/go_watchtower?schema=public` |
| `packages/backend/.env`        | `JWT_SECRET`          | una stringa casuale (`openssl rand -base64 32`)                       |
| `packages/backend/.env`        | `FRONTEND_URL`        | `http://localhost:3002` (porta del frontend in sviluppo)              |
| `packages/backend/.env`        | `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | credenziali reali, oppure lascia i segnaposto se non usi Google |
| `packages/frontend/.env.local` | `AUTH_SECRET` / `NEXTAUTH_SECRET` | una stringa casuale di almeno 32 caratteri                 |

> [!NOTE]
> Il backend **richiede** che `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` siano valorizzate, anche se non usi il login Google. In locale bastano i valori segnaposto dell'esempio: il login con email e password funziona comunque.

Il riferimento completo è in [Variabili d'ambiente](configuration.md).

## 4. Compila i package condivisi

Backend e `slack-ingestor` usano il codice **compilato** (`dist/`) di `shared` e `database`, quindi vanno costruiti prima:

```bash
pnpm --filter @go-watchtower/shared build
pnpm --filter @go-watchtower/database build   # prisma generate + tsc
```

Il frontend non ne ha bisogno: importa `@go-watchtower/shared` dai sorgenti tramite `transpilePackages`.

## 5. Applica le migrazioni e il seed

```bash
pnpm --filter @go-watchtower/database db:migrate:deploy
pnpm --filter @go-watchtower/database db:seed
```

Il seed di sistema è idempotente e crea ruoli, permessi, livelli di priorità, motivi di esclusione, tipi di risorsa, impostazioni di sistema e un utente amministratore. Le credenziali dell'admin si possono impostare prima di lanciarlo:

```bash
SEED_ADMIN_EMAIL=admin@example.com \
SEED_ADMIN_PASSWORD='una-password-robusta' \
SEED_ADMIN_NAME='Admin' \
pnpm --filter @go-watchtower/database db:seed
```

Senza variabili, l'admin è `admin@example.com` / `changeme`.

## 6. Avvia backend e frontend

In due terminali separati:

```bash
# Terminale 1: API Fastify con hot reload (tsx watch) su http://localhost:3001
pnpm --filter @go-watchtower/backend dev

# Terminale 2: Next.js con Turbopack su http://localhost:3002
pnpm --filter @go-watchtower/frontend dev
```

| Servizio      | URL                                  |
| ------------- | ------------------------------------ |
| Frontend      | http://localhost:3002                |
| API           | http://localhost:3001                |
| Swagger UI    | http://localhost:3001/docs           |
| Health check  | http://localhost:3001/health         |

Apri il frontend, accedi con le credenziali dell'admin e verrai reindirizzato su `/dashboard`.

Nel browser le chiamate API passano dal proxy di Next (`/watchtower-api/*` → `API_PROXY_TARGET`), quindi l'app funziona anche dietro un tunnel ngrok senza configurazioni CORS aggiuntive.
