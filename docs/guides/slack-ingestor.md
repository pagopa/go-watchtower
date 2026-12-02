# Slack ingestor

[← Torna al README](../../README.md)

`packages/slack-ingestor` è una Lambda (immagine container `nodejs:22-arm64`) che, a ogni esecuzione, per ogni canale del registro:

1. legge il cursore salvato in `slack_channel_cursors`;
2. scarica a pagine i messaggi successivi;
3. passa ogni messaggio al parser configurato per il canale;
4. risolve l'allarme censito (`alarm-resolver.ts`) e la priorità con le regole attive;
5. crea un `AlarmEvent` con `slackMessageId = <channelId>/<ts>` (vincolo di unicità: i duplicati vengono saltati);
6. aggiorna il cursore dopo ogni messaggio, così un'esecuzione interrotta riparte dal punto giusto.

| Parser     | Sorgente                                   |
| ---------- | ------------------------------------------ |
| `amazon-q` | Notifiche di Amazon Q Developer in Slack   |
| `opsgenie` | Notifiche Opsgenie                         |
| `email-sns`| Email SNS inoltrate su Slack               |
| `jsm`      | Jira Service Management (incluse le transizioni di stato) |

Per ogni canale e a fine esecuzione la Lambda scrive un riepilogo JSON (processati, creati, saltati, duplicati, errori), pronto per CloudWatch Logs Insights.

**Aggiungere un canale**: aggiungi una voce a `CHANNEL_REGISTRY` in `src/config.ts` con `channelId`, `productId`, `environmentId` (UUID presenti nel database), `parserId`, `defaultAwsAccountId` e, se serve, `defaultAwsRegion`. Il bot Slack deve essere membro del canale.

**Esecuzione locale** (variabili in [configuration.md](configuration.md#slack-ingestor-packagesslack-ingestorenv)):

```bash
cp packages/slack-ingestor/.env.example packages/slack-ingestor/.env
# imposta SLACK_BOT_TOKEN e DATABASE_URL
pnpm --filter @go-watchtower/shared build
pnpm --filter @go-watchtower/database build
pnpm --filter @go-watchtower/slack-ingestor dev

# log messaggio per messaggio con l'esito del parser
VERBOSE=1 pnpm --filter @go-watchtower/slack-ingestor dev
```

## Troubleshooting

Se la Lambda non crea eventi:

1. Avvialo con `VERBOSE=1` per vedere l'esito del parser su ogni messaggio.
2. Verifica che il bot sia membro del canale e che il token abbia gli scope richiesti.
3. Controlla che `productId` ed `environmentId` del canale esistano nel database.
4. Il cursore in `slack_channel_cursors` fa ripartire dall'ultimo messaggio letto: per rielaborare messaggi già visti va riportato indietro.
