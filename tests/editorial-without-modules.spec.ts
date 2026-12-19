/**
 * T-5 (sitios-de-contenido-monetizables): an editorial site with no modules serves the
 * SAME document it served before modules existed.
 *
 * The files in `tests/fixtures/editorial-baseline/` were frozen from the build of
 * `f5e95a9`, the commit the epic branched from, BEFORE the home was split into section
 * components. Only the NAMES of compiled files are normalised (the bundler picks them): a new attribute, a new
 * `<link>`, a wrapper that moved, all turn this red.
 *
 * A deliberate change of the preset re-freezes them with
 * `UPDATE_EDITORIAL_BASELINE=1 npx playwright test tests/editorial-without-modules.spec.ts`.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { loadEditorialFixture, startFakeSiteStack, type FakeSite, type FakeSiteStack } from './helpers/fake-site-api';
import { getWithHost } from './helpers/http-host';

const DIR = 'tests/fixtures/editorial-baseline';
const [peptidos, cuaderno] = loadEditorialFixture();

const site = (entry: typeof peptidos, indexable: boolean): FakeSite => ({
  tenant: { ...entry.manifest, indexable },
  pages: new Map((entry.manifest.locales as string[]).map((l) => [l, [{ route: '@common', locale: l, blocks: { 'editorial.site': entry.manifest.slug } }]])),
  blog: { editorial: entry.editorial, posts: entry.posts },
});

const CASES: [name: string, host: string, path: string, status: number][] = [
  ['peptidos-home', 'peptidos.localhost', '/', 200],
  ['peptidos-library', 'peptidos.localhost', '/blog/', 200],
  ['peptidos-article', 'peptidos.localhost', '/blog/leer-documentacion/', 200],
  ['peptidos-not-found', 'peptidos.localhost', '/no-existe/', 404],
  ['cuaderno-home', 'cuaderno.localhost', '/', 200],
  ['cuaderno-home-en', 'cuaderno.localhost', '/en/', 200],
  ['cuaderno-category', 'cuaderno.localhost', '/blog/?category=guias', 200],
  ['cuaderno-article-en', 'cuaderno.localhost', '/en/blog/read-the-recipe/', 200],
  ['cuaderno-sitemap', 'cuaderno.localhost', '/sitemap-0.xml', 200],
  ['cuaderno-sitemap-index', 'cuaderno.localhost', '/sitemap-index.xml', 200],
];

/** `/_astro/editorial-page.B1x_2y.css` → `/_astro/COMPILED.css`. Nothing else. */
const normalise = (body: string) => body.replace(/\/_astro\/[A-Za-z0-9_@.-]+\.(css|js)/g, '/_astro/COMPILED.$1');

let stack: FakeSiteStack;
test.beforeAll(async () => {
  stack = await startFakeSiteStack([site(peptidos, false), site(cuaderno, true)], { host: 'peptidos.localhost', path: '/' });
});
test.afterAll(async () => stack?.stop());

for (const [name, host, path, status] of CASES) {
  test(`${name}: same document as before modules existed`, async () => {
    const r = await getWithHost(`${stack.baseUrl}${path}`, host);
    expect(r.status).toBe(status);
    const file = join(DIR, `${name}.txt`);
    const served = normalise(r.body);
    if (process.env.UPDATE_EDITORIAL_BASELINE === '1') {
      mkdirSync(DIR, { recursive: true });
      writeFileSync(file, served);
    }
    expect(existsSync(file), `${file} is missing`).toBe(true);
    expect(served).toBe(readFileSync(file, 'utf8'));
  });
}
