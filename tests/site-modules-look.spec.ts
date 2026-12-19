/**
 * How the module pages look and behave in a real browser: axe, horizontal overflow at four
 * widths, 44 px targets and every starting theme. With `SCM_SHOTS=<dir>` it also writes the
 * screenshots a person reviews.
 */
import AxeBuilder from '@axe-core/playwright';
import { chromium, expect, test, type Browser } from '@playwright/test';
import { completeListing, directory, sampleListings } from './helpers/directory-fixture';
import { startFakeSiteStack, type FakeSite, type FakeSiteStack } from './helpers/fake-site-api';
import { ENTRIES, moduleSite, standardPage } from './helpers/module-sites';

const withLink = { ...ENTRIES.es.posts[0], slug: 'con-referido', translation_key: 'con-referido', body: '## Opciones\n\nMira [este plan](/ir/hosting/) antes de decidir.\n\n## Otra cosa\n\nY [otra lectura](/blog/numero-lote/).\n' };
const LONG = 'Centro de Especialidades Odontológicas y Otorrinolaringológicas Internacional del Occidente';
const blocks = {
  referrals: [{ name: 'hosting', url: 'https://destino.example/', label: 'Hosting' }],
  store: { products: [{ title: 'Kit básico de cuidado', url: 'https://tienda.example/p/kit' }, { title: 'Cepillo suave para viaje con estuche', url: 'https://tienda.example/p/cepillo' }, { title: 'Guía impresa', url: 'https://tienda.example/p/guia' }] },
};
const pages = [
  standardPage('es', 'privacy', 'Política de privacidad', 'Esta página explica qué datos se tratan. Mira [cómo desactivarla](https://ejemplo.example/).'),
  standardPage('es', 'about', 'Acerca de', 'Publicamos información.'), standardPage('es', 'contact', 'Contacto', 'Escríbenos.'),
];
const listings = [...sampleListings(), completeListing('nombre-largo', LONG, { address: 'Boulevard Adolfo López Mateos Norte 12345-B, Fraccionamiento Residencial Las Extraordinariamente Largas', description: null })];

/** The four starting themes of the API (`theme_presets.py`), as a site that applied them carries them. */
const THEMES = {
  papel: { accent: '#1f4d3a', font: 'system-serif', palette: { canvas: '#fafbf6', ink: '#1d2a24', highlight: '#705421' }, reading: 'system-serif', cards: 'border' },
  noche: { accent: '#232a63', font: 'space-grotesk', palette: { canvas: '#f4f5fb', ink: '#171a2e', highlight: '#8a2f6b' }, reading: 'system-sans', cards: 'soft' },
  clinica: { accent: '#0b5f73', font: 'manrope', palette: { canvas: '#f7fbfc', ink: '#12262c', highlight: '#8a4b12' }, reading: 'system-sans', cards: 'soft' },
  bosque: { accent: '#5a2f16', font: 'instrument-serif', palette: { canvas: '#fbf8f1', ink: '#2b2118', highlight: '#3f6212' }, reading: 'system-serif', cards: 'flat' },
  // Not a preset: the palest theme the API still accepts, every pair barely over 4.5:1.
  limite: { accent: '#767676', font: 'system-sans', palette: { canvas: '#ffffff', ink: '#414141', highlight: '#767676' }, reading: 'system-sans', cards: 'soft' },
} as const;
const themedSite = (slug: string, t: (typeof THEMES)[keyof typeof THEMES]): FakeSite =>
  moduleSite({
    slug,
    tenant: { brand_name: 'Guía de Salud', brand_wordmark: 'Guía de Salud', region: 'MX', theme: { accent: t.accent, accent_contrast: '#ffffff', display_font: t.font } },
    editorial: { palette: t.palette, reading_font: t.reading },
    posts: [...ENTRIES.es.posts, withLink],
    modules: {
      blocks: () => ({ ...blocks, layout: { card_style: t.cards, home_sections: ['hero', 'directory', 'recent', 'paths', 'store', 'cta', 'newsletter'] } }),
      pages, directory: directory(listings),
    },
  });

let stack: FakeSiteStack;
let browser: Browser;
test.beforeAll(async () => {
  stack = await startFakeSiteStack(Object.entries(THEMES).map(([slug, t]) => themedSite(slug, t)), { host: 'clinica.localhost', path: '/' });
  browser = await chromium.launch({ args: ['--host-resolver-rules=MAP *.localhost 127.0.0.1'] });
});
test.afterAll(async () => { await browser?.close(); await stack?.stop(); });

