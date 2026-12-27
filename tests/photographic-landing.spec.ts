import { spawn, spawnSync, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { join } from 'node:path';

import AxeBuilder from '@axe-core/playwright';
import { chromium, expect, test as base, type Browser, type Page } from '@playwright/test';
import type { SiteTenant } from '../src/lib/site-api';
import { repoTenantForHost } from '../src/data/site-tenants';
import { getWithHost } from './helpers/http-host';
import accessMessages from '../src/i18n/messages/pages/access';
import requestAccessMessages from '../src/i18n/messages/pages/request-access';
import paymentLinkMessages from '../src/i18n/messages/pages/payment-link';
import codMessages from '../src/i18n/messages/pages/cash-on-delivery';

/**
 * Built Astro/Node integration with contractual HTTP responses and actual Host
 * resolution. This is intentionally not the private-DB /verify-epic-e2e bank.
 */
type SiteFixture = {
  tenant: SiteTenant;
  pagesResponse: {
    success: boolean;
    data: {
      slug: string;
      locale: string;
      pages: { route: string; locale: string; blocks: Record<string, string> }[];
      messages: Record<string, string>;
    };
    msg: string;
  };
};

const ROOT = process.cwd();
const fixture = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/photographic-site.json'), 'utf8')) as SiteFixture;
const HOST = 'medipago.gt';
const PLATFORM_HOST = '1platform.pro';
const platformTenant = repoTenantForHost(PLATFORM_HOST)!;
const platformContent = new Map<string, SiteFixture['pagesResponse']>();
const INFRA_ACCESS_HOST = 'infrastructure-access.example';
const infrastructureAccess = JSON.parse(readFileSync(join(ROOT, 'docs/infrastructure-access/activation.json'), 'utf8'));
const infrastructureAccessTenant = {
  ...platformTenant, slug: 'infrastructure-access', domain: INFRA_ACCESS_HOST,
  pages: [...platformTenant.pages, ...infrastructureAccess.add_routes],
  destinations: { ...platformTenant.destinations, ...infrastructureAccess.destinations_patch },
};
const infrastructureAccessContent = new Map<string, SiteFixture['pagesResponse']>();
// The bench rollback state: routes still published, access copy already gone.
const INFRA_STALE_HOST = 'infrastructure-stale.example';
const infrastructureStaleTenant = { ...infrastructureAccessTenant, slug: 'infrastructure-stale', domain: INFRA_STALE_HOST };
const ALTERNATE_HOST = 'aurora-photographic.example';
const ALTERNATE_NAME = 'Salud Aurora';
const alternate: SiteFixture = JSON.parse(JSON.stringify(fixture).replaceAll('Medipago', ALTERNATE_NAME));
alternate.tenant = {
  ...alternate.tenant,
  slug: 'photographic-aurora',
  domain: ALTERNATE_HOST,
  brand_name: ALTERNATE_NAME,
  brand_wordmark: ALTERNATE_NAME,
  brand_mark: 'A',
  brand_assets: null,
  theme: { ...alternate.tenant.theme, accent: '#233c8f', display_font: 'space-grotesk' },
  destinations: { ...alternate.tenant.destinations, support: 'https://contacto.aurora.example/alta' },
};
alternate.pagesResponse.data.slug = alternate.tenant.slug;
const ACCESS_HOST = 'commerce-access.example';
const accessFixture: SiteFixture = JSON.parse(JSON.stringify(fixture).replaceAll('Medipago', 'Comercio Aurora'));
accessFixture.tenant = {
  ...accessFixture.tenant,
  slug: 'commerce-access', domain: ACCESS_HOST, brand_name: 'Comercio Aurora',
  brand_wordmark: 'Comercio Aurora', brand_mark: 'C', brand_assets: null,
  pages: ['/', '/access/', '/request-access/'],
  theme: { accent: '#1748a7', accent_contrast: '#ffffff', display_font: 'manrope' },
  destinations: { ...accessFixture.tenant.destinations, app: 'https://panel.commerce.example/auth/login', support: 'https://wa.me/15035550123' },
};
accessFixture.pagesResponse.data.slug = accessFixture.tenant.slug;
Object.assign(accessFixture.pagesResponse.data.messages, accessMessages.es, requestAccessMessages.es, {
  'photographic.theme.palette': 'brand', 'photographic.hero.image': 'commerce',
});
// Each cache state owns a host/slug: switching hosts must not reuse another
// tenant's healthy access copy. These are photographic, not infrastructure.
const accessTransitions: SiteFixture[] = [];
for (const locale of ['es', 'en'] as const) {
  for (const state of ['complete', 'missing-entry', 'missing-request', 'missing-destination', 'invalid-destination', 'routes-absent']) {
    const candidate: SiteFixture = structuredClone(accessFixture);
    candidate.tenant.slug = `access-${locale}-${state}`;
    candidate.tenant.domain = `${candidate.tenant.slug}.example`;
    candidate.tenant.default_locale = locale;
    candidate.tenant.locales = [locale];
    candidate.pagesResponse.data.slug = candidate.tenant.slug;
    candidate.pagesResponse.data.locale = locale;
    for (const item of candidate.pagesResponse.data.pages) item.locale = locale;
    const messages = candidate.pagesResponse.data.messages;
    Object.assign(messages, accessMessages[locale], requestAccessMessages[locale]);
    if (state === 'missing-entry') delete messages['access.entry'];
    if (state === 'missing-request') delete messages['access.request'];
    if (state === 'missing-destination') candidate.tenant.destinations.app = null;
    if (state === 'invalid-destination') candidate.tenant.destinations.app = 'javascript:alert(1)';
    if (state === 'routes-absent') candidate.tenant.pages = ['/'];
    accessTransitions.push(candidate);
  }
}
// The payment link page is opt-in: route and copy live in the tenant's content.
const PAYMENT_LINK_HOST = 'payment-link.example';
const PAYMENT_LINK_STALE_HOST = 'payment-link-stale.example';
const paymentLink: SiteFixture = structuredClone(accessFixture);
Object.assign(paymentLink.tenant, { slug: 'payment-link', domain: PAYMENT_LINK_HOST, pages: ['/', '/payment-link/'] });
paymentLink.pagesResponse.data.slug = paymentLink.tenant.slug;
Object.assign(paymentLink.pagesResponse.data.messages, {
  'photographic.calculator.commissionBasisPoints': '653', 'photographic.calculator.fixed.cents': '168',
});
const paymentLinkStale: SiteFixture = structuredClone(paymentLink);
Object.assign(paymentLinkStale.tenant, { slug: 'payment-link-stale', domain: PAYMENT_LINK_STALE_HOST });
paymentLinkStale.pagesResponse.data.slug = paymentLinkStale.tenant.slug;
Object.assign(paymentLink.pagesResponse.data.messages, paymentLinkMessages.es);
// Cash on delivery is opt-in the same way; `stale` lists the route before its copy.
const COD_HOST = 'cash-on-delivery.example';
const COD_STALE_HOST = 'cash-on-delivery-stale.example';
const cod: SiteFixture = structuredClone(accessFixture);
Object.assign(cod.tenant, { slug: 'cash-on-delivery', domain: COD_HOST, pages: ['/', '/cash-on-delivery/'] });
cod.pagesResponse.data.slug = cod.tenant.slug;
const codStale: SiteFixture = structuredClone(cod);
Object.assign(codStale.tenant, { slug: 'cash-on-delivery-stale', domain: COD_STALE_HOST });
codStale.pagesResponse.data.slug = codStale.tenant.slug;
Object.assign(cod.pagesResponse.data.messages, codMessages.es);
// A commerce tenant with every optional block: Delivery, the named advertising
// channel, seven shortcuts, the sales route and a visitor-entered percentage.
const COMMERCE_HOST = 'vendefacil.1platform.pro';
const commerce = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/vendefacil-site.json'), 'utf8')) as SiteFixture;
// The same tenant's content as PROD served it on 2026-10-02, before it opts in:
// deploying this renderer ahead of the content activation must keep it serving.
const PLAIN_COMMERCE_HOST = 'commerce-plain.example';
const plainCommerce = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/vendefacil-live-site.json'), 'utf8')) as SiteFixture;
plainCommerce.tenant = { ...plainCommerce.tenant, slug: 'commerce-plain', domain: PLAIN_COMMERCE_HOST };
plainCommerce.pagesResponse.data.slug = plainCommerce.tenant.slug;
const BEFORE_SERVICES_HOST = 'commerce-before-services.example';
const beforeServices = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/vendefacil-before-services.json'), 'utf8')) as SiteFixture;
beforeServices.tenant = { ...beforeServices.tenant, slug: 'commerce-before-services', domain: BEFORE_SERVICES_HOST };
beforeServices.pagesResponse.data.slug = beforeServices.tenant.slug;
// The alternate tenant states a percentage AND a fixed charge per collection (Core D-5).
alternate.pagesResponse.data.messages['photographic.calculator.commissionBasisPoints'] = '350';
alternate.pagesResponse.data.messages['photographic.calculator.fixed.cents'] = '168';
for (const page of alternate.pagesResponse.data.pages) {
  if ('photographic.calculator.commissionBasisPoints' in page.blocks) {
    page.blocks['photographic.calculator.commissionBasisPoints'] = '350';
    page.blocks['photographic.calculator.fixed.cents'] = '168';
  }
}

let api: Server | null = null;
let app: ChildProcessWithoutNullStreams | null = null;
let tenantBrowser: Browser | null = null;
let appBaseUrl = '';
let appPort = 0;
let appOutput = '';
const resolvedHosts = new Set<string>();

const test = base.extend<{ landingPage: Page }>({
  landingPage: async ({}, use) => {
    if (!tenantBrowser) throw new Error('Tenant browser is not running');
    const context = await tenantBrowser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US' });
    const page = await context.newPage();
    await use(page);
    await context.close();
  },
});

function listen(server: Server): Promise<number> {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.off('error', reject);
      const address = server.address();
      if (!address || typeof address === 'string') return reject(new Error('No TCP address'));
      resolve(address.port);
    });
  });
}

function close(server: Server): Promise<void> {
  return new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}

async function stopApp() {
  if (!app || app.exitCode !== null) return;
  const current = app;
  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => { current.kill('SIGKILL'); resolve(); }, 3_000);
    current.once('exit', () => { clearTimeout(timer); resolve(); });
    current.kill('SIGTERM');
  });
}

