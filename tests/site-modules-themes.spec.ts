/**
 * Themes of a content site (SCM-05: T-16): card shape and the order of the home. The home
 * with no saved layout is pinned byte for byte by `editorial-without-modules.spec.ts`.
 */
import { expect, test } from '@playwright/test';
import { groupSections } from '../src/lib/editorial-home';
import { HOME_SECTIONS, readModules } from '../src/lib/site-modules';
import { startFakeSiteStack, type FakeSiteStack } from './helpers/fake-site-api';
import { getWithHost } from './helpers/http-host';
import { moduleSite } from './helpers/module-sites';

const themed = (slug: string, card_style: unknown, home_sections: unknown) =>
  moduleSite({ slug, from: 'bilingual', modules: { blocks: () => ({ layout: { card_style, home_sections } }) } });

const ROTTEN: Record<string, unknown> = {
  'sin-hero': ['recent', 'cta'],
  desconocida: ['hero', 'recent', 'constructor'],
  repetida: ['hero', 'recent', 'recent'],
  texto: 'hero,recent',
};
const sites = [
  moduleSite({ slug: 'intacto', from: 'bilingual' }),
  themed('reordenado', 'soft', ['recent', 'newsletter', 'hero', 'cta']),
  themed('plano', 'flat', [...HOME_SECTIONS]),
  themed('forma-rara', 'glass', [...HOME_SECTIONS]),
  ...Object.entries(ROTTEN).map(([slug, sections]) => themed(slug, 'border', sections)),
];

let stack: FakeSiteStack;
test.beforeAll(async () => { stack = await startFakeSiteStack(sites, { host: 'intacto.localhost', path: '/' }); });
test.afterAll(async () => stack?.stop());
const home = async (site: string) => {
  const r = await getWithHost(`${stack.baseUrl}/`, `${site}.localhost`);
  expect(r.status, site).toBe(200);
  return r.body.replaceAll(`${site}.localhost`, 'X');
};
const MARKS = { hero: 'id="ed-hero-title"', paths: 'id="rutas"', recent: 'id="ed-recent-title"', cta: 'data-cta', newsletter: 'data-newsletter-block' };
const orderOf = (body: string) =>
  Object.entries(MARKS).map(([name, mark]) => [name, body.indexOf(mark)] as const).filter(([, at]) => at >= 0).sort((a, b) => a[1] - b[1]).map(([name]) => name);

test('SCM-05 CA-5 · the saved order is drawn and what it leaves out is hidden', async () => {
  const body = await home('reordenado');
  expect(orderOf(body)).toEqual(['recent', 'newsletter', 'hero', 'cta']);
  // The paths are hidden: the button that jumps to them would go nowhere.
  expect(body).not.toContain('href="#rutas"');
  expect(body).toContain('data-cards="soft"');
  expect(body).toMatch(/<link rel="stylesheet" href="\/_astro\/editorial-modules[^"]*\.css"/);
});

test('T-16 · a rotten order is today’s home, byte for byte', async () => {
  const untouched = await home('intacto');
  expect(orderOf(untouched)).toEqual(['hero', 'paths', 'recent', 'cta', 'newsletter']);
  for (const site of [...Object.keys(ROTTEN), 'forma-rara']) expect(await home(site), site).toBe(untouched);
});

test('a card shape touches the shape only', async () => {
  const flat = await home('plano');
  expect(orderOf(flat)).toEqual(['hero', 'paths', 'recent', 'cta', 'newsletter']);
  expect(flat).toContain('data-cards="flat"');
});

test('neighbouring closing blocks share one wrapper, separated ones do not', () => {
  expect(groupSections(['hero', 'cta', 'newsletter'])).toEqual([{ wrapped: false, sections: ['hero'] }, { wrapped: true, sections: ['cta', 'newsletter'] }]);
  expect(groupSections(['cta', 'hero', 'newsletter']).map((g) => g.wrapped)).toEqual([true, false, true]);
});

test('each block is read on its own: one rotten block never takes another with it', () => {
  const modules = readModules({ ads: { publisher_id: 'pub-1111222233334444' }, layout: { card_style: 'soft', home_sections: ['x'] }, store: 4, directory: { base: 'a b' } });
  expect(modules.ads).toEqual({ publisherId: 'pub-1111222233334444' });
  expect(modules.layout).toEqual({ themed: false, cardStyle: 'soft', homeSections: HOME_SECTIONS, structure: 'magazine' });
  expect(modules.store).toBeNull();
  expect(modules.directory).toBeNull();
  for (const nothing of [undefined, null, 'x', []]) expect(readModules(nothing).layout.homeSections).toBe(HOME_SECTIONS);
});
