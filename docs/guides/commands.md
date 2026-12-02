# Comandi disponibili

[← Torna al README](../../README.md)

## Root

| Comando                       | Descrizione                                              |
| ----------------------------- | -------------------------------------------------------- |
| `pnpm lint`                   | ESLint su tutto il repository e sul frontend             |
| `pnpm type-check`             | Type check TypeScript dalla root                         |
| `pnpm inventory:aws`          | Snapshot in sola lettura delle risorse AWS di produzione |
| `pnpm deploy:backend`         | Build e deploy del backend (vedi [Deploy](deployment.md#deploy-in-produzione)) |
| `pnpm deploy:frontend`        | Build e deploy del frontend                              |
| `pnpm deploy:slack-ingestor`  | Build e deploy della Lambda                              |

## `@go-watchtower/backend`

| Comando                                           | Descrizione                                     |
| ------------------------------------------------- | ----------------------------------------------- |
| `pnpm --filter @go-watchtower/backend dev`        | Server con hot reload (`tsx watch`)             |
| `pnpm --filter @go-watchtower/backend build`      | Compila in `dist/`                              |
| `pnpm --filter @go-watchtower/backend start`      | Avvia la build compilata                        |
| `pnpm --filter @go-watchtower/backend type-check` | Type check                                      |
| `pnpm --filter @go-watchtower/backend test:unit`  | Test unitari con `node:test`                    |
| `pnpm --filter @go-watchtower/backend rescore`    | Ricalcola il punteggio di qualità delle analisi |

## `@go-watchtower/frontend`

| Comando                                             | Descrizione                                  |
| --------------------------------------------------- | -------------------------------------------- |
| `pnpm --filter @go-watchtower/frontend dev`         | Next.js con Turbopack sulla porta 3002       |
| `pnpm --filter @go-watchtower/frontend build`       | Build di produzione (`standalone`)           |
| `pnpm --filter @go-watchtower/frontend start`       | Avvia la build standalone con `.env.local`   |
| `pnpm --filter @go-watchtower/frontend lint`        | ESLint                                       |
| `pnpm --filter @go-watchtower/frontend typecheck`   | Type check                                   |
| `pnpm --filter @go-watchtower/frontend test:e2e`    | Test Playwright                              |
| `pnpm --filter @go-watchtower/frontend test:e2e:ui` | Playwright in modalità UI                    |
| `pnpm --filter @go-watchtower/frontend test:e2e:debug` | Playwright in debug                       |

## `@go-watchtower/database`

| Comando                                                   | Descrizione                                         |
| --------------------------------------------------------- | --------------------------------------------------- |
| `pnpm --filter @go-watchtower/database build`             | `prisma generate` + `tsc`                           |
| `pnpm --filter @go-watchtower/database db:generate`       | Rigenera solo il client Prisma                      |
| `pnpm --filter @go-watchtower/database db:migrate:dev`    | Crea e applica una nuova migrazione (sviluppo)      |
| `pnpm --filter @go-watchtower/database db:migrate:deploy` | Applica le migrazioni pendenti                      |
| `pnpm --filter @go-watchtower/database db:push`           | Allinea lo schema senza migrazione (solo prototipi) |
| `pnpm --filter @go-watchtower/database db:studio`         | Apre Prisma Studio                                  |
| `pnpm --filter @go-watchtower/database db:seed`           | Seed di sistema (idempotente)                       |
| `pnpm --filter @go-watchtower/database db:seed:private`   | Seed di istanza da `prisma/seed.private.sql`        |
| `pnpm --filter @go-watchtower/database import:analyses`   | Importa analisi storiche da CSV                     |

## `@go-watchtower/shared` e `@go-watchtower/slack-ingestor`

| Comando                                              | Descrizione                       |
| ---------------------------------------------------- | --------------------------------- |
| `pnpm --filter @go-watchtower/shared build`          | Compila `shared` in `dist/`       |
| `pnpm --filter @go-watchtower/slack-ingestor dev`    | Esegue la Lambda in locale        |
| `pnpm --filter @go-watchtower/slack-ingestor build`  | Compila la Lambda                 |
