# Variabili d'ambiente

[← Torna al README](../../README.md)

## Backend (`packages/backend/.env`)

| Variabile                              | Obbligatoria | Default                                         | Descrizione                                              |
| -------------------------------------- | :----------: | ----------------------------------------------- | -------------------------------------------------------- |
| `DATABASE_URL`                         | ✅           | nessuno                                         | Stringa di connessione PostgreSQL                        |
| `JWT_SECRET`                           | ✅           | nessuno                                         | Segreto di firma dei JWT (≥ 32 caratteri in produzione)  |
| `GOOGLE_CLIENT_ID`                     | ✅           | nessuno                                         | Client ID OAuth di Google                                |
| `GOOGLE_CLIENT_SECRET`                 | ✅           | nessuno                                         | Client secret OAuth di Google                            |
| `GOOGLE_CALLBACK_URL`                  |              | `http://localhost:3001/auth/google/callback`    | Callback OAuth registrata su Google Cloud                |
| `FRONTEND_URL`                         |              | `http://localhost:3000`                         | Origine CORS e destinazione dei redirect dopo OAuth      |
| `NODE_ENV`                             |              | `development`                                   | `production` disattiva i log formattati                  |
| `PORT`                                 |              | `3001`                                          | Porta HTTP                                               |
| `HOST`                                 |              | `0.0.0.0`                                       | Interfaccia di ascolto                                   |
| `ACCESS_TOKEN_EXPIRES_IN`              |              | `15m`                                           | Durata dell'access token                                 |
| `REFRESH_TOKEN_EXPIRES_DAYS`           |              | `7`                                             | Durata del refresh token, in giorni                      |
| `REFRESH_TOKEN_ROTATION_GRACE_SECONDS` |              | `300`                                           | Tolleranza del token ruotato, in secondi                 |
| `COOKIE_SECRET`                        |              | vuoto                                           | Segreto per i cookie firmati; se vuoto si usa `JWT_SECRET` |
| `COOKIE_SECURE`                        |              | `false`                                         | `true` per inviare i cookie solo su HTTPS                |
| `COOKIE_SAME_SITE`                     |              | `lax`                                           | `strict`, `lax` o `none`                                 |

## Frontend (`packages/frontend/.env.local`)

| Variabile                         | Obbligatoria | Esempio                     | Descrizione                                                               |
| --------------------------------- | :----------: | --------------------------- | ------------------------------------------------------------------------- |
| `AUTH_SECRET` / `NEXTAUTH_SECRET` | ✅           | `openssl rand -base64 32`   | Segreto di NextAuth                                                       |
| `NEXT_PUBLIC_API_URL`             |              | `/watchtower-api`           | URL dell'API visto dal browser. **Incorporato al momento della build**    |
| `NEXT_PUBLIC_API_PROXY_PREFIX`    |              | `/watchtower-api`           | Prefisso del proxy di Next verso il backend                               |
| `API_URL_INTERNAL`                |              | `http://localhost:3001`     | URL del backend per le richieste server-side                              |
| `API_PROXY_TARGET`                |              | `http://localhost:3001`     | Destinazione del proxy (se assente usa `API_URL_INTERNAL`)                |
| `NEXTAUTH_URL`                    |              | vuoto                       | URL canonico; vuoto in locale per accettare sia localhost sia ngrok       |
| `AUTH_TRUST_HOST`                 |              | `true`                      | Fa usare a NextAuth l'header `Host` della richiesta                       |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` |    |                             | Abilitano il pulsante di login con Google                                 |
| `NEXT_PUBLIC_APP_ENV`             |              | `development`               | Etichetta d'ambiente (banner, titolo, favicon); vuota in produzione       |
| `NEXT_ALLOWED_DEV_ORIGINS`        |              | `*.ngrok-free.dev`          | Host aggiuntivi ammessi da `next dev`, separati da virgola                |
| `SERVER_ACTIONS_ALLOWED_ORIGINS`  |              | `watchtower.example.com`    | Solo in produzione: origini ammesse per le Server Actions                 |
| `BUILD_ID`                        |              | `abc1234`                   | Identificativo di build mostrato nell'app (default: hash git)             |

## Database (`packages/database/.env`)

| Variabile             | Descrizione                                                |
| --------------------- | ---------------------------------------------------------- |
| `DATABASE_URL`        | Stringa di connessione usata da Prisma CLI, seed e import  |
| `SEED_ADMIN_EMAIL`    | Email dell'admin creato dal seed (default `admin@example.com`) |
| `SEED_ADMIN_PASSWORD` | Password dell'admin (default `changeme`)                   |
| `SEED_ADMIN_NAME`     | Nome visualizzato dell'admin (default `Admin`)             |

## Slack ingestor (`packages/slack-ingestor/.env`)

| Variabile         | Descrizione                                                                  |
| ----------------- | ---------------------------------------------------------------------------- |
| `SLACK_BOT_TOKEN` | Token del bot (`xoxb-…`) con scope `channels:history`, `groups:history`, `channels:read` |
| `DATABASE_URL`    | Stringa di connessione PostgreSQL                                            |
| `VERBOSE`         | `1` per il log dettagliato di ogni messaggio (anche `DEBUG=1`)               |

## Root (`.env`, usato da Docker Compose)

Il file `.env` nella root alimenta `docker-compose.yml` e `docker-compose.prod.yml` (`ECR_REGISTRY`, `JWT_SECRET`, `GOOGLE_*`, `FRONTEND_URL`, `AUTH_SECRET`, …). Parti da `.env.example`.

> [!CAUTION]
> I file `.env`, `.env.local` e `.env.prod` sono ignorati da git e non vanno mai committati.
