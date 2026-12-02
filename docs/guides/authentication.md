# Autenticazione e permessi

[← Torna al README](../../README.md)

## Autenticazione

```
Browser ──login──▶ NextAuth (Credentials o Google) ──▶ backend /auth
                                                          │
                     access token JWT (15 min) ◀──────────┤
                     refresh token (7 giorni, in DB) ◀────┘
```

- Il backend emette un **access token JWT** a breve durata (`ACCESS_TOKEN_EXPIRES_IN`, default `15m`) e un **refresh token** salvato nel database (`REFRESH_TOKEN_EXPIRES_DAYS`, default `7`).
- A ogni refresh il token viene **ruotato**; il token precedente resta valido per `REFRESH_TOKEN_ROTATION_GRACE_SECONDS` (default `300`) per assorbire richieste concorrenti.
- NextAuth conserva i token nel proprio cookie JWT, rinnova l'access token poco prima della scadenza, deduplica i refresh concorrenti e tollera brevi indisponibilità del backend.
- Al primo accesso con Google l'utente riceve il ruolo indicato dall'impostazione `default_google_role_id`.

## Permessi (RBAC)

Ogni ruolo ha, per ciascun `SystemComponent`, uno scope di lettura, scrittura e cancellazione tra `NONE`, `OWN` (solo i propri record) e `ALL`. I singoli utenti possono avere override che prevalgono sul ruolo.

| Ruolo       | Descrizione                                                        |
| ----------- | ------------------------------------------------------------------ |
| `GUEST`     | Ruolo di default per i nuovi utenti, sola lettura                  |
| `OPERATOR`  | Crea e modifica le analisi degli allarmi                           |
| `TEAM_LEAD` | Gestisce le configurazioni e può cancellare le analisi             |
| `ADMIN`     | Accesso completo, inclusa la gestione utenti                       |

I ruoli di sistema hanno UUID deterministici (`a0000000-…-0001` … `-0004`), così il seed resta idempotente.
