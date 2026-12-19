import { expect, test } from '@playwright/test';

import { repoTenantForHost } from '../src/data/site-tenants';
import { contentSitesUrl } from '../src/lib/site-destinations';
import { getWithHost } from './helpers/http-host';
import { openTenantPage } from './helpers/tenant-browser';

/**
 * SCM-10 CA-4 — the content sites landing (epic sitios-de-contenido-monetizables):
 * both trees, the panel CTA, its structured data, the Solutions card, and wording that
 * names no provider (AdSense is the customer's own account) and promises nothing.
 */

const PORT = Number(process.env.PLAYWRIGHT_PORT ?? 4321);
const BASE = `http://localhost:${PORT}`;
const PLATFORM_HOST = '1platform.pro';
const EN = '/solutions/content-sites/';
const ES = '/es/soluciones/sitios-de-contenido/';
const LOGIN = 'https://app.1platform.pro/app/auth/login?next=%2Fmain%2Fwebsites';
const PROVIDERS = /openai|anthropic|\bmigo\b|tributax|pixabay|pexels|valueserp|publisuites|nicho\.ai|\bstripe\b|\bresend\b|facebook|instagram|tiktok|youtube|google|wordpress|aurora|bower/i;
/** No figure, price or promise: approval, positions and income are not ours to offer. */
const CLAIMS = /\d+\s?%|US\$|\bQ\s?\d|guarantee|garantiza|first page|primera p[aá]gina|passive income|ingresos? pasivos?|\b\d+ (customers|sites|clientes|sitios)\b/i;

const visibleText = (html: string) =>
  html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\b[^>]*>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\b[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#39;|&rsquo;/g, '’')
    .replace(/\s+/g, ' ');
const mainOf = (html: string) => /<main[\s\S]*<\/main>/.exec(html)![0];
const ctaHrefs = (html: string, label: string) =>
  [...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>\s*([^<]*?)\s*<\/a>/g)].filter((m) => m[2] === label).map((m) => m[1]);

test('the CTA helper builds the exact encoded login href, and nothing without a panel', () => {
  const platform = repoTenantForHost(PLATFORM_HOST)!;
  expect(contentSitesUrl({ tenant: platform })).toBe(LOGIN);
  expect(contentSitesUrl({ tenant: { ...platform, destinations: { ...platform.destinations, app: null } } })).toBeNull();
});

for (const [locale, path, cta, name, sections, caveat] of [
  ['en', EN, 'Create your site', 'Content sites', ['Your ads', 'Your referral links', 'Your store', 'Articles about what people are searching for', 'Sources in sight', 'Import from a spreadsheet'], 'decides on its own whether it approves it'],
  ['es', ES, 'Crear tu sitio', 'Sitios de contenido', ['Tus anuncios', 'Tus enlaces de referidos', 'Tu tienda', 'Artículos sobre lo que la gente está buscando', 'Fuentes a la vista', 'Importación desde una hoja de cálculo'], 'decide por su cuenta si lo aprueba'],
] as const) {
  test(`the ${locale} page says what the service does, promises nothing and names no provider`, async () => {
    const res = await getWithHost(BASE + path, PLATFORM_HOST);
    expect(res.status).toBe(200);
    const text = visibleText(mainOf(res.body));
    for (const section of sections) expect(text, `the page lost «${section}»`).toContain(section);
    expect(text, 'the ads promise lost its limit').toContain(caveat);
    expect(text).not.toMatch(PROVIDERS);
    expect(text).not.toMatch(CLAIMS);
    const hrefs = ctaHrefs(res.body, cta);
    expect(hrefs.length, 'the CTA is missing').toBeGreaterThanOrEqual(2);
    for (const href of hrefs) expect(href).toBe(LOGIN);
    expect(res.body).toContain('hreflang="en" href="https://1platform.pro/solutions/content-sites/"');
    expect(res.body).toContain('hreflang="es" href="https://1platform.pro/es/soluciones/sitios-de-contenido/"');
    const data = [...res.body.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].flatMap((m) => JSON.parse(m[1]));
    const service = data.find((d: any) => d['@type'] === 'Service') as any;
    expect(service.name).toBe(name);
    expect(service.url).toBe(`https://1platform.pro${path}`);
    expect(data.some((d: any) => d['@type'] === 'BreadcrumbList')).toBe(true);
  });

  test(`nothing overflows the phone and the four steps fill the desktop row at ${path}`, async () => {
    const { browser, page } = await openTenantPage(PLATFORM_HOST, path);
    try {
      for (const width of [390, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        const steps = page.locator('#how-it-works .spine');
        expect(await steps.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(width === 390 ? 1 : 4);
        if (process.env.SCM_SHOTS) {
          await page.addStyleTag({ content: '.reveal{opacity:1!important;transform:none!important}' });
          await page.screenshot({ path: `${process.env.SCM_SHOTS}/${locale}-${width}.png`, fullPage: true });
        }
      }
    } finally {
      await browser.close();
    }
  });
}

test('the Solutions page and the sitemap lead to it in both languages', async () => {
  const sitemap = (await getWithHost(`${BASE}/sitemap-0.xml`, PLATFORM_HOST)).body;
  for (const [path, href, title] of [['/solutions/', EN, 'Content sites and directories'], ['/es/soluciones/', ES, 'Sitios de contenido y directorios']] as const) {
    const res = await getWithHost(BASE + path, PLATFORM_HOST);
    expect(res.body, `${path} must link ${href}`).toContain(`href="${href}"`);
    expect(visibleText(res.body)).toContain(title);
    expect(sitemap).toContain(`<loc>https://1platform.pro${href}</loc>`);
  }
});