async function gotoLanding(page: Page, host = HOST) {
  const response = await page.goto(`http://${host}:${appPort}/`);
  expect(response?.status()).toBe(200);
  await expect(page.locator('body')).toHaveAttribute('data-enhanced', 'true');
  await page.evaluate(() => document.fonts.ready);
}

async function checkOverflow(page: Page) {
  const layout = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }));
  expect(layout.scroll, `Page overflows ${layout.viewport}px viewport`).toBeLessThanOrEqual(layout.viewport);
}

test.describe.configure({ mode: 'default' });

test.beforeAll(async () => {
  expect(existsSync(join(ROOT, 'dist/server/entry.mjs')), 'Build the real Node adapter first').toBe(true);
  const exportPath = join(ROOT, 'test-results/photographic-oneplatform.json');
  mkdirSync(join(ROOT, 'test-results'), { recursive: true });
  const exported = spawnSync(process.execPath, ['scripts/export-site-content.mjs', '--out', exportPath], { cwd: ROOT, encoding: 'utf8' });
  expect(exported.status, exported.stderr).toBe(0);
  const catalogue = JSON.parse(readFileSync(exportPath, 'utf8')) as { documents: { route: string; locale: string; published: boolean; blocks: Record<string, string> }[] };
  for (const locale of platformTenant.locales) {
    const pages = catalogue.documents.filter((document) => document.locale === locale && document.published);
    const messages: Record<string, string> = Object.assign({}, ...pages.map((document) => document.blocks));
    // Production serves the content PUBLISHED before SRV, which has no label for
    // the documentation links; the page must render without it (t() would throw).
    delete messages['infrastructure.capabilities.documentation'];
    platformContent.set(locale, { success: true, data: { slug: platformTenant.slug, locale, pages, messages }, msg: 'ok' });
    const accessPages = infrastructureAccess.documents.filter((document: { locale: string }) => document.locale === locale);
    // Infrastructure access must not depend on the clinic's commercial catalogue.
    const infrastructureMessages = Object.fromEntries(Object.entries(messages).filter(([key]) => !key.startsWith('photographic.') || key === 'photographic.theme.layout'));
    Object.assign(infrastructureMessages, ...accessPages.map((document: { blocks: Record<string, string> }) => document.blocks));
    infrastructureAccessContent.set(locale, { success: true, data: { slug: infrastructureAccessTenant.slug, locale, pages: [...pages, ...accessPages], messages: infrastructureMessages }, msg: 'ok' });
  }
  api = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://contract');
    response.setHeader('content-type', 'application/json; charset=utf-8');
    if (url.pathname.endsWith('/sites/by-host')) {
      const host = url.searchParams.get('host') ?? '';
      resolvedHosts.add(host);
      if (host === PLATFORM_HOST) return response.end(JSON.stringify({ success: true, data: platformTenant, msg: 'Site resolved' }));
      if (host === INFRA_ACCESS_HOST) return response.end(JSON.stringify({ success: true, data: infrastructureAccessTenant, msg: 'Site resolved' }));
      if (host === INFRA_STALE_HOST) return response.end(JSON.stringify({ success: true, data: infrastructureStaleTenant, msg: 'Site resolved' }));
      const transition = accessTransitions.find(candidate => candidate.tenant.domain === host);
      if (transition) return response.end(JSON.stringify({ success: true, data: transition.tenant, msg: 'Site resolved' }));
      const selected = ({ [HOST]: fixture, [ALTERNATE_HOST]: alternate, [ACCESS_HOST]: accessFixture, [COMMERCE_HOST]: commerce, [PLAIN_COMMERCE_HOST]: plainCommerce, [BEFORE_SERVICES_HOST]: beforeServices, [PAYMENT_LINK_HOST]: paymentLink, [PAYMENT_LINK_STALE_HOST]: paymentLinkStale, [COD_HOST]: cod, [COD_STALE_HOST]: codStale } as Record<string, SiteFixture>)[host] ?? null;
      if (selected) return response.end(JSON.stringify({ success: true, data: selected.tenant, msg: 'Site resolved' }));
    } else {
      const match = /\/sites\/([^/]+)\/pages$/.exec(url.pathname);
      const accessContent = match?.[1] === infrastructureAccessTenant.slug ? infrastructureAccessContent.get(url.searchParams.get('locale') ?? '') : null;
      if (accessContent) return response.end(JSON.stringify(accessContent));
      const stale = match?.[1] === infrastructureStaleTenant.slug ? platformContent.get(url.searchParams.get('locale') ?? '') : null;
      if (stale) {
        const messages = Object.fromEntries(Object.entries(stale.data.messages).filter(([key]) => !key.startsWith('access.')));
        return response.end(JSON.stringify({ ...stale, data: { ...stale.data, slug: infrastructureStaleTenant.slug, messages } }));
      }
      const content = match?.[1] === platformTenant.slug ? platformContent.get(url.searchParams.get('locale') ?? '') : null;
      if (content) return response.end(JSON.stringify(content));
      const selected = [fixture, alternate, accessFixture, commerce, plainCommerce, beforeServices, paymentLink, paymentLinkStale, cod, codStale, ...accessTransitions].find((candidate) => candidate.tenant.slug === match?.[1]);
      if (selected && url.searchParams.get('locale') === selected.tenant.default_locale) {
        return response.end(JSON.stringify(selected.pagesResponse));
      }
    }
    // The Core's blog surface, like the real one: a published site lists an empty blog
    // (200) and answers a typed 404 for a post or block it does not have. A bare 404 now
    // means "the Core has no such route" and the site answers 503 (red team, 2026-11-10).
    const blog = /\/sites\/[^/]+\/blog(?:\/([^/]+))?$/.exec(url.pathname);
    if (blog) {
      if (!blog[1]) return response.end(JSON.stringify({ success: true, data: { items: [], page: 1, page_size: 50, total: 0 }, msg: 'Site blog listed' }));
      response.statusCode = 404;
      const code = blog[1] === 'editorial' ? 'site_unresolved' : 'site_blog_post_not_found';
      return response.end(JSON.stringify({ success: false, data: { code }, msg: 'Not found' }));
    }
    response.statusCode = 404;
    response.end(JSON.stringify({ success: false, data: null, msg: 'Site not found' }));
  });
  const apiPort = await listen(api);
  const reservation = createServer();
  appPort = await listen(reservation);
  await close(reservation);
  appBaseUrl = `http://127.0.0.1:${appPort}`;
  app = spawn(process.execPath, ['dist/server/entry.mjs'], {
    cwd: ROOT,
    env: { ...process.env, HOST: '127.0.0.1', PORT: String(appPort), SITE_MANIFEST_SOURCE: 'api', SITE_API_BASE_URL: `http://127.0.0.1:${apiPort}` },
    stdio: 'pipe',
  });
  app.stdout.on('data', (chunk) => { appOutput += String(chunk); });
  app.stderr.on('data', (chunk) => { appOutput += String(chunk); });
  await expect.poll(async () => {
    if (app?.exitCode !== null) throw new Error(`Node adapter exited: ${appOutput}`);
    try { return (await getWithHost(`${appBaseUrl}/`, HOST)).status; } catch { return 0; }
  }, { timeout: 30_000, message: 'The built tenant route must start' }).toBe(200);
  tenantBrowser = await chromium.launch({
    args: [`--host-resolver-rules=${[HOST, ALTERNATE_HOST, PLATFORM_HOST, INFRA_ACCESS_HOST, INFRA_STALE_HOST, ACCESS_HOST, COMMERCE_HOST, PLAIN_COMMERCE_HOST, BEFORE_SERVICES_HOST, PAYMENT_LINK_HOST, PAYMENT_LINK_STALE_HOST, COD_HOST, COD_STALE_HOST, ...accessTransitions.map(candidate => candidate.tenant.domain)].map((name) => `MAP ${name} 127.0.0.1`).join(', ')}`],
  });
});

test.afterAll(async () => {
  await tenantBrowser?.close();
  await stopApp();
  if (api) await close(api);
  tenantBrowser = null;
  app = null;
  api = null;
});

test('actual tenant Host renders the approved SSR page, metadata and configured support destinations', async ({ landingPage: page }) => {
  const raw = await getWithHost(`${appBaseUrl}/`, HOST);
  expect(raw.status).toBe(200);
  expect(raw.body).toContain('data-home-template="photographic-service"');
  expect(raw.body).not.toMatch(/noindex|contact-dialog|PROTOTYPE_SITE|prototipo/i);
  // The edge's email obfuscation would turn the example into a /cdn-cgi/l/email-protection
  // link reading "[email protected]" without JavaScript. The marker keeps it plain text.
  expect(raw.body).toMatch(/<!--email_off-->[^<]*consulta@minombre\.com[^<]*<!--\/email_off-->/);
  await gotoLanding(page);
  expect(new URL(page.url()).hostname).toBe(HOST);
  expect(resolvedHosts.has(HOST)).toBe(true);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://${HOST}/`);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', `https://${HOST}/`);
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  await expect(page.locator('.site-header .wordmark')).toHaveText('Medipago');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('h1')).toHaveCSS('font-family', /Manrope/);
  await expect(page.locator('.panel-demo')).toHaveCSS('font-family', /PanelInter/);
  await expect(page.locator('.panel-demo')).toHaveCSS('font-size', '16px');
  await expect(page.locator('.panel-footnote p')).toHaveCSS('font-size', '16px');
  const text = await page.locator('body').innerText();
  expect(text).toMatch(/facturación automática/i);
  expect(text).toContain('Los importes y movimientos de esta demostración son ficticios');
  expect(text).not.toMatch(/factura asistida|Android|prototipo|contacto simulado|tarifas pendientes|\bUSD\b/i);
  // The approved personal address is illustrative copy, never a contact link.
  await expect(page.locator('.onboarding-copy')).toContainText('como consulta@minombre.com');
  await expect(page.locator('[data-support-cta="onboarding"]')).toHaveText('Consultar por mi correo');
  await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0);
  const destinations = await page.locator('[data-support-cta]').evaluateAll((links) => links.map((link) => ({
    placement: link.getAttribute('data-support-cta'), href: link.getAttribute('href'),
  })));
  expect(destinations.length).toBeGreaterThanOrEqual(8);
  for (const destination of destinations) {
    expect(destination.href).toBeTruthy();
    const actual = new URL(destination.href!);
    const configured = new URL(fixture.tenant.destinations.support!);
    expect(`${actual.origin}${actual.pathname}`).toBe(`${configured.origin}${configured.pathname}`);
    expect(actual.searchParams.get('text')).toBe(
      fixture.pagesResponse.data.messages[`photographic.contact.messages.${destination.placement}`],
    );
  }
  // Inspect configured destinations without opening a third-party chat.
  const links = await page.locator('a[href^="#"]').evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute('href')!.slice(1)));
  for (const id of new Set(links)) await expect(page.locator(`[id="${id}"]`)).toHaveCount(1);
});

