/**
 * The shared CTAs reach the project's 48px mobile tap target (website#198), measured in
 * the browser on the built server, and nothing overflows at 375px.
 */
import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 375, height: 812 } });

const PAGES = ['/about/', '/es/nosotros/', '/solutions/prospecting/', '/es/soluciones/prospeccion/', '/pricing/', '/es/precios/'];

for (const path of PAGES) {
  test(`${path}: every visible shared CTA is at least 48px tall`, async ({ page }) => {
    expect((await page.goto(path))?.status()).toBe(200);
    await page.evaluate(() => document.fonts.ready);
    const heights = await page.locator('.btn:visible').evaluateAll((nodes) =>
      nodes.map((n) => ({ text: n.textContent?.trim(), height: n.getBoundingClientRect().height })),
    );
    expect(heights.length, 'a page with no CTA measures nothing').toBeGreaterThan(0);
    expect(heights.filter((h) => h.height < 48)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  });
}
