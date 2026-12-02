# Troubleshooting

[← Torna al README](../../README.md)

## Il backend non parte: `Missing required environment variable`

`JWT_SECRET`, `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` sono obbligatorie, e una stringa vuota conta come assente. In locale, senza Google, usa valori segnaposto. Con Docker Compose, il servizio `backend` usa `${GOOGLE_CLIENT_ID:-}`: se non le imposti nel `.env` della root il container termina subito.

## `Cannot find module '@go-watchtower/shared'` o tipi Prisma mancanti

Il backend usa il codice compilato. Ricompila nell'ordine giusto:

```bash
pnpm --filter @go-watchtower/shared build
pnpm --filter @go-watchtower/database build
```

## Il backend non vede un campo appena aggiunto allo schema

Dopo una modifica a `schema.prisma` serve `pnpm --filter @go-watchtower/database build`, che rigenera il client e aggiorna `dist/`.

## Errori CORS o redirect sbagliati dopo il login Google

Il backend accetta richieste cross-origin solo da `FRONTEND_URL` e da `http://localhost:3002`, e usa `FRONTEND_URL` come destinazione del redirect dopo il login Google. In sviluppo il frontend è su `http://localhost:3002`: imposta `FRONTEND_URL` di conseguenza.

## Connessione al database rifiutata

```bash
docker compose ps postgres
docker compose exec postgres pg_isready -U postgres -d go_watchtower
```

Controlla che `DATABASE_URL` sia uguale in `packages/database/.env` e `packages/backend/.env`.

## Una migrazione fallisce su `CREATE EXTENSION IF NOT EXISTS pg_trgm`

Le migrazioni degli indici di ricerca abilitano l'estensione `pg_trgm`, operazione che richiede privilegi sufficienti. L'immagine `postgres:18-alpine` con l'utente `postgres` non ha problemi; su un'istanza gestita l'estensione va abilitata da un utente con i permessi necessari.

## Il login si perde dietro ngrok

Lascia `NEXTAUTH_URL` vuota con `AUTH_TRUST_HOST=true`, oppure impostala sull'URL pubblico di ngrok. Aggiungi l'host a `NEXT_ALLOWED_DEV_ORIGINS`.

## `429 Too Many Requests`

Il rate limit è di 100 richieste al minuto per IP (5 al minuto sul login). Attendi il tempo indicato nel messaggio di errore.

## Lo slack-ingestor non crea eventi

Vedi [Slack ingestor → Troubleshooting](slack-ingestor.md#troubleshooting).
