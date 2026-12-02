# Test

[← Torna al README](../../README.md)

## Backend

```bash
pnpm --filter @go-watchtower/backend test:unit
```

Usa il test runner nativo di Node (`node --test`) con `tsx`. I test sono in `packages/backend/test/`.

## Frontend (end-to-end)

I test Playwright girano su Chromium contro un'app **già avviata**:

```bash
# installa i browser la prima volta
pnpm --filter @go-watchtower/frontend exec playwright install chromium

# esegui i test (default: http://localhost:3000)
E2E_BASE_URL=http://localhost:3002 pnpm --filter @go-watchtower/frontend test:e2e
```

Il report HTML viene scritto in `packages/frontend/playwright-report/`.

## Controlli statici

```bash
pnpm lint
pnpm type-check
pnpm --filter @go-watchtower/frontend typecheck
```