test('without JavaScript copy, all demonstration views, FAQ and default calculation remain available', async () => {
  if (!tenantBrowser) throw new Error('Tenant browser is not running');
  const context = await tenantBrowser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  try {
    expect((await page.goto(`http://${HOST}:${appPort}/`))?.status()).toBe(200);
    for (const name of ['summary', 'billing', 'withdrawals']) await expect(page.locator(`#panel-${name}`)).toBeVisible();
    await expect(page.locator('[data-panel-tab]:visible')).toHaveCount(0);
    await expect(page.locator('#calc-amount')).toBeDisabled();
    await expect(page.locator('#calc-net')).toHaveText(/Q\s?95\.10/);
    await expect(page.locator('#calc-fee')).toHaveText(/Q\s?4\.90/);
    await expect(page.locator('#calc-status')).not.toBeEmpty();
    await expect(page.locator('.hero-motion')).toHaveCount(0);
    await expect(page.locator('.hero-eyebrow')).toHaveCount(0);
    await expect(page.locator('#mobile-menu')).toBeVisible();
    // The semantic FAQ contract belongs to the tenant that publishes it.
    const questions = page.locator('#faq-list > details');
    expect(await questions.count()).toBeGreaterThanOrEqual(2);
    await questions.first().locator('summary').click();
    await expect(questions.first()).toHaveAttribute('open', '');
    await expect(questions.first().locator('p')).toBeVisible();
    await checkOverflow(page);
  } finally { await context.close(); }

  // Axe itself requires JavaScript. Audit the same unenhanced SSR DOM in a
  // separate context with all application scripts blocked at the network.
  const auditContext = await tenantBrowser.newContext({ viewport: { width: 390, height: 844 } });
  await auditContext.route('**/*', (route) => route.request().resourceType() === 'script' ? route.abort() : route.continue());
  const auditPage = await auditContext.newPage();
  try {
    await auditPage.goto(`http://${HOST}:${appPort}/`);
    await expect(auditPage.locator('body')).not.toHaveAttribute('data-enhanced');
    await expect(auditPage.locator('[data-panel-screen]:visible')).toHaveCount(3);
    await auditPage.locator('#faq-list > details').first().locator('summary').click();
    await expect(auditPage.locator('#faq-list > details').first().locator('p')).toBeVisible();
    const accessibility = await new AxeBuilder({ page: auditPage }).analyze();
    expect(accessibility.violations).toEqual([]);
  } finally { await auditContext.close(); }
});

test('mobile navigation stays fixed and supports native anchors, focus and Escape', async ({ landingPage: page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoLanding(page);
  const toggle = page.locator('.menu-toggle');
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#mobile-menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await expect(page.locator('#mobile-menu')).toBeHidden();
  await toggle.click();
  await page.locator('#mobile-menu a[href="#su-panel"]').click();
  await expect(page).toHaveURL(/#su-panel$/);
  await expect(page.locator('#su-panel')).toBeFocused();
  await expect(page.locator('#mobile-menu')).toBeHidden();
  await expect(page.locator('.site-header')).toHaveCSS('position', 'fixed');
  await expect(page.locator('.site-header')).toHaveClass(/is-scrolled/);
  const top = await page.locator('.site-header').evaluate((header) => header.getBoundingClientRect().top);
  expect(top).toBeGreaterThanOrEqual(0);
  expect(top).toBeLessThan(30);
  await expect(page.locator('.button-header')).toBeInViewport();
  await page.locator('.button-header').focus();
  await page.keyboard.press('Tab');
  await expect(toggle).toBeFocused();
  const focus = await toggle.evaluate((element) => ({ outline: getComputedStyle(element).outlineStyle, shadow: getComputedStyle(element).boxShadow }));
  expect(focus.outline !== 'none' || focus.shadow !== 'none').toBe(true);
});

test('the demonstration has keyboard tabs, payment-channel filters and separate gross collections and withdrawals', async ({ landingPage: page }) => {
  await gotoLanding(page);
  const summary = page.locator('[data-panel-tab="summary"]');
  const billing = page.locator('[data-panel-tab="billing"]');
  const withdrawals = page.locator('[data-panel-tab="withdrawals"]');
  await summary.focus();
  await page.keyboard.press('ArrowDown');
  await expect(billing).toBeFocused();
  await expect(billing).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#panel-billing')).toBeVisible();
  await expect(page.locator('#panel-summary')).toBeHidden();
  await expect(page.locator('#panel-billing .panel-callout')).toContainText('antes de comisiones');
  await expect(page.locator('#faq-list details')).toHaveCount(3);
  await expect(page.locator('.panel-sidebar-note')).toHaveText('Cobros y retirospor separado');
  await expect(page.locator('#panel-billing [data-panel-money="collected"]')).toHaveText(/Q\s?480\.00/);
  await page.locator('[data-panel-filter="card"]').click();
  await expect(page.locator('#panel-transaction-rows tr:visible')).toHaveCount(1);
  await expect(page.locator('#panel-transaction-rows tr:visible')).toContainText(/Q\s*300\.00/);
  await expect(page.locator('#panel-filter-status')).toContainText('1');
  await page.locator('[data-panel-filter="link"]').click();
  await expect(page.locator('#panel-transaction-rows tr:visible')).toContainText(/Q\s*180\.00/);
  await page.locator('[data-panel-filter="all"]').click();
  await expect(page.locator('#panel-transaction-rows tr:visible')).toHaveCount(2);
  await billing.focus();
  await page.keyboard.press('End');
  await expect(withdrawals).toBeFocused();
  await expect(page.locator('#panel-withdrawals [data-panel-money="withdraw"]')).toHaveText(/Q\s?0\.00/);
  await expect(page.locator('#panel-withdrawals .panel-disabled')).toBeDisabled();
  await expect(page.locator('#panel-withdrawals .panel-page-desc')).toHaveText('Consulte el saldo disponible y los requisitos para solicitar un retiro.');
  await expect(page.locator('#panel-withdrawals .panel-disabled')).toHaveText('Solicitar retiro');
  await expect(page.locator('#withdraw-reason')).toHaveText('Esta vista de ejemplo no presenta saldo disponible ni una cuenta de retiro configurada.');
  await expect(page.locator('#method-title')).toHaveText('Cuenta de retiro no configurada');
  await expect(page.locator('#method-title')).toHaveCSS('color', 'rgb(32, 36, 34)');
  expect(await page.locator('.panel-section p').evaluateAll((paragraphs) => paragraphs.every((paragraph) => getComputedStyle(paragraph).textWrap === 'wrap'))).toBe(true);
  await expect(page.locator('#panel-withdrawals details summary')).toHaveText('Requisitos para solicitar un retiro');
  await expect(page.locator('#panel-withdrawals details li')).toHaveText(['Una cuenta de retiro configurada.', 'Saldo retirable suficiente en quetzales.', 'Confirmar el importe y la cuenta de destino.']);
  await expect(page.locator('#panel-withdrawals')).not.toContainText(/saldo mínimo|Sin métodos|Pedir retiro/);
  await expect(page.locator('#su-panel')).toHaveCSS('scroll-margin-top', '0px');
  await expect(page.locator('#su-panel .eyebrow')).toHaveCSS('font-family', /Manrope/);
  await expect(page.locator('#su-panel .eyebrow')).toHaveCSS('display', 'block');
  await expect(page.locator('.panel-empty > .icon')).toHaveCSS('display', 'inline');
  await page.setViewportSize({ width: 360, height: 800 });
  await expect(page.locator('.panel-tabs')).toHaveAttribute('aria-orientation', 'horizontal');
  await page.keyboard.press('ArrowRight');
  await expect(summary).toBeFocused();
  await page.keyboard.press('End');
  await expect(withdrawals).toBeFocused();
  await page.keyboard.press('Home');
  await expect(summary).toBeFocused();
  await page.locator('[data-panel-go="billing"]').first().click();
  await expect(billing).toBeFocused();
});

test('one editable amount uses the configured rate, clears stale results and recovers from invalid input', async ({ landingPage: page }) => {
  await gotoLanding(page);
  const form = page.locator('#price-calculator');
  const amount = page.locator('#calc-amount');
  await expect(form.locator('input:not(:disabled), select, textarea')).toHaveCount(1);
  await expect(page.locator('[data-commission]')).toHaveText('4.9%');
  await expect(page.locator('#calc-net')).toHaveText(/Q\s?95\.10/);
  await expect(page.locator('#calc-fee')).toHaveText(/Q\s?4\.90/);
  await expect(page.locator('#calc-status')).toBeEmpty();
  await amount.fill('5');
  await expect(page.locator('#calc-net')).toHaveText('—');
  await expect(page.locator('#calc-status')).toHaveText(fixture.pagesResponse.data.messages['photographic.calculator.changed']);
  await amount.press('Enter');
  await expect(page.locator('#calc-net')).toHaveText(/Q\s?4\.75/);
  await expect(page.locator('#calc-fee')).toHaveText(/Q\s?0\.25/);
  for (const invalid of ['0', '-1', '1.234', '1e2']) {
    await amount.fill(invalid);
    await form.locator('button[type="submit"]').click();
    await expect(amount).toBeFocused();
    await expect(amount).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#calc-net')).toHaveText('—');
    await expect(page.locator('#calc-fee')).toHaveText('—');
    await expect(page.locator('#calc-error')).not.toBeEmpty();
  }
  await amount.fill('100,00');
  await amount.press('Enter');
  await expect(amount).not.toHaveAttribute('aria-invalid');
  await expect(page.locator('#calc-error')).toBeEmpty();
  await expect(page.locator('#calc-net')).toHaveText(/Q\s?95\.10/);
});

test('photograph and flow play automatically, restart on re-entry and respect reduced motion', async ({ landingPage: page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await gotoLanding(page);
  const hero = page.locator('.hero');
  const photo = page.locator('.hero-photo');
  await expect(page.locator('.hero-motion')).toHaveCount(0);
  await expect(page.locator('[data-replay]')).toHaveCount(0);
  await expect(page.locator('.hero-eyebrow')).toHaveCount(0);
  await expect(hero).toHaveAttribute('data-motion', 'playing');
  const first = await photo.evaluate((element) => getComputedStyle(element).transform);
  await expect.poll(() => photo.evaluate((element) => getComputedStyle(element).transform)).not.toBe(first);
  const flow = page.locator('.flow-panel');
  await flow.scrollIntoViewIfNeeded();
  await expect(flow).toHaveAttribute('data-animated', '');
  await expect(hero).toHaveAttribute('data-motion', 'paused');
  await photo.evaluate(async (element) => {
    // CSS pause is committed on the next animation frame. Measure only once
    // the browser confirms that transition, then require an unchanged matrix.
    await Promise.all(element.getAnimations().map((animation) => animation.ready));
  });
  const paused = await photo.evaluate((element) => getComputedStyle(element).transform);
  await page.waitForTimeout(250); // Compare animation frames while the photograph is offscreen.
  expect(await photo.evaluate((element) => getComputedStyle(element).transform)).toBe(paused);
  await expect.poll(() => flow.evaluate((element) => Math.max(0, ...element.getAnimations({ subtree: true }).map((animation) => Number(animation.currentTime))))).toBeGreaterThan(300);
  const firstStart = await flow.evaluate((element) => element.getAnimations({ subtree: true })[0].startTime);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(flow).not.toHaveAttribute('data-animated');
  await expect(hero).toHaveAttribute('data-motion', 'playing');
  await expect.poll(() => photo.evaluate((element) => getComputedStyle(element).transform)).not.toBe(paused);
  await flow.scrollIntoViewIfNeeded();
  await expect(flow).toHaveAttribute('data-playing', 'true');
  await expect.poll(() => flow.evaluate((element) => element.getAnimations({ subtree: true })[0]?.startTime)).toBeGreaterThan(Number(firstStart));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(hero).toHaveAttribute('data-motion', 'reduced');
  await expect(page.locator('[data-replay]:visible')).toHaveCount(0);
  await expect(photo).toHaveCSS('animation-name', 'none');
  await expect(flow).not.toHaveAttribute('data-animated');
  await expect(page.locator('#calc-amount')).toBeEnabled();
});

for (const [host, path] of [[HOST, '/']] as const) {
  for (const width of [1440, 390]) {
    test(`illustrations autoplay when visible and on return: ${host}${path} ${width}px`, async ({ landingPage: page }) => {
      await page.setViewportSize({ width, height: width === 1440 ? 900 : 844 });
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto(`http://${host}:${appPort}${path}`);
      await expect(page.locator('body')).toHaveAttribute('data-enhanced', 'true');
      await expect(page.locator('[data-replay]')).toHaveCount(0);
      const cards = page.locator('.service-card');
      if (width === 390) {
        // Reading the title alone must not consume an offscreen illustration.
        await cards.first().evaluate((card) => window.scrollTo({
          top: window.scrollY + card.getBoundingClientRect().top - window.innerHeight + 120,
          behavior: 'instant',
        }));
        await expect(cards.first()).not.toHaveAttribute('data-animated');
      }
      for (const card of await cards.all()) {
        await card.locator('.service-stage').scrollIntoViewIfNeeded();
        await expect(card).toHaveAttribute('data-playing', 'true');
        await expect.poll(() => card.evaluate((element) => element.getAnimations({ subtree: true })
          .filter((animation) => animation.playState === 'running').length)).toBeGreaterThan(0);
        const firstStart = await card.evaluate((element) => element.getAnimations({ subtree: true })[0].startTime);
        await expect.poll(() => card.evaluate((element) => Math.max(0, ...element.getAnimations({ subtree: true })
          .map((animation) => Number(animation.currentTime))))).toBeGreaterThan(300);
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
        await expect(card).not.toHaveAttribute('data-animated');
        await card.locator('.service-stage').scrollIntoViewIfNeeded();
        await expect.poll(() => card.evaluate((element) => element.getAnimations({ subtree: true })[0]?.startTime)).toBeGreaterThan(Number(firstStart));
      }
      await page.emulateMedia({ reducedMotion: 'reduce' });
      for (const card of await cards.all()) {
        await expect(card).not.toHaveAttribute('data-animated');
        expect(await card.evaluate((element) => element.getAnimations({ subtree: true }).length)).toBe(0);
      }
    });
  }
}

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 360, height: 800 }, { width: 430, height: 932 }, { width: 844, height: 390 }]) {
  test(`all page sections and panel views reflow and pass Axe at ${viewport.width}px`, async ({ landingPage: page }, testInfo) => {
    test.setTimeout(90_000);
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await gotoLanding(page);
    // Captures belong to this run's output, not to the tracked evidence/ folder:
    // writing there dirtied the worktree on every suite run.
    const evidence = testInfo.outputPath('evidence');
    mkdirSync(evidence, { recursive: true });
    // Visit the lazy image before checking all page assets and making a full-page capture.
    await page.locator('.onboarding-photo').scrollIntoViewIfNeeded();
    await expect.poll(() => page.locator('img').evaluateAll((images) => images.every((image) => image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0))).toBe(true);
    for (const name of ['summary', 'billing', 'withdrawals']) {
      await page.locator(`[data-panel-tab="${name}"]`).click();
      await checkOverflow(page);
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations, `${viewport.width}px ${name}: ${JSON.stringify(results.violations)}`).toEqual([]);
      const file = join(evidence, `${viewport.width}-panel-${name}.png`);
      await page.locator('#su-panel').screenshot({ path: file, animations: 'disabled' });
      await testInfo.attach(`${viewport.width}-panel-${name}`, { path: file, contentType: 'image/png' });
    }
    await page.locator('[data-panel-tab="summary"]').click();
    await page.locator('#faq-list summary').first().click();
    await expect(page.locator('#faq-list details').first()).toHaveAttribute('open', '');
    await page.evaluate(() => window.scrollTo(0, 0));
    const file = join(evidence, `${viewport.width}-full-page.png`);
    await page.screenshot({ path: file, fullPage: true, animations: 'disabled' });
    await testInfo.attach(`${viewport.width}-full-page`, { path: file, contentType: 'image/png' });
    const imageSources = await page.locator('img').evaluateAll((images) => images.map((image) => image instanceof HTMLImageElement ? image.currentSrc : ''));
    expect(imageSources.every((src) => new URL(src).hostname === HOST)).toBe(true);
  });
}

