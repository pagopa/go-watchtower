# Docker e deploy

[← Torna al README](../../README.md)

## Docker

### Stack completo in locale

```bash
cp .env.example .env      # imposta JWT_SECRET, GOOGLE_*, AUTH_SECRET, NEXTAUTH_SECRET
docker compose up --build
```

| Servizio   | Container                 | Porta host | Note                                                    |
| ---------- | ------------------------- | ---------- | ------------------------------------------------------- |
| `postgres` | `go-watchtower-database`  | 5432       | PostgreSQL 18, volume `postgres_data`                   |
| `backend`  | `go-watchtower-backend`   | 3001       | Applica le migrazioni all'avvio, poi avvia l'API        |
| `frontend` | `go-watchtower-frontend`  | 3000       | Parte quando il backend risulta sano                    |

Il seed non viene eseguito dai container: lancialo dall'host dopo il primo avvio (`pnpm --filter @go-watchtower/database db:seed`).

Per il backend in modalità sviluppo, con i sorgenti montati in sola lettura:

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

### Immagini

| Immagine        | Dockerfile                            | Base                              | Particolarità                                                       |
| --------------- | ------------------------------------- | --------------------------------- | ------------------------------------------------------------------- |
| Backend         | `packages/backend/Dockerfile`         | `node:26-alpine`                  | Multi-stage; utente non root; CA bundle RDS; `entrypoint.sh` esegue `prisma migrate deploy` |
| Frontend        | `packages/frontend/Dockerfile`        | `node:26-alpine`                  | Build `standalone`; `NEXT_PUBLIC_API_URL` e `BUILD_ID` come build arg |
| Slack ingestor  | `packages/slack-ingestor/Dockerfile`  | `public.ecr.aws/lambda/nodejs:26-arm64` | `pnpm deploy --prod` per un `node_modules` piatto               |

Tutte le build partono dalla **root** del repository (`context: .`).

---

## Deploy in produzione

L'ambiente di produzione gira su AWS:

```
                ┌──────────── ECR ────────────┐
                │ backend · frontend · ingestor│
                └──────┬───────────────┬───────┘
                       │               │
        docker compose │               │ update-function-code
                       ▼               ▼
              ┌────────────────┐  ┌──────────────┐
              │  EC2 (via SSM) │  │    Lambda    │
              │ frontend  :80  │  │ slack-ingestor│
              │ backend :3001  │  └──────┬───────┘
              └───────┬────────┘         │
                      └────────┬─────────┘
                               ▼
                       RDS / Aurora PostgreSQL
```

- **Backend e frontend** girano come container su un'istanza EC2 con `docker-compose.prod.yml`, che scarica le immagini da `${ECR_REGISTRY}/go-watchtower/*:latest`.
- **Slack ingestor** è una Lambda basata su immagine container.
- Il backend applica le migrazioni a ogni avvio (`entrypoint.sh`) e verifica il certificato TLS di RDS tramite `NODE_EXTRA_CA_CERTS`.

### Processo

Ogni script di deploy esegue login su ECR, `docker buildx build` dell'immagine, push e poi:

| Comando                       | Dopo il push                                                                    |
| ----------------------------- | ------------------------------------------------------------------------------- |
| `pnpm deploy:backend`         | Invia via SSM a EC2 `docker compose pull` + `up -d` del servizio `backend` e attende che sia sano |
| `pnpm deploy:frontend`        | Come sopra, per il servizio `frontend`                                          |
| `pnpm deploy:slack-ingestor`  | `aws lambda update-function-code` con la nuova immagine, poi attende la fine dell'aggiornamento |

Se un passaggio sull'EC2 fallisce, o il container non diventa sano, lo script mostra l'output remoto e termina con errore. La logica comune a backend e frontend è in `scripts/remote-deploy.sh`.

Il ruolo IAM dell'EC2 deve poter fare login a ECR (`ecr:GetAuthorizationToken`) e scaricare le immagini di backend e frontend.

> [!IMPORTANT]
> Gli script in `scripts/deploy-*.sh`, `scripts/migrate-prod.sh` e `scripts/db-sync.sh` contengono riferimenti all'infrastruttura e **non sono versionati**: vanno richiesti al team. Lo stesso vale per `.env.prod`.

### Attenzione a `NEXT_PUBLIC_API_URL`

`NEXT_PUBLIC_API_URL` viene **incorporata nel bundle al momento della build** del frontend. Se cambia l'URL pubblico dell'API, l'immagine del frontend va ricostruita.

### Log dei container

`docker-compose.prod.yml` limita i log a 5 file da 50 MB per container. L'EC2 usa la **propria copia** del file in `/home/ec2-user/go-watchtower`: gli script di deploy non la aggiornano, quindi le modifiche al compose vanno riportate lì a mano.

### Script operativi

| Script                        | Descrizione                                                                  |
| ----------------------------- | ---------------------------------------------------------------------------- |
| `scripts/aws-inventory.sh`    | Snapshot in sola lettura delle risorse AWS (EC2, Lambda, CloudFront, …). Non legge segreti né variabili d'ambiente. `--help` per le opzioni |
| `scripts/migrate-prod.sh`     | Applica le migrazioni al database di produzione (legge `DATABASE_URL` da `.env.prod`) |
| `scripts/db-sync.sh`          | Dump del database RDS ed eventuale restore sul Postgres locale (`--restore`, `--restore-only <file>`) |

### Checklist di produzione

- [ ] `JWT_SECRET`, `AUTH_SECRET`, `NEXTAUTH_SECRET` robusti e diversi tra loro
- [ ] `GOOGLE_CALLBACK_URL` registrata tra gli URI di redirect su Google Cloud
- [ ] `FRONTEND_URL` e `NEXTAUTH_URL` puntano all'URL pubblico reale
- [ ] `COOKIE_SECURE=true` se il traffico è servito in HTTPS
- [ ] `SERVER_ACTIONS_ALLOWED_ORIGINS` valorizzata con il dominio pubblico
- [ ] `NEXT_PUBLIC_APP_ENV` vuota
- [ ] Password dell'admin di seed cambiata
