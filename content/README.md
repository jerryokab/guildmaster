# Content

The active starter catalog for the internal MS2 test build is [releases/ms1-v1](releases/ms1-v1/manifest.json): four JSON files (`manifest.json`, `definitions.json`, `balance.json`, `en.json`), release ID `ms1-v1`, rules version `ms1-rules-v1`, save-schema version 1. Its source is the approved design baseline and [ADR-0010](../docs/decisions/0010-dev-007-catalog.md).

- Three attributes, first recruitable class (Knight), five category declarations, one attribute-bonus effect declaration, and M001–M004 (intro once plus three repeatable starter solo missions).
- Working configuration includes recruitment/starting profile, capacity, XP, training times, chance/risk, mission rewards and recovery.
- Runtime: validated catalog registered explicitly by trusted server/test bootstrap into PostgreSQL. Recruitment, training, starter board, mission chance/start and settlement use it; accepted offer/run/report snapshots preserve historical facts, and XP settlement reads the original registered version. No automatic migration seed, live publishing endpoint or external content service.
- Keep released directories and stable definition IDs/versions immutable: new data changes require an approved revision with a new version, validation and compatibility review. Do not add unsupported mechanics only as JSON.

Full planned content (M005–M026 and items), choices/side objectives, urgent/decline generator, equipment effects and publishing workflow are not active yet. The category/effect declaration does not mean there is a corresponding implemented feature. See the [content design source](../docs/design/Content-Package.md), [balance baseline](../docs/design/Balance-Design-Document.md), [schema guide](../packages/content-schema/README.md) and [current roadmap](../docs/ROADMAP.md).