test('an unknown address on a tenant with a sign-in destination is its 404, not a 503', async () => {
  // Measured in PROD on 2026-10-03: every unknown address on vendefacil answered
  // 503. The header draws the sign-in link whenever `destinations.app` exists and
  // translated its label unconditionally; that tenant's copy has no `cta.signIn`,
  // so the 404 render threw and the middleware turned it into "service down".
  for (const host of [COMMERCE_HOST, PLAIN_COMMERCE_HOST]) {
    for (const path of ['/no-existe-xyz/', '/pricing/', '/access/', '/request-access/']) {
      const response = await getWithHost(`${appBaseUrl}${path}`, host);
      expect(response.status, `${host}${path}`).toBe(404);
      expect(response.body, `${host}${path}`).not.toContain('site-header__signin');
    }
  }
  // Medipago's copy, access pages opted in: `destinations.app` appears for the
  // first time and its copy has no `cta.signIn` either. Its 404 must stay a 404.
  for (const path of ['/no-existe-xyz/', '/pricing/']) {
    const response = await getWithHost(`${appBaseUrl}${path}`, ACCESS_HOST);
    expect(response.status, `${ACCESS_HOST}${path}`).toBe(404);
    expect(response.body, `${ACCESS_HOST}${path}`).not.toContain('site-header__signin');
  }
});

test('another tenant reuses the composition with its own brand, destination, font, accent and rate without cross-request leakage', async ({ landingPage: page }) => {
  for (const host of [HOST, ALTERNATE_HOST, HOST, ALTERNATE_HOST]) {
    await gotoLanding(page, host);
    const isAlternate = host === ALTERNATE_HOST;
    await expect(page.locator('.site-header .wordmark')).toHaveText(isAlternate ? ALTERNATE_NAME : 'Medipago');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://${host}/`);
    await expect(page.locator('[data-commission]')).toHaveText(isAlternate ? /^3\.5% \+ Q\s?1\.68$/ : '4.9%');
    await expect(page.locator('#calc-net')).toHaveText(isAlternate ? /Q\s?94\.82/ : /Q\s?95\.10/);
    expect(await page.locator('body').evaluate((body) => getComputedStyle(body).getPropertyValue('--accent').trim())).toBe(isAlternate ? '#233c8f' : fixture.tenant.theme.accent);
    const fontFamily = isAlternate ? 'Space Grotesk' : 'Manrope';
    expect(await page.locator('body').evaluate((body) => getComputedStyle(body).fontFamily)).toContain(fontFamily);
    expect(await page.evaluate((family) => [...document.fonts].some((face) => face.family.replaceAll('"', '').replaceAll("'", '') === family && face.status === 'loaded'), fontFamily)).toBe(true);
    const body = await page.locator('body').innerText();
    expect(body).not.toContain(isAlternate ? 'Medipago' : ALTERNATE_NAME);
    if (isAlternate) await expect(page.locator('[data-support-cta="header"]')).toHaveAttribute('href', alternate.tenant.destinations.support!);
  }
  // The browser recomputes with the same rule: percentage floored + fixed, capped at the amount.
  await gotoLanding(page, ALTERNATE_HOST);
  const amount = page.locator('#calc-amount');
  await expect(amount).toBeEnabled();
  await amount.fill('5');
  await page.locator('#price-calculator button[type="submit"]').click();
  await expect(page.locator('#calc-fee')).toHaveText(/Q\s?1\.85/);
  await expect(page.locator('#calc-net')).toHaveText(/Q\s?3\.15/);
  await amount.fill('1');
  await page.locator('#price-calculator button[type="submit"]').click();
  await expect(page.locator('#calc-fee')).toHaveText(/Q\s?1\.00/);
  await expect(page.locator('#calc-net')).toHaveText(/Q\s?0\.00/);
  const unknown = await getWithHost(`${appBaseUrl}/`, 'not-a-tenant.example');
  expect(unknown.status).toBe(404);
  expect(unknown.body).not.toContain('data-home-template="photographic-service"');
});

