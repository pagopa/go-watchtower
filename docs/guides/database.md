# Database

[← Torna al README](../../README.md)

## Schema

Lo schema è in `packages/database/prisma/schema.prisma`. Le entità principali:

| Area               | Modelli                                                                                |
| ------------------ | -------------------------------------------------------------------------------------- |
| Utenti e accesso   | `User`, `Role`, `RolePermission`, `UserPermissionOverride`, `RefreshToken`              |
| Catalogo prodotti  | `Product`, `Environment`, `Resource`, `ResourceType`, `Runbook`, `FinalAction`, `Downstream`, `Alarm`, `IgnoredAlarm` |
| Priorità           | `PriorityLevel`, `AlarmPriorityRule`                                                    |
| Analisi            | `AlarmAnalysis`, `AnalysisResource`, `AnalysisDownstream`, `AnalysisFinalAction`, `IgnoreReason` |
| Ingestione         | `AlarmEvent`, `SlackChannelCursor`                                                      |
| Sistema            | `SystemSetting`, `SystemEvent`                                                          |

Enum principali:

| Enum                       | Valori                                                      |
| -------------------------- | ----------------------------------------------------------- |
| `AuthProvider`             | `LOCAL`, `GOOGLE`                                           |
| `AnalysisType`             | `ANALYZABLE`, `IGNORABLE`                                   |
| `AnalysisStatus`           | `CREATED`, `IN_PROGRESS`, `COMPLETED`                       |
| `PermissionScope`          | `NONE`, `OWN`, `ALL`                                        |
| `AlarmPriorityMatcherType` | `ALARM_ID`, `ALARM_NAME_PREFIX`, `ALARM_NAME_REGEX`         |
| `SystemComponent`          | `PRODUCT`, `ENVIRONMENT`, `RESOURCE`, `IGNORED_ALARM`, `ALARM_PRIORITY_RULE`, `PRIORITY_LEVEL`, `RUNBOOK`, `FINAL_ACTION`, `ALARM`, `ALARM_ANALYSIS`, `ALARM_EVENT`, `DOWNSTREAM`, `USER`, `SYSTEM_SETTING` |

Note:

- `system_settings` è un archivio chiave-valore JSONB tipizzato: `type`, `category` e l'opzionale `format` (es. `WORKING_HOURS`) descrivono il valore.
- `system_events` è append-only: non si modifica né si cancella.
- La ricerca testuale usa indici trigram (`pg_trgm`); i report usano indici compositi e parziali dedicati.
- Il client Prisma viene generato in `packages/database/generated/` (ignorato da git).


## Modificare lo schema

```bash
# 1. modifica packages/database/prisma/schema.prisma
# 2. crea la migrazione
pnpm --filter @go-watchtower/database db:migrate:dev --name descrizione_breve
# 3. ricompila il package, altrimenti il backend vede ancora i tipi vecchi
pnpm --filter @go-watchtower/database build
```

Il backend usa i tipi compilati in `packages/database/dist/`: senza il rebuild, `tsc --noEmit` nel backend fallisce.

## Seed

| Seed                | File                         | Contenuto                                                                 | Quando                      |
| ------------------- | ---------------------------- | ------------------------------------------------------------------------- | --------------------------- |
| **Di sistema**      | `prisma/seed.ts`             | Ruoli, matrice dei permessi, admin, livelli di priorità (`NORMAL`, `HIGH`, `ON_CALL`), motivi di esclusione, tipi di risorsa, impostazioni | Sempre; è idempotente (upsert) |
| **Di istanza**      | `prisma/seed.private.sql`    | Utenti, prodotti e allarmi reali                                          | Solo su un database pulito  |

`seed.private.*` contiene dati reali ed è escluso da git.

Impostazioni create dal seed di sistema:

| Chiave                                 | Significato                                                                 |
| -------------------------------------- | --------------------------------------------------------------------------- |
| `default_google_role_id`               | Ruolo assegnato ai nuovi utenti Google                                      |
| `analysis_edit_lock_days`              | Giorni dopo i quali un operatore non può più modificare la propria analisi  |
| `working_hours`                        | Finestra oraria e giorni lavorativi per il calcolo dei KPI                  |
| `analysis_date_future_offset_minutes`  | Tolleranza in minuti per le date di analisi nel futuro                      |
| `on_call_hours`                        | Finestra di reperibilità (notti feriali e weekend)                          |

## Reset completo in sviluppo

```bash
cd packages/database
pnpm exec prisma migrate reset --force   # svuota il DB e riapplica le migrazioni
pnpm db:seed                             # il reset NON lancia il seed in automatico
pnpm db:seed:private                     # opzionale, solo su DB pulito
```
