# Content schema boundary

DEV-007 / [ADR-0010](../../docs/decisions/0010-dev-007-catalog.md). Pure strict TypeScript runtime validation: `validateCatalog(unknown)` returns a typed bundle or CatalogValidationError with field path. `loadCatalog()` reads the four known files in [ms1-v1](../../content/releases/ms1-v1/manifest.json); only trusted server/tooling may select a release directory.

**Current integration:** [catalog-registry.ts](../persistence/src/catalog-registry.ts) explicitly registers the validated immutable bundle, stable definition versions and rules version in PostgreSQL at trusted test/bootstrap composition. It rejects different content under the same release/definition IDs and versions. Runtime gameplay consumes the registered bundle; mission settlement loads the immutable historical catalog for accepted reward/progression rules. No automatic migration seed, client-selected paths or live publishing route.

`npm test` exercises actual release, negative and synthetic validation/rule contracts; `npm run test:integration` tests real database registration and runtime uses. Unsupported mechanics must be added explicitly to future schema and rule-handler versions. See [content](../../content/README.md) and [roadmap](../../docs/ROADMAP.md).