const ROUTES = {
  home: '/', directorio: '/clinicas/', ciudad: '/clinicas/jalisco/guadalajara/', estado: '/clinicas/jalisco/', ficha: '/clinicas/jalisco/guadalajara/sonrisa-norte/',
  'ficha-pobre': '/clinicas/jalisco/guadalajara/sin-datos/', 'ficha-larga': '/clinicas/jalisco/guadalajara/nombre-largo/',
  busqueda: '/clinicas/?q=dental', 'sin-resultados': '/clinicas/?q=zzzz', privacidad: '/privacidad/', articulo: '/blog/con-referido/',
};

async function open(site: string, path: string, width: number) {
  const context = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 900 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(`http://${site}.localhost:${stack.port}${path}`, { waitUntil: 'load' });
  return { page, close: () => context.close() };
}

for (const [name, path] of Object.entries(ROUTES)) {
  test(`${name}: accessible, and nothing overflows at 320, 390, 768 or 1280`, async () => {
    test.setTimeout(60_000);
    for (const width of [320, 390, 768, 1280]) {
      const { page, close } = await open('clinica', path, width);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${name} at ${width}`).toBeLessThanOrEqual(0);
      if (width === 390 || width === 1280) {
        const { violations } = await new AxeBuilder({ page }).analyze();
        // Not of this epic: the preset names its header menu and the filters of the recent
        // readings the same. Renaming one would change the document of every blog (T-5).
        const known = (v: (typeof violations)[number]) => v.id === 'landmark-unique' && name === 'home' && v.nodes.every((n) => String(n.target) === '#editorial-nav');
        expect(violations.filter((v) => !known(v)).map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target} ${n.failureSummary}`).join(' | ')}`), `${name} at ${width}`).toEqual([]);
        if (process.env.SCM_SHOTS) await page.screenshot({ path: `${process.env.SCM_SHOTS}/${name}-${width}.png`, fullPage: true });
      }
      await close();
    }
  });
}

test('every starting theme, and the palest one allowed, is legible on every kind of page', async () => {
  test.setTimeout(120_000);
  for (const site of Object.keys(THEMES)) {
    for (const name of ['home', 'directorio', 'ciudad', 'ficha', 'articulo', 'privacidad', 'busqueda'] as const) {
      const { page, close } = await open(site, ROUTES[name], 390);
      const { violations } = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
      expect(violations.flatMap((v) => v.nodes.map((n) => `${n.target} ${n.failureSummary}`)), `${site}/${name}`).toEqual([]);
      if (process.env.SCM_SHOTS && (name === 'home' || name === 'ficha')) await page.screenshot({ path: `${process.env.SCM_SHOTS}/tema-${site}-${name}-390.png`, fullPage: true });
      await close();
    }
  }
});

test('a theme gets the display font it chose, not a fallback', async () => {
  for (const [site, family] of [['bosque', 'Instrument Serif'], ['noche', 'Space Grotesk'], ['clinica', 'Manrope']]) {
    const { page, close } = await open(site, ROUTES.ficha, 390);
    expect(await page.evaluate(async (name) => { await document.fonts.ready; return [...document.fonts].some((f) => f.family.replace(/"/g, '') === name && f.status === 'loaded'); }, family), site).toBe(true);
    await close();
  }
});

test('44 px: whatever a thumb has to hit in the pages of the modules', async () => {
  for (const name of ['ficha', 'ciudad', 'directorio', 'privacidad', 'home'] as const) {
    const { page, close } = await open('clinica', ROUTES[name], 390);
    const small = await page
      .locator('.listing-actions a, .facts a, .listing-kinds a, .listing-card a, .chip-links a, .place-grid a, .sources a, .report button, .report input, .report textarea, .report .choice, .directory-search button, .directory-search input, .pagination a, .footer-pages a, .store-products li a, .home-directory .filters a')
      .evaluateAll((nodes) => nodes.map((n) => ({ what: n.textContent?.trim().slice(0, 40) || n.tagName, h: Math.round(n.getBoundingClientRect().height), choice: n.closest('.choice') !== null && n.tagName === 'INPUT' })).filter((n) => n.h < 44 && !n.choice));
    expect(small, name).toEqual([]);
    await close();
  }
});

test('the actions come before everything else on a phone, with room for a thumb', async () => {
  const { page, close } = await open('clinica', ROUTES.ficha, 390);
  const call = await page.locator('[data-action="call"]').boundingBox();
  expect(call!.y + call!.height).toBeLessThan(844);
  for (const action of ['call', 'whatsapp', 'directions', 'website']) await expect(page.locator(`[data-action="${action}"]`)).toBeVisible();
  await close();
});
