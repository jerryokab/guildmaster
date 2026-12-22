import { readFile } from 'node:fs/promises';
import { validateCatalog, CatalogValidationError, type Catalog } from './catalog.js';

const baseline = new URL('../../../content/releases/ms1-v1/', import.meta.url);

async function readJson(directory: URL, name: string): Promise<unknown> {
  const raw = await readFile(new URL(name, directory), 'utf8');
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    throw new CatalogValidationError(name, 'invalid JSON');
  }
}

// Only trusted server/tooling calls may choose a release directory. Content and clients
// cannot supply file paths. No automatic import into the runtime or database.
export async function loadCatalog(directory: URL = baseline): Promise<Catalog> {
  const [manifest, definitions, balance, en] = await Promise.all([
    readJson(directory, 'manifest.json'), readJson(directory, 'definitions.json'),
    readJson(directory, 'balance.json'), readJson(directory, 'en.json')
  ]);
  return validateCatalog({ manifest, definitions, balance, en });
}