for (const [locale, path] of [['en', '/'], ['es', '/es/']] as const) {
  test(`1Platform ${locale} resolves infrastructure from API content with independent brand and destinations`, async ({ landingPage: page }) => {
    const response = await page.goto(`http://${PLATFORM_HOST}:${appPort}${path}`);
    expect(response?.status()).toBe(200);
    await expect(page.locator('[data-infrastructure-home]')).toBeVisible();
    await expect(page.locator('.photographic-service')).toHaveCount(0);
    expect(resolvedHosts.has(PLATFORM_HOST)).toBe(true);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://${PLATFORM_HOST}${path}`);
    await expect(page.locator('.brand-header .brand-lockup')).toContainText(platformTenant.brand_wordmark!);
    await expect(page.locator('link[hreflang="x-default"]')).toHaveAttribute('href', `https://${PLATFORM_HOST}/`);
    await expect(page.locator('meta[property="og:locale:alternate"]')).toHaveCount(1);
    await expect(page.locator('link[rel="sitemap"]')).toHaveAttribute('href', '/sitemap-index.xml');
    await expect(page.locator('link[type="application/rss+xml"]')).toHaveAttribute('href', locale === 'en' ? '/rss.xml' : '/es/rss.xml');
    await expect(page.locator('h1')).toHaveCSS('font-family', /Manrope/);
    await expect(page.locator('.pricing-card, #price-calculator, .panel-demo')).toHaveCount(0);
    const text = await page.locator('body').innerText();
    expect(text).not.toMatch(/Medipago|médicos?|consultorio|4\.9%|\bGTQ\b|\bUSD\b/i);
    const configured = platformContent.get(locale)!.data.messages;
    await expect(page.locator('.hero h1')).toHaveText(configured['infrastructure.hero.title'] + configured['infrastructure.hero.titleEmphasis']);
    await expect(page.locator('.brand-cta')).toHaveAttribute('href', platformTenant.destinations.support!);
    await expect(page.locator('.developers .button')).toHaveAttribute('href', new URL('/docs/saas/1platform-api/getting-started/', platformTenant.destinations.docs!).toString());
    await expect(page.locator('.brand-nav a')).toHaveText(Array.from({ length: 6 }, (_, index) => configured[`site.navigation.${index}.label`]));
    await expect(page.locator('[data-capability]')).toHaveCount(17);
    await expect(page.locator('.capability-grid a')).toHaveCount(0);
    await expect(page.locator('[data-capability][aria-pressed="true"]')).toHaveCount(3);
    await page.setViewportSize({ width: 390, height: 844 });
    await checkOverflow(page);
    await expect(page.locator('.brand-header')).toHaveCSS('position', 'fixed');
    const menu = page.locator('.brand-menu-toggle');
    await menu.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#brand-mobile-nav')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toBeFocused();
    await expect(page.locator('#brand-mobile-nav')).toBeHidden();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(results.violations).toEqual([]);
    // A subsequent host resolution in the same browser must restore Medipago's
    // own composition, commission and contact, without retaining brand tokens.
    await gotoLanding(page, HOST);
    await expect(page.locator('[data-infrastructure-home], .brand-header')).toHaveCount(0);
    await expect(page.locator('[data-commission]')).toHaveText('4.9%');
    await expect(page.locator('.site-header .wordmark')).toHaveText('Medipago');
    await expect(page.locator('[data-support-cta="header"]')).toHaveAttribute('href', /^https:\/\/wa\.me\/50244866448\?text=/);
  });

  for (const width of [1440, 390]) {
    test(`infrastructure autoplay is continuous, visibility-aware and reduced-motion safe: ${locale} ${width}px`, async ({ landingPage: page }) => {
      await page.setViewportSize({ width, height: width === 1440 ? 900 : 844 });
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto(`http://${PLATFORM_HOST}:${appPort}${path}`);
      const wire = page.locator('.hero-wire-travel').first();
      await expect(wire).toHaveCSS('animation-iteration-count', 'infinite');
      await expect(wire).toHaveCSS('animation-play-state', 'running');
      const first = await wire.evaluate((element) => getComputedStyle(element).strokeDashoffset);
      await expect.poll(() => wire.evaluate((element) => getComputedStyle(element).strokeDashoffset)).not.toBe(first);
      await page.locator('#arquitectura').scrollIntoViewIfNeeded();
      await expect(wire).toHaveCSS('animation-play-state', 'paused');
      await wire.evaluate(async (element) => { await Promise.all(element.getAnimations().map((animation) => animation.ready)); });
      const paused = await wire.evaluate((element) => getComputedStyle(element).strokeDashoffset);
      await page.waitForTimeout(200);
      expect(await wire.evaluate((element) => getComputedStyle(element).strokeDashoffset)).toBe(paused);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await expect(wire).toHaveCSS('animation-play-state', 'running');
      await expect.poll(() => wire.evaluate((element) => getComputedStyle(element).strokeDashoffset)).not.toBe(paused);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await expect(wire).toHaveCSS('animation-name', 'none');
      await expect(page.locator('[data-replay], .hero-motion')).toHaveCount(0);
    });
  }
}

for (const [locale, home, accessPath, requestPath, entry] of [
  ['es', '/es/', '/es/acceso/', '/es/solicitar-acceso/', 'Acceder'],
  ['en', '/', '/access/', '/request-access/', 'Access'],
] as const) {
  test(`infrastructure access ${locale} keeps header, footer and onboarding reachable`, async ({ landingPage: page }) => {
    for (const [width, height] of [[320, 740], [390, 844], [844, 390], [1291, 900], [1366, 900], [1440, 900]]) {
      await page.setViewportSize({ width, height });
      await page.goto(`http://${INFRA_ACCESS_HOST}:${appPort}${home}`);
      await expect(page.locator('.brand-access')).toHaveText(entry);
      await expect(page.locator('.brand-access')).toBeVisible();
      expect(await page.locator('.brand-header').evaluate(header => {
        const rects = [...header.querySelectorAll('a, button')].map(node => node.getBoundingClientRect()).filter(rect => rect.width > 0);
        return rects.every((a, index) => rects.slice(index + 1).every(b => Math.min(a.right, b.right) <= Math.max(a.left, b.left) || Math.min(a.bottom, b.bottom) <= Math.max(a.top, b.top)));
      }), `${width}px: header controls must not overlap`).toBe(true);
      await checkOverflow(page);
      await expect(page.locator('.brand-footer [data-access-entry]')).toHaveAttribute('href', accessPath);
      if (width < 1291) {
        await page.locator('.brand-menu-toggle').click();
        await expect(page.locator('.brand-mobile-nav [data-access-entry]')).toBeVisible();
        await expect(page.locator('.brand-mobile-nav [data-access-entry]')).toHaveAttribute('href', accessPath);
        await page.keyboard.press('Escape');
        await expect(page.locator('.brand-menu-toggle')).toBeFocused();
      }
      await page.locator('.brand-access').click();
      await expect(page).toHaveURL(new RegExp(`${accessPath}$`));
      await expect(page.locator('body')).toHaveAttribute('data-access-layout', 'infrastructure');
      await expect(page.locator('.access-background img')).toHaveCount(0);
      await expect(page.locator('[data-access-action="login"]')).toHaveAttribute('href', 'https://app.1platform.pro/app/auth/login');
      await expect(page.locator('.access-button')).toHaveCSS('color', 'rgb(255, 255, 255)');
      if (width === 390) expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      await checkOverflow(page);
      await page.locator(`.access-divider a[href="${requestPath}"]`).click();
      await expect(page).toHaveURL(new RegExp(`${requestPath}$`));
      await checkOverflow(page);
      const support = new URL((await page.locator('[data-access-action="support"]').getAttribute('href'))!);
      expect(support.origin + support.pathname).toBe(platformTenant.destinations.support);
      expect(support.searchParams.get('text')).toContain(platformTenant.brand_name);
      if (width === 390) expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    }
    await page.goto(`http://${INFRA_ACCESS_HOST}:${appPort}${home}blog/`);
    await expect(page.locator('.brand-access')).toHaveAttribute('href', accessPath);
    await page.goto(`http://${PLATFORM_HOST}:${appPort}${home}`);
    await expect(page.locator('[data-access-entry]')).toHaveCount(0);
    expect((await getWithHost(`${appBaseUrl}${accessPath}`, PLATFORM_HOST)).status).toBe(404);
  });
}

test('routes published before the access copy keep every infrastructure page up without the entry', async ({ landingPage: page }) => {
  // Manifest and copy are cached apart; a rollback measured on the bench left every
  // English page answering 503 while the manifest still listed the access routes.
  for (const path of ['/', '/es/', '/blog/', '/es/blog/']) {
    const response = await page.goto(`http://${INFRA_STALE_HOST}:${appPort}${path}`);
    expect(response?.status(), path).toBe(200);
    await expect(page.locator('.brand-header')).toBeVisible();
    await expect(page.locator('[data-access-entry]')).toHaveCount(0);
    await expect(page.locator('.brand-footer')).toBeVisible();
  }
});

test('photographic access cache transitions keep complete header and footer in both locales', async ({ landingPage: page }) => {
  for (const candidate of accessTransitions) {
    const { domain, slug, default_locale: locale } = candidate.tenant;
    const response = await page.goto(`http://${domain}:${appPort}/`);
    expect(response?.status(), slug).toBe(200);
    await expect(page.locator('.site-header')).toBeVisible();
    await expect(page.locator('.site-footer')).toBeVisible();
    await expect(page.locator('main h1')).not.toBeEmpty();
    if (slug.endsWith('-complete')) {
      await expect(page.locator('[data-access-entry]')).toHaveCount(2);
      await expect(page.locator('.header-access')).toHaveText(accessMessages[locale as 'es' | 'en']['access.entry']);
    } else {
      await expect(page.locator('[data-access-entry]')).toHaveCount(0);
    }
    // A stale host must not poison the healthy tenant's manifest/content cache.
    await gotoLanding(page, ACCESS_HOST);
    await expect(page.locator('[data-access-entry]')).toHaveCount(2);
  }
});

test('infrastructure access works without JavaScript', async () => {
  const context = await tenantBrowser!.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  try {
    const page = await context.newPage();
    await page.goto(`http://${INFRA_ACCESS_HOST}:${appPort}/es/`);
    await page.locator('.brand-access').click();
    await expect(page.locator('[data-access-action="login"]')).toHaveAttribute('href', 'https://app.1platform.pro/app/auth/login');
    await page.locator('.access-divider a').click();
    await expect(page).toHaveURL(/\/es\/solicitar-acceso\/$/);
    await expect(page.locator('[data-access-action="support"]')).toBeVisible();
  } finally { await context.close(); }
});

