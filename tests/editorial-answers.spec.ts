/**
 * The `answers` structure of a content site: light, white and built for long searches.
 * Its two promises are pinned here on the BUILT server: what a page weighs (one document,
 * nothing else) and what a search engine gets (own title, own canonical, links that exist).
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { directory, completeListing } from './helpers/directory-fixture';
import { startFakeSiteStack, type FakeSiteStack } from './helpers/fake-site-api';
import { getWithHost } from './helpers/http-host';
import { moduleSite, standardPage } from './helpers/module-sites';
import { categoryHref, fittingTitle, guidesFor, moreInCategory, pageTitle, updatedLater } from '../src/lib/answers-seo';
import { readModules } from '../src/lib/site-modules';

const HOST = 'blanco.localhost';
const categories = ['guias', 'consejos', 'vacia'].map((id) => ({ id, labels: { es: { name: `Tema ${id}`, description: `Sobre ${id}.` } } }));
const post = (i: number, category: string, extra = {}) => ({
  locale: 'es', slug: `${category}-${i}`, translation_key: `${category}-${i}`, title: `Pregunta ${i} de ${category}`, description: `Respuesta corta ${i}.`,
  body: '## Primera parte\n\nTexto.\n\n## Segunda parte\n\nMás texto.\n', category, illustration: 'grid', reading_minutes: 3, status: 'published',
  published_at: new Date(Date.UTC(2026, 10, 28 - i)).toISOString(), updated_at: new Date(Date.UTC(2026, 10, 28 - i)).toISOString(), ...extra,
});
const posts = [
  post(0, 'guias', { updated_at: '2026-12-20T10:00:00.000Z', faq: [{ question: '¿Lleva <b>etiquetas</b>?', answer: 'No: </script> es texto.' }] }),
  ...Array.from({ length: 24 }, (_, i) => post(i + 1, 'guias')),
  post(0, 'consejos'),
];
const layout = (structure?: string) => ({ layout: { card_style: 'border', home_sections: ['hero', 'directory', 'recent'], structure } });
const common = { tenant: { indexable: true, region: 'MX' }, editorial: { categories, reading_paths: [], cta: null, home: { es: { kicker: null, title: 'Preguntas', intro: 'Respuestas claras.', featured_post: null } } }, posts };
const pages = [standardPage('es', 'about', 'Acerca de', 'Quiénes somos.')];
const listings = directory([
  completeListing('uno', 'Uno', { lat: 20.6767, lng: -103.3475, photo: { url: 'https://media.example/uno.webp', alt: 'La entrada' } }),
  completeListing('dos', 'Dos', { photo: { url: 'http://media.example/dos.webp', alt: null } }),
]);

let stack: FakeSiteStack;
test.beforeAll(async () => {
  stack = await startFakeSiteStack([
    moduleSite({ slug: 'blanco', ...common, modules: { blocks: () => layout('answers'), pages, directory: listings } }),
    moduleSite({ slug: 'revista', ...common, modules: { blocks: () => layout(), pages } }),
  ], { host: HOST, path: '/' });
});
test.afterAll(async () => stack?.stop());
const get = (path: string, host = HOST) => getWithHost(`${stack.baseUrl}${path}`, host);
const canonical = (html: string) => /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1].replace(/&(?:#38|amp);/g, '&');
const robots = (html: string) => /<meta name="robots" content="([^"]+)"/.exec(html)?.[1];

for (const path of ['/blog/', '/blog/?category=guias', '/blog/guias-0/']) {
  test(`${path}: one document, no script, no stylesheet, no image`, async () => {
    const r = await get(path);
    expect(r.status).toBe(200);
    expect(r.body).toContain('data-structure="answers"');
    expect(r.body).not.toMatch(/<link rel="stylesheet"|<img|@font-face|<script(?! type="application\/ld\+json")/);
    expect(Buffer.byteLength(r.body)).toBeLessThan(40_000);
    expect(r.body.match(/<h1/g)).toHaveLength(1);
  });
}

test('a category and its second page are pages of their own; a search is not', async () => {
  const [first, second, search, empty] = await Promise.all(['/blog/?category=guias', '/blog/?category=guias&page=2', '/blog/?q=pregunta', '/blog/?category=vacia'].map((p) => get(p)));
  expect(canonical(first.body)).toBe(`https://${HOST}/blog/?category=guias`);
  expect(canonical(second.body)).toBe(`https://${HOST}/blog/?category=guias&page=2`);
  expect(first.body).toContain('Tema guias');
  for (const page of [first, second]) expect(robots(page.body)).toMatch(/^index,follow/);
  for (const page of [search, empty]) expect(robots(page.body)).toBe('noindex,follow');
});

test('every article is linked from the pages of its category', async () => {
  const html = (await Promise.all(['/blog/?category=guias', '/blog/?category=guias&page=2'].map((p) => get(p)))).map((r) => r.body).join('');
  for (const p of posts.filter((x) => x.category === 'guias')) expect(html).toContain(`href="/blog/${p.slug}/"`);
});

test('an article shows its questions and describes itself without breaking out of the data', async () => {
  const { body } = await get('/blog/guias-0/');
  expect(body).toContain('¿Lleva &lt;b&gt;etiquetas&lt;/b&gt;?');
  expect(body).toContain('href="#preguntas"');
  const data = [...body.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1]));
  expect(data.map((d) => d['@type'])).toEqual(['Article', 'BreadcrumbList']);
  expect(data[0]).toMatchObject({ headline: 'Pregunta 0 de guias', dateModified: '2026-12-20T10:00:00.000Z', mainEntityOfPage: `https://${HOST}/blog/guias-0/` });
  expect(body).toContain('Actualizado');
});

test('the sitemap lists the categories that have articles, only for this structure', async () => {
  const mine = (await get('/sitemap-0.xml')).body;
  expect(mine).toContain('/blog/?category=guias<');
  expect(mine).not.toContain('category=vacia');
  expect((await get('/sitemap-0.xml', 'revista.localhost')).body).not.toContain('category=');
});

test('a slug that does not exist is this site\'s 404, never indexed', async () => {
  const r = await get('/blog/no-existe/');
  expect(r.status).toBe(404);
  expect(r.body).toContain('data-structure="answers"');
  expect(robots(r.body)).toBe('noindex,nofollow');
});

test('the render route is not an address of the site', async () => {
  expect((await get('/render/editorial-answers/')).status).toBe(404);
});

test('a site without the structure keeps the magazine', async () => {
  const { body } = await get('/', 'revista.localhost');
  expect(body).toContain('class="header"');
  expect(body).not.toContain('an-header');
});

test('the directory and the standard pages take the same header and footer', async () => {
  for (const path of ['/nosotros/', `/${listings.base}/`]) {
    const { status, body } = await get(path);
    expect(status, path).toBe(200);
    expect(body).toContain('an-header');
    expect(body).toContain('an-footer');
    expect(body).not.toContain('class="header"');
  }
});

for (const width of [390, 1280]) {
  test(`readable and inside the screen at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    for (const path of ['/', '/blog/?category=guias', '/blog/guias-0/']) {
      await page.goto(`${stack.baseUrl.replace(/\/\/[^:/]+/, `//${HOST}`)}${path}`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
    }
  });
}

test('the home shows the country, the listings and one photograph, still in one light document', async () => {
  const { body } = await get('/');
  expect(body).toContain('data-country-map');
  expect(body).toMatch(/<a href="\/clinicas\/jalisco\/" tabindex="-1">/);
  expect(body).toMatch(/<img src="\/editorial\/consulta-640\.webp"[^>]*fetchpriority="high"/);
  expect(body).toMatch(/data-listing="uno"[\s\S]*Lunes a viernes[\s\S]*href="tel:\+523312345678"/);
  expect(body).not.toMatch(/<iframe|<link rel="stylesheet"|<script(?! type="application\/ld\+json")/);
  expect(Buffer.byteLength(body)).toBeLessThan(60_000);
});

test('a listing: photo, hours and contact; its map is asked for only when opened', async ({ page }) => {
  const asked: string[] = [];
  await page.route(/google\.com|media\.example/, (route) => { asked.push(route.request().url()); return route.fulfill({ body: '', contentType: 'text/html' }); });
  await page.goto(`${stack.baseUrl.replace(/\/\/[^:/]+/, `//${HOST}`)}/clinicas/jalisco/guadalajara/uno/`);
  await expect(page.locator('[data-place-visual] img')).toHaveAttribute('alt', 'La entrada');
  expect(asked.filter((u) => u.includes('google'))).toEqual([]);
  await page.getByText('Ver el mapa').click();
  await expect.poll(() => asked.filter((u) => u.includes('q=20.6767%2C-103.3475')).length).toBe(1);
  const data = JSON.parse((await page.locator('script[type="application/ld+json"]').allTextContents()).find((t) => t.includes('MedicalClinic')) ?? '{}');
  expect(data).toMatchObject({ geo: { latitude: 20.6767, longitude: -103.3475 }, image: 'https://media.example/uno.webp' });
});

test('without a safe photograph a listing shows a drawing and says so', async () => {
  const { body } = await get('/clinicas/jalisco/guadalajara/dos/');
  expect(body).not.toContain('media.example/dos');
  expect(body).toContain('Esta ficha todavía no tiene foto');
});

const structured = (html: string) => [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1]));
const shared = (html: string) => /<meta property="og:image" content="([^"]+)"/.exec(html)?.[1];

test('an article leads to the directory and a listing leads to the articles', async () => {
  const article = (await get('/blog/guias-0/')).body;
  expect(article).toMatch(/data-related="an-cities"[\s\S]*href="\/clinicas\/jalisco\/guadalajara\/"/);
  expect((await get('/clinicas/jalisco/guadalajara/uno/')).body).toMatch(/data-related="l-guides"[\s\S]*href="\/blog\/guias-/);
});

test('a shared link has a picture that exists; a listing never borrows one', async () => {
  for (const path of ['/', '/blog/guias-0/', '/clinicas/', '/clinicas/jalisco/guadalajara/']) expect(shared((await get(path)).body), path).toBe(`https://${HOST}/editorial/consulta-social.jpg`);
  const picture = await getWithHost(`${stack.baseUrl}/editorial/consulta-social.jpg`, HOST);
  expect(picture.status).toBe(200);
  expect(shared((await get('/clinicas/jalisco/guadalajara/uno/')).body)).toBe('https://media.example/uno.webp');
  expect(shared((await get('/clinicas/jalisco/guadalajara/dos/')).body)).toBeUndefined();
  expect(shared((await get('/', 'revista.localhost')).body)).toBeUndefined();
});

test('the home names its publisher and a list names what it lists', async () => {
  expect(structured((await get('/')).body)[0]['@graph'].map((x: { '@type': string }) => x['@type'])).toEqual(['WebSite', 'Organization']);
  const list = structured((await get('/clinicas/jalisco/guadalajara/')).body).find((d) => d['@type'] === 'CollectionPage');
  expect(list.mainEntity.itemListElement.map((x: { url: string }) => x.url).sort()).toEqual(['dos', 'uno'].map((x) => `https://${HOST}/clinicas/jalisco/guadalajara/${x}/`));
});

test('an indexed directory page allows the large preview; the others stay out', async () => {
  expect(robots((await get('/clinicas/jalisco/guadalajara/uno/')).body)).toBe('index,follow,max-image-preview:large,max-snippet:-1');
  expect(robots((await get('/clinicas/?q=uno')).body)).toBe('noindex,follow');
});

test('the picture of a listing and of a topic opens what it shows', async ({ page }) => {
  const home = `${stack.baseUrl.replace(/\/\/[^:/]+/, `//${HOST}`)}/`;
  for (const [picture, address] of [['[data-listing="uno"] .an-card-picture', '/clinicas/jalisco/guadalajara/uno/'], ['.an-topic-picture', '/blog/?category=guias']]) {
    await page.goto(home);
    await page.locator(picture).first().click();
    await expect(page).toHaveURL(new RegExp(`${address.replace(/[?/]/g, '\\$&')}$`));
  }
});

test('without an uploaded logo the header draws a mark beside the name', async () => {
  const { body } = await get('/');
  expect(body).toMatch(/<a class="an-brand"[^>]*aria-label="[^"]+"[^>]*>\s*<svg class="an-mark"/);
  expect(body).toMatch(/<a class="an-name"[^>]*>\s*<svg class="an-mark"/);
});

test('the pure rules', () => {
  expect(fittingTitle(['x'.repeat(61), 'Corto', 'C'], 'Sitio')).toBe('Corto · Sitio');
  expect(fittingTitle(['x'.repeat(70), 'y'.repeat(65)], 'Sitio')).toBe('y'.repeat(65));
  const guide = (slug: string, title: string) => ({ slug, title, description: '' }) as never;
  expect(guidesFor('Clínicas dentales', [guide('a', 'Otra cosa'), guide('b', 'Qué preguntar en una clínica dental')]).map((p) => p.slug)).toEqual(['b', 'a']);
  expect(pageTitle('Corto', 'Sitio')).toBe('Corto · Sitio');
  expect(pageTitle('x'.repeat(58), 'Sitio')).toBe('x'.repeat(58));
  expect(categoryHref('/blog/', null)).toBe('/blog/');
  expect(categoryHref('/blog/', 'a', 3)).toBe('/blog/?category=a&page=3');
  expect(updatedLater({ published_at: '2026-01-01T01:00:00Z', updated_at: '2026-01-01T09:00:00Z' })).toBeNull();
  const card = (slug: string, category: string) => ({ slug, category }) as never;
  expect(moreInCategory({ slug: 'a', category: 'x', related: [card('z', 'y'), card('b', 'x')] }, [card('a', 'x'), card('b', 'x'), card('c', 'x')]).map((p) => p.slug)).toEqual(['b', 'c', 'z']);
  expect(readModules({ layout: { card_style: 'border', home_sections: ['hero', 'recent'], structure: 'otra' } }).layout.structure).toBe('magazine');
});
