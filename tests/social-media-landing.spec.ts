import { expect, test } from '@playwright/test';

import { repoTenantForHost } from '../src/data/site-tenants';
import { socialMediaUrl } from '../src/lib/site-destinations';
import { getWithHost } from './helpers/http-host';
import { openTenantPage } from './helpers/tenant-browser';

/**
 * RDV-08 CA-3 — the Social media landing (epic redes-sociales-desde-verticales).
 *
 * The page renders in both trees with its "take your content to social media"
 * section (Creative Studio piece, site blog post, sales offer, origin tracked),
 * its CTA is the panel sign-in carrying the Social media section as an encoded
 * `next`, it names no provider or network, and the Solutions page shows its
 * card only because the tenant publishes the route.
 */

const PORT = Number(process.env.PLAYWRIGHT_PORT ?? 4321);
const BASE = `http://localhost:${PORT}`;
const PLATFORM_HOST = '1platform.pro';
const EN = '/solutions/social-media/';
const ES = '/es/soluciones/redes-sociales/';
const SOCIAL_QUERY = 'next=%2Fmain%2Fsocial';
// Networks too: the site's provider guards reject them, and this page talks
// about "your profiles" only.
const PROVIDERS = /openai|anthropic|\bmigo\b|tributax|pixabay|pexels|valueserp|publisuites|nicho\.ai|\bstripe\b|\bresend\b|facebook|instagram|tiktok|youtube|linkedin|twitter|threads|spotify|telegram|discord|whatsapp|google|\bmeta\b/i;

const visibleText = (html: string) =>
  html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\b[^>]*>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\b[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#39;|&rsquo;/g, '’')
    .replace(/\s+/g, ' ');

const ctaHrefs = (html: string, label: string) =>
  [...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>\s*([^<]*?)\s*<\/a>/g)].filter((m) => m[2] === label).map((m) => m[1]);

test('the CTA helper builds the exact encoded login href, and nothing without a panel', () => {
  const platform = repoTenantForHost(PLATFORM_HOST)!;
  expect(socialMediaUrl({ tenant: platform })).toBe(`https://app.1platform.pro/app/auth/login?${SOCIAL_QUERY}`);
  const noPanel = { ...platform, destinations: { ...platform.destinations, app: null } };
  expect(socialMediaUrl({ tenant: noPanel })).toBeNull();
});

for (const [locale, path, headline, cta, section, sources] of [
  [
    'en',
    EN,
    'Plan, approve and publish to your profiles from the same panel.',
    'Start publishing',
    'Take your content to social media',
    ['A Creative Studio piece', 'A post from your site’s blog', 'A sales offer', 'Origin tracked'],
  ],
  [
    'es',
    ES,
    'Planifica, aprueba y publica en tus redes desde el mismo panel.',
    'Empezar a publicar',
    'Lleva tu contenido a redes',
    ['Una pieza del Estudio creativo', 'Un artículo del blog de tu sitio', 'Una oferta de ventas', 'Con su origen'],
  ],
] as const) {
  test(`the ${locale} page renders its sections, its CTA is the encoded login href and it names no provider`, async () => {
    const res = await getWithHost(BASE + path, PLATFORM_HOST);
    expect(res.status).toBe(200);
    expect(res.body).toContain(headline);
    const text = visibleText(res.body);
    expect(text).toContain(section);
    for (const source of sources) expect(text, `the section lost «${source}»`).toContain(source);
    const hrefs = ctaHrefs(res.body, cta);
    expect(hrefs.length, 'the CTA is missing — a broken probe would pass the checks below').toBeGreaterThanOrEqual(2);
    for (const href of hrefs) expect(href).toBe(`https://app.1platform.pro/app/auth/login?${SOCIAL_QUERY}`);
    expect(text).toContain(locale === 'en' ? 'We review your social accounts every day' : 'Revisamos tus redes todos los días');
    expect(text).not.toMatch(PROVIDERS);
    expect(res.body).toMatch(/<main[\s\S]*<h1/);
  });

  test(`the four steps use the full desktop row and nothing overflows the phone at ${path}`, async () => {
    const { browser, page } = await openTenantPage(PLATFORM_HOST, path);
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      const steps = page.locator('#how-it-works .spine');
      await expect(steps.locator('li')).toHaveCount(4);
      expect(await steps.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(4);
      await page.setViewportSize({ width: 390, height: 844 });
      expect(await steps.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    } finally {
      await browser.close();
    }
  });
}

test('the Solutions page links the Social media card in both languages', async () => {
  for (const [path, href, title] of [
    ['/solutions/', EN, 'Social media'],
    ['/es/soluciones/', ES, 'Redes sociales'],
  ] as const) {
    const res = await getWithHost(BASE + path, PLATFORM_HOST);
    expect(res.status).toBe(200);
    expect(res.body, `${path} must link ${href}`).toContain(`href="${href}"`);
    expect(visibleText(res.body)).toContain(title);
  }
});
