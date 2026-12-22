/**
 * The shared CTAs reach the project's 48px mobile tap target (website#198), measured in
 * the browser on the built server, and nothing overflows at 375px. The clinic host has
 * the classic header, whose CTA must fit down to 320px.
 */
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { startFakeSiteStack, type FakeSiteStack } from './helpers/fake-site-api';

test.use({ viewport: { width: 375, height: 812 } });

const PORT = Number(process.env.PLAYWRIGHT_PORT ?? 4321);
/** A host the repo manifest maps to the clinics tenant: its 404 has the classic chrome. */
const CLINIC_HOST = 'clinicas.1platform.dev';
const RESOLVE = `--host-resolver-rules=MAP ${CLINIC_HOST} 127.0.0.1`;
test.use({ launchOptions: { args: [RESOLVE] } });

const PAGES = [
  '/about/', '/es/nosotros/', '/solutions/prospecting/', '/es/soluciones/prospeccion/', '/pricing/', '/es/precios/',
  '/contact/', '/es/contacto/', '/no-such-page/', `http://${CLINIC_HOST}:${PORT}/no-such-page/`,
];

async function expectTapTargets(page: Page, width: number) {
  await page.evaluate(() => document.fonts.ready);
  const heights = await page.locator('.btn:visible').evaluateAll((nodes) =>
    nodes.map((n) => ({ text: n.textContent?.trim(), height: n.getBoundingClientRect().height })),
  );
  expect(heights.length, 'a page with no CTA measures nothing').toBeGreaterThan(0);
  expect(heights.filter((h) => h.height < 48)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
}

for (const path of PAGES) {
  test(`${path}: every visible shared CTA is at least 48px tall`, async ({ page }) => {
    expect((await page.goto(path))?.status()).toBe(path.includes('no-such-page') ? 404 : 200);
    await expectTapTargets(page, 375);
  });
}

/** A site with the classic header AND its CTA only exists with a stored manifest. */
test.describe('classic header', () => {
  const fixture = JSON.parse(readFileSync('tests/fixtures/service-lead-site.json', 'utf8'));
  const { tenant, pagesResponse } = fixture;
  let stack: FakeSiteStack;
  test.beforeAll(async () => {
    const locale = tenant.default_locale;
    const pages = new Map([[locale, [{ route: '@common', locale, blocks: pagesResponse.data.messages }]]]);
    stack = await startFakeSiteStack([{ tenant, pages }], { host: CLINIC_HOST, path: '/' });
  });
  test.afterAll(async () => stack?.stop());

  for (const width of [320, 375]) {
    test(`keeps its brand and its CTA apart at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 812 });
      await page.goto(`http://${CLINIC_HOST}:${stack.port}/`);
      await expectTapTargets(page, width);
      const box = async (selector: string) => (await page.locator(selector).boundingBox())!;
      const [logo, cta, rail] = [await box('.site-header__logo'), await box('.site-header__cta'), await box('.site-header__rail')];
      // At most two lines of text: more would stretch the button past the tap target.
      expect(cta.height).toBeLessThan(52);
      expect(logo.x + logo.width).toBeLessThanOrEqual(cta.x);
      expect(cta.x + cta.width).toBeLessThanOrEqual(rail.x + rail.width);
    });
  }
});
