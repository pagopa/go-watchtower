<p align="center">
  <img src="docs/assets/logo.svg" alt="Logo di Watchtower" width="112" height="112">
</p>

<h1 align="center">GO Watchtower</h1>

<p align="center">
  Watchtower veglia sull'infrastruttura digitale di PagoPA 24 ore su 24.<br>
  Un punto unico di osservazione per allarmi, incidenti e azioni, perché nessun problema passi inosservato.
</p>

<p align="center">
  <img alt="Node.js" src="https://img.shields.io/badge/node-%3E%3D24-339933?logo=node.js&logoColor=white">
  <img alt="pnpm" src="https://img.shields.io/badge/pnpm-%3E%3D10.28-F69220?logo=pnpm&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white">
  <img alt="Fastify" src="https://img.shields.io/badge/Fastify-5-000000?logo=fastify&logoColor=white">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white">
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-18-4169E1?logo=postgresql&logoColor=white">
  <img alt="Prisma" src="https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white">
</p>

---

Watchtower è l'applicazione del **Team GO (Gestione Operativa)** per raccogliere gli allarmi che scattano sui prodotti PagoPA, analizzarli, classificarli per priorità e misurarne la gestione nel tempo.

Gli allarmi arrivano dai canali Slack di monitoraggio e vengono trasformati in **eventi di allarme** da una Lambda dedicata. Gli operatori li collegano ad **analisi** che documentano causa, risorse coinvolte, runbook e azioni finali.

## Funzionalità

- **Ingestione automatica** degli allarmi da Slack (Amazon Q, Opsgenie, email SNS, Jira Service Management)
- **Analisi degli allarmi** con validazione e punteggio di qualità
- **Priorità configurabile** con regole per prodotto e ambiente
- **Report**: attività giornaliera, KPI mensili, trend MTTA, carico per operatore, riepilogo annuale
- **Permessi per ruolo** con override per singolo utente
- **Login** con email e password o con Google
- **Audit log** immutabile di ogni modifica

## Componenti

| Package                                                | Descrizione                                          |
| ------------------------------------------------------ | ---------------------------------------------------- |
| [`backend`](packages/backend)                          | API REST con Fastify 5                               |
| [`frontend`](packages/frontend)                        | Applicazione web con Next.js 16 e React 19           |
| [`slack-ingestor`](packages/slack-ingestor)            | Lambda che importa gli allarmi dai canali Slack      |
| [`database`](packages/database)                        | Schema, migrazioni e client Prisma per PostgreSQL    |
| [`shared`](packages/shared)                            | Tipi, costanti e logica di dominio condivisi         |

## Avvio rapido

Servono Node.js 24+, pnpm 10.28+ e Docker.

```bash
pnpm install
docker compose up -d postgres

cp packages/database/.env.example packages/database/.env
cp packages/backend/.env.example  packages/backend/.env
cp packages/frontend/.env.example packages/frontend/.env.local

pnpm --filter @go-watchtower/shared build
pnpm --filter @go-watchtower/database build
pnpm --filter @go-watchtower/database db:migrate:deploy
pnpm --filter @go-watchtower/database db:seed

pnpm --filter @go-watchtower/backend dev    # http://localhost:3001
pnpm --filter @go-watchtower/frontend dev   # http://localhost:3002
```

Prima di avviare, imposta i segreti nei file `.env`: i dettagli sono nella [guida all'avvio](docs/guides/getting-started.md).

## Documentazione

| Documento                                          | Contenuto                                                        |
| -------------------------------------------------- | ---------------------------------------------------------------- |
| [Avvio in locale](docs/guides/getting-started.md)         | Prerequisiti e setup passo per passo                             |
| [Architettura](docs/guides/architecture.md)               | Struttura del monorepo, flusso dei dati, backend, frontend, shared |
| [Slack ingestor](docs/guides/slack-ingestor.md)           | Parser, registro dei canali, esecuzione locale                   |
| [Database](docs/guides/database.md)                       | Modelli, enum, migrazioni e seed                                 |
| [Autenticazione e permessi](docs/guides/authentication.md)| Token, refresh, ruoli e scope                                    |
| [Variabili d'ambiente](docs/guides/configuration.md)      | Riferimento completo per ogni package                            |
| [Comandi](docs/guides/commands.md)                        | Tutti gli script pnpm disponibili                                |
| [Test](docs/guides/testing.md)                            | Test unitari, end-to-end e controlli statici                     |
| [Docker e deploy](docs/guides/deployment.md)              | Stack Docker, immagini e deploy su AWS                           |
| [Troubleshooting](docs/guides/troubleshooting.md)         | Problemi comuni e soluzioni                                      |
| [Convenzioni](docs/guides/conventions.md)                 | Regole di sviluppo del progetto                                  |

---

<p align="center">
  <sub>Realizzato dal Team GO (Gestione Operativa) · PagoPA</sub>
</p>