test('tenant access keeps login and WhatsApp onboarding reachable with tenant-owned destinations', async ({ landingPage: page }) => {
  await gotoLanding(page, ACCESS_HOST);
  await expect(page.locator('[data-access-entry]')).toHaveCount(2);
  await page.locator('.header-access').click();
  await expect(page).toHaveURL(new RegExp('/acceso/$'));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tu panel,a un paso');
  await expect(page.locator('[data-access-action="login"]')).toHaveAttribute('href', 'https://panel.commerce.example/auth/login');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://${ACCESS_HOST}/acceso/`);
  await page.getByRole('link', { name: 'Solicitar acceso', exact: true }).click();
  await expect(page).toHaveURL(new RegExp('/solicitar-acceso/$'));
  const contact = new URL((await page.locator('[data-access-action="support"]').getAttribute('href'))!);
  expect(contact.origin + contact.pathname).toBe('https://wa.me/15035550123');
  expect(contact.searchParams.get('text')).toContain('Comercio Aurora');
  await expect(page.locator('body')).not.toContainText('Medipago');
  await expect(page.getByRole('link', { name: 'Ya tengo usuario', exact: true })).toHaveAttribute('href', 'https://panel.commerce.example/auth/login');
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations).toEqual([]);
  await page.getByRole('link', { name: 'Volver al inicio', exact: true }).click();
  await expect(page).toHaveURL(`http://${ACCESS_HOST}:${appPort}/`);
  await gotoLanding(page);
  await expect(page.locator('[data-access-entry]')).toHaveCount(0);
  expect((await getWithHost(`${appBaseUrl}/acceso/`, HOST)).status).toBe(404);
});

