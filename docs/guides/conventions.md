# Convenzioni di sviluppo

[← Torna al README](../../README.md)

- **Import dei tipi**: con `verbatimModuleSyntax` attivo i tipi si importano con `import type`.
- **Costanti condivise**: oggetto al plurale e tipo al singolare (`SystemEventActions` / `SystemEventAction`), esportati in statement separati.
- **Schemi TypeBox**: usa le costanti di `shared` in `Type.Literal(...)` esplicite, non helper generici che perdono l'inferenza di `Static<typeof schema>`.

  ```ts
  export const AnalysisTypeSchema = Type.Union([
    Type.Literal(AnalysisTypes.ANALYZABLE),
    Type.Literal(AnalysisTypes.IGNORABLE),
  ]);
  ```

- **Schemi comuni**: `ErrorResponseSchema`, `MessageResponseSchema` e `PermissionScopeSchema` vivono in `packages/backend/src/schemas/common.ts`; le route li importano da lì.
- **Audit**: ogni mutazione rilevante scrive un `SystemEvent` con azione e risorsa prese da `SystemEventActions` / `SystemEventResources`.
- **Logica di dominio**: se serve sia al frontend sia al backend (o all'ingestor), va in `shared`.
