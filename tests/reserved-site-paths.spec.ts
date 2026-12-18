/** T-35 · the names a customer's directory may not take are GENERATED, and the Core has a copy. */
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { OUTPUT, reservedPaths, serialise } from '../scripts/reserved-paths.mjs';

const COPY =
  'The reserved paths changed. Run `node scripts/reserved-paths.mjs` and COPY src/data/reserved_site_paths.json to the ' +
  'Core (1platform-api/app/data/reserved_site_paths.json): until it has it, a customer can name a directory like a path this site already serves.';

test('src/data/reserved_site_paths.json is what the tree generates', async () => {
  expect(readFileSync(OUTPUT, 'utf8'), COPY).toBe(serialise(await reservedPaths()));
});

test('the list covers folders, pages, translated addresses, languages, redirects and modules', async () => {
  const names = await reservedPaths();
  // A walker that found nothing would agree with an empty file.
  expect(names.length).toBeGreaterThan(40);
  for (const name of ['fonts', 'editorial', 'blog', 'soluciones', 'nosotros', 'es', 'en', 'features', 'compare', 'categoria', 'category', 'ir', 'ads.txt', 'privacidad', 'privacy', 'render']) expect(names).toContain(name);
});