test('tenant access remains readable and navigable on narrow and landscape screens', async ({ landingPage: page }) => {
  for (const [width, height] of [[320, 740], [390, 844], [844, 390], [1291, 900], [1366, 900], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await gotoLanding(page, ACCESS_HOST);
    await expect(page.locator('.header-access')).toBeVisible();
    await checkOverflow(page);
    await page.locator('.header-access').click();
    await expect(page.locator('[data-access-action="login"]')).toBeVisible();
    await checkOverflow(page);
    await page.getByRole('link', { name: 'Solicitar acceso', exact: true }).click();
    await expect(page.locator('[data-access-action="support"]')).toBeVisible();
    await checkOverflow(page);
  }
});

const commerceMessages = commerce.pagesResponse.data.messages;
const commerceSupport = commerce.tenant.destinations.support!;

test('a commerce tenant serves seven solutions, Delivery, the named ad channel and the sales route with its own WhatsApp messages', async ({ landingPage: page }) => {
  const raw = await getWithHost(`${appBaseUrl}/`, COMMERCE_HOST);
  expect(raw.status).toBe(200);
  expect(raw.body).not.toMatch(/contact-dialog|copy-message|PROTOTYPE|prototipo|\{ads(Name|Network)/);
  await gotoLanding(page, COMMERCE_HOST);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
  await expect(page.locator('body')).toHaveAttribute('data-type-scale', 'compact');
  await expect(page.locator('.solution-navigation a')).toHaveText(['Cobros presenciales', 'Enlaces de cobro', 'Facturación', 'Delivery', 'Tienda en línea', 'Correo profesional', 'Meta Ads']);
  await expect(page.locator('.service-card')).toHaveCount(3);
  await expect(page.locator('.business-card')).toHaveCount(4);
  await expect(page.locator('#delivery .delivery-milestone strong')).toHaveText(['Preparado', 'En camino', 'Entregado']);
  await expect(page.locator('#anuncios .campaign-channels')).toHaveText('Facebook · Instagram');
  await expect(page.locator('#anuncios .eyebrow')).toHaveText('Meta Ads');
  await expect(page.locator('.business-route strong')).toHaveText(['Meta Ads', 'Cobros', 'Facturación', 'Delivery']);
  expect(await page.locator('.hero-capabilities use').evaluateAll((uses) => uses.map((use) => use.getAttribute('href')))).toEqual(['#i-receipt', '#i-truck', '#i-megaphone']);
  for (const id of ['i-truck', 'i-megaphone']) await expect(page.locator(`symbol#${id}`)).toHaveCount(1);
  await expect(page.locator('.button-header')).toContainText('Quiero cobrar');
  await expect(page.locator('.site-footer .footer-contact')).toContainText('Quiero empezar');
  await expect(page.locator('.site-footer a[href="/solicitar-acceso/"]')).toHaveText('Solicitar acceso');
  // Every contact goes to the tenant's own WhatsApp with the message of its context.
  const destinations = await page.locator('[data-support-cta]').evaluateAll((links) => links.map((link) => ({
    placement: link.getAttribute('data-support-cta')!, href: link.getAttribute('href')!,
  })));
  expect(new Set(destinations.map((item) => item.placement))).toEqual(new Set(['header', 'hero', 'panel', 'onboarding', 'calculator', 'question', 'closing', 'footer', 'delivery', 'store', 'email', 'ads']));
  for (const { placement, href } of destinations) {
    const url = new URL(href);
    expect(`${url.origin}${url.pathname}`).toBe(commerceSupport);
    const expected = commerceMessages[`photographic.contact.messages.${placement}`]
      .replaceAll('{adsName}', 'Meta Ads').replaceAll('{adsNetwork1}', 'Facebook').replaceAll('{adsNetwork2}', 'Instagram');
    expect(url.searchParams.get('text'), placement).toBe(expected);
  }
  // Shortcuts and footer links land on blocks this page renders; Meta Ads is a tenant service, not a hidden provider.
  const anchors = await page.locator('a[href^="#"]').evaluateAll((links) => links.map((link) => link.getAttribute('href')!.slice(1)));
  for (const id of new Set(anchors)) await expect(page.locator(`[id="${id}"]`)).toHaveCount(1);
  await page.locator('.solution-navigation a[href="#anuncios"]').click();
  await expect(page).toHaveURL(/#anuncios$/);
  const text = await page.locator('body').innerText();
  expect(text).not.toMatch(/Medipago|médic|consultorio|4\.9|\{ads/i);
});

test('a browser without IntersectionObserver or MediaQueryList events keeps the menu and calculator', async ({ landingPage: page }) => {
  // Old WebViews: motion may stay static, but the throw used to abort the whole
  // enhancement, leaving the calculator disabled behind its "requires JS" text.
  await page.addInitScript(() => {
    delete (window as { IntersectionObserver?: unknown }).IntersectionObserver;
    // Inherited from EventTarget, so shadow it rather than delete it.
    Object.defineProperty(MediaQueryList.prototype, 'addEventListener', { value: undefined, configurable: true });
  });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await gotoLanding(page, COMMERCE_HOST);
  await expect(page.locator('#calc-amount')).toBeEnabled();
  await expect(page.locator('#calc-rate')).toBeEnabled();
  await expect(page.locator('#calc-status')).toHaveText(commerceMessages['photographic.calculator.empty']);
  expect(errors).toEqual([]);
});

test('editing the estimate announces the change once, not on every keystroke', async ({ landingPage: page }) => {
  await gotoLanding(page, COMMERCE_HOST);
  const status = page.locator('#calc-status');
  const writes = await page.evaluate(() => {
    const node = document.querySelector('#calc-status')!;
    (window as { __statusWrites?: number }).__statusWrites = 0;
    new MutationObserver(() => { (window as { __statusWrites?: number }).__statusWrites! += 1; })
      .observe(node, { childList: true, characterData: true, subtree: true });
    return 0;
  });
  expect(writes).toBe(0);
  await page.locator('#calc-amount').pressSequentially('12345');
  await expect(status).toHaveText(commerceMessages['photographic.calculator.changed']);
  expect(await page.evaluate(() => (window as { __statusWrites?: number }).__statusWrites)).toBe(1);
});

test('the visitor types the commission: empty at first, validated per field and never a tenant rate', async ({ landingPage: page }) => {
  await gotoLanding(page, COMMERCE_HOST);
  const amount = page.locator('#calc-amount');
  const rate = page.locator('#calc-rate');
  const submit = page.locator('#price-calculator button[type="submit"]');
  await expect(rate).toHaveValue('');
  await expect(rate).toHaveAttribute('placeholder', 'Ingrese un porcentaje');
  await expect(page.locator('[data-commission], .calc-pricing')).toHaveCount(0);
  await expect(page.locator('#calc-net')).toHaveText('—');
  await expect(page.locator('#calc-status')).toHaveText(commerceMessages['photographic.calculator.empty']);
  await submit.click();
  await expect(rate).toBeFocused();
  await expect(rate).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#calc-error')).toHaveText(commerceMessages['photographic.calculator.invalidRate']);
  await expect(page.locator('#calc-status')).toHaveText(commerceMessages['photographic.calculator.incomplete']);
  await amount.fill('250');
  await rate.fill('3,50');
  await expect(rate).not.toHaveAttribute('aria-invalid');
  await expect(page.locator('#calc-error')).toBeEmpty();
  await rate.press('Enter');
  await expect(page.locator('#calc-net')).toHaveText(/Q\s?241\.25/);
  await expect(page.locator('#calc-fee')).toHaveText(/Q\s?8\.75/);
  await expect(page.locator('#calc-status')).toHaveText(commerceMessages['photographic.calculator.done']);
  await amount.fill('0');
  await expect(page.locator('#calc-net')).toHaveText('—');
  await expect(page.locator('#calc-status')).toHaveText(commerceMessages['photographic.calculator.changed']);
  await submit.click();
  await expect(amount).toBeFocused();
  await expect(amount).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#calc-error')).toHaveText(commerceMessages['photographic.calculator.invalidAmount']);
  for (const invalid of ['100.01', '-1', '1e2', '3.333']) {
    await amount.fill('100');
    await rate.fill(invalid);
    await submit.click();
    await expect(rate, invalid).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#calc-fee')).toHaveText('—');
  }
  await rate.fill('100');
  await submit.click();
  await expect(page.locator('#calc-net')).toHaveText(/Q\s?0\.00/);
});

test('without JavaScript the commerce landing keeps every block and explains the disabled simulation', async () => {
  if (!tenantBrowser) throw new Error('Tenant browser is not running');
  const context = await tenantBrowser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  try {
    expect((await page.goto(`http://${COMMERCE_HOST}:${appPort}/`))?.status()).toBe(200);
    await expect(page.locator('#calc-amount')).toBeDisabled();
    await expect(page.locator('#calc-rate')).toBeDisabled();
    await expect(page.locator('#price-calculator button[type="submit"]')).toBeDisabled();
    await expect(page.locator('#calc-status')).toHaveText(commerceMessages['photographic.ui.calculator_nojs']);
    for (const name of ['summary', 'billing', 'withdrawals']) await expect(page.locator(`#panel-${name}`)).toBeVisible();
    await expect(page.locator('.business-card .vertical-panel')).toHaveCount(4);
    for (const panel of await page.locator('.business-card .vertical-panel').all()) await expect(panel).toBeVisible();
    await expect(page.locator('#faq-list > details')).toHaveCount(6);
    await checkOverflow(page);
  } finally { await context.close(); }
});

test('the verticals animate on entry and re-entry, pause with the tab hidden and stay still with reduced motion', async ({ landingPage: page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await gotoLanding(page, COMMERCE_HOST);
  await expect(page.locator('[data-replay], .hero-motion, [data-motion-toggle]')).toHaveCount(0);
  for (const card of await page.locator('.business-card').all()) {
    await card.locator('.service-stage').scrollIntoViewIfNeeded();
    await expect(card).toHaveAttribute('data-animated', '');
    await expect(card).toHaveAttribute('data-playing', 'true');
    await expect.poll(() => card.evaluate((element) => element.getAnimations({ subtree: true }).filter((animation) => animation.playState === 'running').length)).toBeGreaterThan(0);
    const firstStart = await card.evaluate((element) => element.getAnimations({ subtree: true })[0].startTime);
    // A hidden tab pauses the sequence where it is, without restarting it.
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(card).toHaveAttribute('data-playing', 'false');
    await expect(card).toHaveAttribute('data-animated', '');
    await expect.poll(() => card.evaluate((element) => element.getAnimations({ subtree: true }).every((animation) => animation.playState !== 'running'))).toBe(true);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(card).toHaveAttribute('data-playing', 'true');
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect(card).not.toHaveAttribute('data-animated');
    await card.locator('.service-stage').scrollIntoViewIfNeeded();
    await expect.poll(() => card.evaluate((element) => element.getAnimations({ subtree: true })[0]?.startTime)).toBeGreaterThan(Number(firstStart));
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const card of await page.locator('.business-card').all()) {
    await expect(card).not.toHaveAttribute('data-animated');
    expect(await card.evaluate((element) => element.getAnimations({ subtree: true }).length)).toBe(0);
  }
});

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
  test(`the commerce landing reflows, keeps its menu, panel and FAQ usable and passes Axe at ${viewport.width}×${viewport.height}`, async ({ landingPage: page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await gotoLanding(page, COMMERCE_HOST);
    await page.locator('.onboarding-photo').scrollIntoViewIfNeeded();
    await expect.poll(() => page.locator('img').evaluateAll((images) => images.every((image) => image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0))).toBe(true);
    await checkOverflow(page);
    if (viewport.width < 981) {
      const toggle = page.locator('.menu-toggle');
      await toggle.click();
      await expect(page.locator('#mobile-menu a')).toHaveText(['Soluciones', 'Cómo funciona', 'Su panel', 'Para quién', 'Calculadora', 'Preguntas']);
      // The last destination stays reachable even when the menu is taller than a landscape screen.
      const last = page.locator('#mobile-menu a').last();
      await last.focus();
      await expect(last).toBeInViewport({ ratio: 1 });
      await page.keyboard.press('Escape');
      await expect(toggle).toBeFocused();
    } else {
      await expect(page.locator('.desktop-nav a')).toHaveCount(6);
      await expect(page.locator('.header-access')).toBeVisible();
    }
    await page.locator('[data-panel-tab="billing"]').click();
    await expect(page.locator('#panel-billing [data-panel-money="collected"]')).toHaveText(/Q\s?480\.00/);
    await page.locator('[data-panel-filter="link"]').click();
    await expect(page.locator('#panel-transaction-rows tr:visible')).toHaveCount(1);
    await expect(page.locator('#panel-transaction-rows tr:visible')).toContainText(/Q\s?180\.00/);
    await page.locator('[data-panel-tab="withdrawals"]').click();
    await expect(page.locator('#panel-withdrawals [data-panel-money="withdraw"]')).toHaveText(/Q\s?0\.00/);
    await expect(page.locator('#panel-withdrawals .panel-disabled')).toBeDisabled();
    const faq = page.locator('#faq-list > details').last();
    await faq.locator('summary').click();
    await expect(faq).toHaveAttribute('open', '');
    await expect(faq.locator('p')).toContainText('Facebook e Instagram');
    await checkOverflow(page);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations, JSON.stringify(results.violations)).toEqual([]);
  });
}

test('commerce verticals never leak into the medical tenant, and the same tenant without them still serves', async ({ landingPage: page }) => {
  for (const host of [COMMERCE_HOST, HOST, PLAIN_COMMERCE_HOST, COMMERCE_HOST, HOST]) {
    await gotoLanding(page, host);
    const full = host === COMMERCE_HOST;
    await expect(page.locator('.business-card, .business-route, .solution-navigation')).toHaveCount(full ? 6 : 0);
    await expect(page.locator('symbol#i-truck, symbol#i-megaphone')).toHaveCount(full ? 2 : 0);
    await expect(page.locator('#calc-rate')).toHaveCount(full ? 1 : 0);
    await expect(page.locator('[data-commission]')).toHaveCount(host === HOST ? 1 : 0);
    await expect(page.locator('.pricing-card')).toHaveCount(host === PLAIN_COMMERCE_HOST ? 1 : 0);
    if (full) await expect(page.locator('body')).toHaveAttribute('data-type-scale', 'compact');
    else await expect(page.locator('body')).not.toHaveAttribute('data-type-scale');
    const body = await page.locator('body').innerText();
    if (host === HOST) {
      expect(body).not.toMatch(/Vende Fácil|Meta Ads|Facebook|Instagram|Delivery/);
      await expect(page.locator('[data-support-cta="header"]')).toHaveAttribute('href', /^https:\/\/wa\.me\/50244866448\?/);
      await expect(page.locator('.service-card[id]')).toHaveCount(0);
    } else {
      expect(body).not.toMatch(/Medipago|médic|consultorio/i);
      await expect(page.locator('[data-support-cta="header"]')).toHaveAttribute('href', /^https:\/\/wa\.me\/50236532841\?/);
    }
    if (host === PLAIN_COMMERCE_HOST) expect(body).not.toMatch(/Meta Ads|Facebook|Instagram/);
  }
});


test('the deployed commerce content retains its original presentation until the new capabilities are activated', async ({ landingPage: page }) => {
  await gotoLanding(page, BEFORE_SERVICES_HOST);
  await expect(page.locator('body')).not.toHaveAttribute('data-solutions-mode');
  await expect(page.locator('.solutions-grid > article')).toHaveCount(3);
  await expect(page.locator('.business-verticals > article')).toHaveCount(2);
  await expect(page.locator('#tienda-online, #correo-profesional')).toHaveCount(0);
  await expect(page.locator('#anuncios')).toHaveClass(/ads-card/);
  await expect(page.locator('.solution-navigation a')).toHaveCount(5);
  await expect(page.locator('#calc-rate')).toHaveValue('');
  await expect(page.locator('.header-access')).toHaveAttribute('href', '/acceso/');
  await checkOverflow(page);
});

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
  test(`six content-sized service cards, complete copy and keyboard contact at ${viewport.width}x${viewport.height}`, async ({ landingPage: page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await gotoLanding(page, COMMERCE_HOST);
    const cards = page.locator('.solutions-grid > article');
    await expect(cards).toHaveCount(6);
    const measure = () => cards.evaluateAll((elements) => elements.map((element) => {
      const box = element.getBoundingClientRect();
      return { wrapping: getComputedStyle(element.querySelector('.business-copy > p:last-child, .service-copy p')!).textWrap, id: element.id, width: box.width, height: box.height, x: box.x, y: box.y, clientHeight: element.clientHeight, scrollHeight: element.scrollHeight, text: (element as HTMLElement).innerText.replace(/\s+/g, ' ').trim() };
    }));
    const sizes = await measure();
    expect(sizes.map(({ id }) => id)).toEqual(['cobros-presenciales', 'enlaces-de-cobro', 'facturacion', 'delivery', 'tienda-online', 'correo-profesional']);
    for (const card of sizes) {
      expect(Math.abs(card.width - sizes[0].width)).toBeLessThan(0.05);
      expect(Math.abs(card.height - sizes[0].height)).toBeLessThan(0.05);
      expect(card.scrollHeight).toBe(card.clientHeight);
    }
    const stages = await cards.locator('.service-stage').evaluateAll((elements) => elements.map(element => {
      const stage = element.getBoundingClientRect();
      const copy = element.previousElementSibling!.getBoundingClientRect();
      return { stageX: stage.x, stageY: stage.y, copyRight: copy.right, copyBottom: copy.bottom };
    }));
    for (const stage of stages) {
      if (viewport.width > 560 && viewport.width <= 1100) expect(stage.stageX).toBeGreaterThan(stage.copyRight);
      else expect(stage.stageY).toBeGreaterThanOrEqual(stage.copyBottom - 1);
    }
    const campaign = await page.locator('#anuncios').boundingBox();
    expect(campaign!.width).toBeCloseTo((await page.locator('.solutions-grid').boundingBox())!.width, 1);
    expect(campaign!.y).toBeGreaterThan(sizes[5].y + sizes[5].height);
    await checkOverflow(page);
    for (const [id, context] of [['tienda-online', 'store'], ['correo-profesional', 'email']]) {
      const shortcut = page.locator(`.solution-navigation a[href="#${id}"]`);
      await shortcut.focus();
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(new RegExp(`#${id}$`));
      const cta = page.locator(`[data-support-cta="${context}"]`);
      await page.keyboard.press('Tab');
      await expect(cta).toBeFocused();
      expect(await cta.evaluate(el => getComputedStyle(el).outlineStyle)).not.toBe('none');
      const target = new URL((await cta.getAttribute('href'))!);
      expect(target.origin + target.pathname).toBe(commerceSupport);
      expect(target.searchParams.get('text')).toBe(commerceMessages[`photographic.contact.messages.${context}`]);
    }
    await expect(page.locator('#correo-profesional a[href^="mailto:"], #correo-profesional .__cf_email__')).toHaveCount(0);
    expect(await cards.evaluateAll(elements => elements.flatMap(el => el.getAnimations({ subtree: true })).length)).toBe(0);
    // Explicit local evidence capture; never a baseline rewrite or a CI dependency.
    if (process.env.VFS_EVIDENCE_DIR) {
      const folder = process.env.VFS_EVIDENCE_DIR;
      mkdirSync(folder, { recursive: true });
      const capture = async (target: Page, prefix: string) => {
        await target.evaluate(() => document.fonts.ready);
        await target.evaluate(() => (document.activeElement as HTMLElement)?.blur());
        for (const index of viewport.width > 1100 ? [0, 3] : [0, 1, 2, 3, 4, 5]) {
          const card = target.locator('.solutions-grid > article').nth(index);
          await card.evaluate(element => window.scrollTo({ top: element.getBoundingClientRect().top + window.scrollY - 105, behavior: 'instant' }));
          await target.screenshot({ path: join(folder, `${prefix}-${viewport.width}-${index}.png`) });
          if (viewport.height < 500) {
            await card.evaluate(element => window.scrollTo({ top: element.getBoundingClientRect().bottom + window.scrollY - window.innerHeight + 24, behavior: 'instant' }));
            await target.screenshot({ path: join(folder, `${prefix}-${viewport.width}-${index}-bottom.png`) });
          }
        }
        const campaign = target.locator(prefix === 'prototype' ? '#meta-ads' : '#anuncios');
        await campaign.evaluate(element => window.scrollTo({ top: element.getBoundingClientRect().top + window.scrollY - 105, behavior: 'instant' }));
        await target.screenshot({ path: join(folder, `${prefix}-${viewport.width}-campaign.png`) });
        await campaign.evaluate(element => window.scrollTo({ top: element.getBoundingClientRect().bottom + window.scrollY - window.innerHeight + 24, behavior: 'instant' }));
        await target.screenshot({ path: join(folder, `${prefix}-${viewport.width}-campaign-bottom.png`) });
        await target.screenshot({ path: join(folder, `${prefix}-${viewport.width}-full.png`), fullPage: true });
      };
      await capture(page, 'implementation');
      let reference;
      if (process.env.VFS_REFERENCE_URL) {
        const ref = await page.context().newPage();
        await ref.setViewportSize(viewport);
        await ref.emulateMedia({ reducedMotion: 'reduce' });
        await ref.goto(process.env.VFS_REFERENCE_URL);
        await expect(ref.locator('.solutions-grid > article')).toHaveCount(6);
        await capture(ref, 'prototype');
        reference = await ref.locator('.solutions-grid > article').evaluateAll(elements => elements.map(element => {
          const box = element.getBoundingClientRect();
          return { wrapping: getComputedStyle(element.querySelector('.business-copy > p:last-child, .service-copy p')!).textWrap, width: box.width, height: box.height, text: (element as HTMLElement).innerText.replace(/\s+/g, ' ').trim() };
        }));
        await ref.close();
      }
      writeFileSync(join(folder, `measurements-${viewport.width}.json`), JSON.stringify({ viewport, implementation: sizes, reference }, null, 2));
    }
  });
}

// The floating entry uses the existing sales conversation, never the access flow.
for (const host of [HOST, COMMERCE_HOST, PLATFORM_HOST]) {
  test(`floating WhatsApp keeps the tenant destination and sales message: ${host}`, async ({ landingPage: page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`http://${host}:${appPort}/`);
    const entry = page.locator('[data-whatsapp-contact]');
    await expect(entry).toBeVisible();
    await expect(entry.locator('.icon')).toHaveCSS('color', 'rgb(255, 255, 255)');
    const existing = host === PLATFORM_HOST ? page.locator('.contact .button') : page.locator('[data-support-cta="hero"]');
    await expect(entry).toHaveAttribute('href', (await existing.getAttribute('href'))!);
    await expect(entry).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(entry).toHaveAttribute('target', '_blank');
    await entry.focus();
    await expect(entry).toBeFocused();
    expect(await entry.evaluate(el => getComputedStyle(el).outlineStyle)).toBe('solid');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(entry).toHaveCSS('transition-duration', '0s');
    const menu = page.locator(host === PLATFORM_HOST ? '.brand-menu-toggle' : '.menu-toggle');
    await menu.click();
    await expect(entry).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(entry).toBeVisible();
    await expect(menu).toBeFocused();
    for (const size of [{width:1440,height:900},{width:390,height:844},{width:844,height:390}]) {
      await page.setViewportSize(size);
      const box = await entry.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBe(size.width > 600 && size.height > 500 ? 60 : 56);
      expect(box!.x + box!.width).toBeLessThan(size.width);
      expect(box!.y + box!.height).toBeLessThan(size.height);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  });
}
test('a non-WhatsApp support destination does not acquire a WhatsApp control', async ({ landingPage: page }) => {
  await page.goto(`http://${ALTERNATE_HOST}:${appPort}/`);
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('[data-whatsapp-contact]')).toHaveCount(0);
});

test('payment link page is reachable from the home and states the fee the site publishes', async ({ landingPage: page }) => {
  for (const [width, height] of [[320, 740], [390, 844], [844, 390], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await gotoLanding(page, PAYMENT_LINK_HOST);
    await page.locator('[data-payment-link-entry]').click();
    await expect(page).toHaveURL(/\/link-de-pago\/$/);
    await expect(page.locator('h1')).toHaveText(paymentLinkMessages.es['payment-link.heading']);
    await checkOverflow(page);
    if (width === 390 || width === 1440) expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  await expect(page.locator('#comision tbody tr')).toHaveText([
    /Q\s?100\.00\s*Q\s?8\.21\s*Q\s?91\.79/, /Q\s?250\.00\s*Q\s?18\.00\s*Q\s?232\.00/,
    /Q\s?500\.00\s*Q\s?34\.33\s*Q\s?465\.67/, /Q\s?1,000\.00\s*Q\s?66\.98\s*Q\s?933\.02/,
  ]);
  await expect(page.locator('#comision')).toContainText(/6\.53\s?% \+ Q\s?1\.68/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://${PAYMENT_LINK_HOST}/link-de-pago/`);
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  await expect(page).toHaveTitle('Link de pago en Guatemala: cobre con tarjeta | Comercio Aurora');
  for (const link of await page.locator('[data-support-cta="payment-link"]').all()) {
    const target = new URL((await link.getAttribute('href'))!);
    expect(target.origin + target.pathname).toBe(paymentLink.tenant.destinations.support);
    expect(target.searchParams.get('text')).toBe(paymentLinkMessages.es['payment-link.contactMessage']);
  }
  const sitemap = await getWithHost(`${appBaseUrl}/sitemap-0.xml`, PAYMENT_LINK_HOST);
  expect(sitemap.body).toContain(`https://${PAYMENT_LINK_HOST}/link-de-pago/`);
  await page.locator('.payment-link-home').click();
  await expect(page).toHaveURL(new RegExp(`${PAYMENT_LINK_HOST}:${appPort}/$`));
});

test('payment link page stays opt-in and its missing copy never takes the home down', async ({ landingPage: page }) => {
  expect((await getWithHost(`${appBaseUrl}/link-de-pago/`, ACCESS_HOST)).status).toBe(404);
  await gotoLanding(page, ACCESS_HOST);
  await expect(page.locator('[data-payment-link-entry]')).toHaveCount(0);
  await gotoLanding(page, PAYMENT_LINK_STALE_HOST);
  await expect(page.locator('[data-payment-link-entry]')).toHaveCount(0);
});

test('T-34 cash on delivery answers 404 on a site that does not list it', async () => {
  for (const host of [ACCESS_HOST, PAYMENT_LINK_HOST]) {
    expect((await getWithHost(`${appBaseUrl}/pago-contra-entrega/`, host)).status).toBe(404);
  }
  const sitemap = await getWithHost(`${appBaseUrl}/sitemap-0.xml`, PAYMENT_LINK_HOST);
  expect(sitemap.body).not.toContain('pago-contra-entrega');
});

test('T-35 cash on delivery answers 200 once published, with what the product does', async ({ landingPage: page }) => {
  for (const [width, height] of [[320, 740], [390, 844], [844, 390], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    const response = await page.goto(`http://${COD_HOST}:${appPort}/pago-contra-entrega/`);
    expect(response?.status()).toBe(200);
    await expect(page.locator('h1')).toHaveText(codMessages.es['cash-on-delivery.heading']);
    await checkOverflow(page);
    if (width === 390 || width === 1440) expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://${COD_HOST}/pago-contra-entrega/`);
  await expect(page).toHaveTitle('Pago contra entrega en Guatemala para su negocio | Comercio Aurora');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', codMessages.es['cash-on-delivery.description']);
  const jsonLd = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!) as { '@type': string }[];
  expect(jsonLd.map((item) => item['@type'])).toEqual(['Service', 'FAQPage']);
  await expect(page.locator('#comparacion tbody tr')).toHaveCount(4);
  const text = await page.locator('main').innerText();
  // It is not offered to online stores, and dispatching needs a balance.
  expect(text).not.toMatch(/(para|en) su tienda/i);
  await page.getByText(codMessages.es['cash-on-delivery.faq.5.question']).click();
  await expect(page.getByText(codMessages.es['cash-on-delivery.faq.5.answer'])).toBeVisible();
  await page.getByText(codMessages.es['cash-on-delivery.faq.3.question']).click();
  await expect(page.getByText(codMessages.es['cash-on-delivery.faq.3.answer'])).toBeVisible();
  for (const link of await page.locator('[data-support-cta="cash-on-delivery"]').all()) {
    const target = new URL((await link.getAttribute('href'))!);
    expect(target.origin + target.pathname).toBe(cod.tenant.destinations.support);
    expect(target.searchParams.get('text')).toBe(codMessages.es['cash-on-delivery.contactMessage']);
  }
  const sitemap = await getWithHost(`${appBaseUrl}/sitemap-0.xml`, COD_HOST);
  expect(sitemap.body).toContain(`https://${COD_HOST}/pago-contra-entrega/`);
});

test('T-36 the home links cash on delivery, and missing copy never takes it down', async ({ landingPage: page }) => {
  await gotoLanding(page, COD_HOST);
  await page.locator('[data-cash-on-delivery-entry]').click();
  await expect(page).toHaveURL(/\/pago-contra-entrega\/$/);
  await page.locator('.payment-link-home').click();
  await expect(page).toHaveURL(new RegExp(`${COD_HOST}:${appPort}/$`));
  for (const host of [ACCESS_HOST, COD_STALE_HOST]) {
    await gotoLanding(page, host);
    await expect(page.locator('[data-cash-on-delivery-entry]')).toHaveCount(0);
  }
});
