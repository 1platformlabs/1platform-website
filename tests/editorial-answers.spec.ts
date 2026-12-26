/**
 * The `answers` structure of a content site: light, white and built for long searches.
 * Its two promises are pinned here on the BUILT server: what a page weighs (one document,
 * nothing else) and what a search engine gets (own title, own canonical, links that exist).
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { directory, completeListing } from './helpers/directory-fixture';
import { startFakeSiteStack, type FakeSiteStack } from './helpers/fake-site-api';
import { getWithHost } from './helpers/http-host';
import { moduleSite, standardPage } from './helpers/module-sites';
import { categoryHref, fittingTitle, guidesFor, moreInCategory, pageTitle, updatedLater } from '../src/lib/answers-seo';
import { readQuestions } from '../src/lib/faq-page';
import { authorsOf } from '../src/lib/site-authors';
import { readModules } from '../src/lib/site-modules';
import { answersTokens } from '../src/lib/answers-theme';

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
  post(0, 'consejos', { author: 'Ana Núñez', body: '## Datos\n\n| A | B |\n|---|---|\n| 1 | 2 |\n' }),
];
const layout = (structure?: string) => ({ layout: { card_style: 'border', home_sections: ['hero', 'directory', 'recent'], structure } });
const authors = [{ name: 'Ana Núñez', role: 'Editora', bio: 'Escribe sobre <salud>.', links: [{ name: 'Perfil', url: 'https://ana.example/' }, { name: 'Malo', url: 'javascript:alert(1)' }] }, { name: 'Sin Textos', bio: 'Todavía no firma.' }];
const common = { tenant: { indexable: true, region: 'MX' }, editorial: { categories, reading_paths: [], cta: null, home: { es: { kicker: null, title: 'Preguntas', intro: 'Respuestas claras.', featured_post: null } } }, posts };
const questions = 'Lo que más nos preguntan.\n\n## Citas\n\n### ¿Cómo pido una cita?\n\nPor **teléfono**.\n\n### ¿Qué llevo?\n\nTu identificación.\n\n## Datos\n\n### ¿De dónde salen?\n\nDe fuentes públicas.\n';
const pages = [standardPage('es', 'about', 'Acerca de', 'Quiénes somos.'), { ...standardPage('es', 'faq', 'Preguntas frecuentes', ''), body: questions }];
const listings = directory([
  completeListing('uno', 'Uno', { lat: 20.6767, lng: -103.3475, photo: { url: 'https://media.example/uno.webp', alt: 'La entrada' } }),
  completeListing('dos', 'Dos', { photo: { url: 'http://media.example/dos.webp', alt: null } }),
]);

let stack: FakeSiteStack;
test.beforeAll(async () => {
  stack = await startFakeSiteStack([
    moduleSite({ slug: 'inicio', ...common, posts: [], modules: {
      blocks: () => layout('answers'), directory: directory([], { schema_type: 'LocalBusiness', categories: [] }),
    } }),
    moduleSite({ slug: 'locales', ...common, posts: [], modules: {
      blocks: () => layout('answers'), directory: directory([], { schema_type: 'LocalBusiness', base: 'tiendas', singular: 'tienda', plural: 'tiendas', categories: [] }),
    } }),
    moduleSite({ slug: 'blanco', ...common, modules: { blocks: () => ({ ...layout('answers'), authors }), pages, directory: listings } }),
    moduleSite({ slug: 'varias', ...common, modules: {
      blocks: () => layout('answers'),
      directory: directory([
        completeListing('vista', 'Vista', { categories: ['ojos', 'dentales'] }),
      ], { categories: [{ id: 'ojos', name: 'Oftalmología' }, { id: 'dentales', name: 'Clínicas dentales' }] }),
    } }),
    moduleSite({
      slug: 'lectura', ...common,
      editorial: { ...common.editorial, reading_paths: [{ id: 'inicio', labels: { es: { title: 'Por dónde empezar', description: 'Primera guía', post: 'guias-0' } } }] },
      modules: { blocks: () => ({ layout: { ...layout('answers').layout, home_sections: ['hero', 'recent', 'paths'] } }) },
    }),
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

function consultationUrl(width: 640 | 1120) {
  const path = `/editorial/consulta-${width}.webp`;
  const version = createHash('sha256').update(readFileSync(`public${path}`)).digest('hex').slice(0, 12);
  return `${path}?v=${version}`;
}

test('the home shows the country, the listings and one photograph, still in one light document', async () => {
  const { body } = await get('/');
  expect(body).toContain('data-country-map');
  expect(body).toMatch(/<a href="\/clinicas\/jalisco\/" tabindex="-1">/);
  expect(body).toMatch(/<img src="\/editorial\/consulta-640\.webp\?v=[0-9a-f]{12}"[^>]*fetchpriority="high"/);
  expect(body).toMatch(/data-listing="uno"[\s\S]*Lunes a viernes[\s\S]*href="tel:\+523312345678"/);
  expect(body).not.toMatch(/<iframe|<link rel="stylesheet"|<script(?! type="application\/ld\+json")/);
  expect(Buffer.byteLength(body)).toBeLessThan(60_000);
});

for (const [density, width] of [[1, 640], [3, 1120]] as const) {
  test.describe(`mobile home photo at ${density}x`, () => {
    test.use({ viewport: { width: 375, height: 812 }, deviceScaleFactor: density });

    test('the browser loads the candidate versioned by its own content', async ({ page }) => {
      const home = `http://inicio.localhost:${stack.port}/`;
      await page.goto(home);
      const picture = page.locator('.an-hero-home img');
      const selected = await picture.evaluate(async (image: HTMLImageElement) => {
        await image.decode();
        return image.currentSrc;
      });
      expect(selected).toBe(new URL(consultationUrl(width), home).href);
    });
  });
}

test('an empty clinic directory invites the first listing, keeping the photo and mark without changing its schema', async ({ page }) => {
  const port = new URL(stack.baseUrl).port;
  await page.goto('http://inicio.localhost:' + port + '/');
  const hero = page.locator('.an-hero-home');
  await expect(hero.locator('img')).toHaveAttribute('srcset', `${consultationUrl(640)} 640w, ${consultationUrl(1120)} 1120w`);
  await expect(hero.locator('img')).toHaveAttribute('src', consultationUrl(640));
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /\/editorial\/consulta-social\.jpg$/);
  await expect(page.locator('svg.an-mark')).toHaveCount(2);
  await expect(page.locator('main .an-directory, main .an-state, main [type=search]')).toHaveCount(0);
  const add = hero.getByRole('link', { name: 'Agrega tu clínica' });
  await expect(add).toHaveAttribute('href', '/clinicas/agregar/');
  for (const width of [320, 375, 768, 1360]) {
    await page.setViewportSize({ width, height: 740 });
    await expect(add).toBeInViewport();
    expect((await add.boundingBox())!.height).toBeGreaterThanOrEqual(48);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await add.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Agrega tu clínica');
  await page.goto('http://locales.localhost:' + port + '/');
  await expect(page.locator('.an-hero-home img, svg.an-mark, meta[property="og:image"]')).toHaveCount(0);
  await expect(hero.getByRole('link', { name: 'Agrega tu tienda' })).toHaveAttribute('href', '/tiendas/agregar/');
});

test('directory home links to populated cities and shows counts for its own categories', async ({ page }) => {
  await page.route('https://media.example/**', route => route.abort());
  const port = new URL(stack.baseUrl).port;
  await page.goto(`http://${HOST}:${port}/`);
  const hero = page.locator('.an-hero-home');
  await expect(hero.getByRole('link', { name: 'Guadalajara' })).toHaveAttribute('href', '/clinicas/jalisco/guadalajara/');
  const dental = page.locator('.an-tiles a[href="/clinicas/categoria/dentales/"]');
  await expect(dental).toHaveAccessibleName('Clínicas dentales 2 clínicas');
  await expect(page.locator('.an-tiles a')).toHaveCount(1);
  await hero.getByRole('link', { name: 'Guadalajara' }).click();
  await expect(page.locator('h1')).toContainText('Guadalajara');
  await page.goto(`http://lectura.localhost:${port}/`);
  await expect(page.locator('.an-hero-home a, .an-hero-home img, .an-tiles')).toHaveCount(0);
  await expect(page.getByRole('searchbox')).toHaveAccessibleName('Buscar en la biblioteca');
});

test('directory home keeps search in one row and categories compact even with just one tile', async ({ page }) => {
  await page.route('https://media.example/**', route => route.abort());
  await page.goto(`http://${HOST}:${new URL(stack.baseUrl).port}/`);
  const form = page.getByRole('search');
  const input = form.getByRole('searchbox', { name: 'Buscar clínicas' });
  const submit = form.getByRole('button', { name: 'Buscar' });
  for (const width of [320, 375, 768, 1360]) {
    await page.setViewportSize({ width, height: 812 });
    await expect(submit).toBeVisible();
    const button = await submit.boundingBox();
    const field = await input.boundingBox();
    const tile = await page.locator('.an-tiles a').first().boundingBox();
    const heading = await page.locator('.an-directory .section-heading').boundingBox();
    expect(heading!.height, String(width)).toBeLessThanOrEqual(50);
    const space = await input.evaluate((el: HTMLInputElement) => {
      const css = getComputedStyle(el);
      const context = document.createElement('canvas').getContext('2d')!;
      context.font = css.font;
      return el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight)
        - context.measureText(el.placeholder).width;
    });
    expect(space, String(width)).toBeGreaterThanOrEqual(0);
    expect(button!.height).toBeGreaterThanOrEqual(48);
    expect(Math.abs(button!.y - field!.y), String(width)).toBeLessThan(4);
    expect(tile!.height).toBeLessThan(150);
    expect(tile!.width).toBeLessThanOrEqual(400);
    expect(tile!.y + tile!.height, String(width)).toBeLessThanOrEqual(812);
  }
  await page.setViewportSize({ width: 375, height: 812 });
  await input.fill('Guadalajara');
  await submit.click();
  await expect(page).toHaveURL(/\/clinicas\/\?q=Guadalajara$/);
});

test('a mobile category name fits without stranding the last letter on a line', async ({ page }) => {
  await page.goto(`http://varias.localhost:${new URL(stack.baseUrl).port}/`);
  const categories = page.locator('.an-tiles a');
  await expect(categories).toHaveCount(2);
  const label = categories.filter({ hasText: 'Oftalmología' }).locator('span');
  for (const width of [360, 375, 390]) {
    await page.setViewportSize({ width, height: 812 });
    await expect(label).toBeVisible();
    const lines = await label.evaluate(element => {
      const text = document.createRange();
      text.selectNodeContents(element.firstChild!);
      return text.getClientRects().length;
    });
    expect(lines, String(width)).toBe(1);
  }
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
    await expect(page).toHaveURL(new URL(address, home).href);
  }
});

test('without an uploaded logo the header draws a mark beside the name', async () => {
  const { body } = await get('/');
  expect(body).toMatch(/<a class="an-brand"[^>]*aria-label="[^"]+"[^>]*>\s*<svg class="an-mark"/);
  expect(body).toMatch(/<a class="an-name"[^>]*>\s*<svg class="an-mark"/);
});

test('the frequent questions are a page by topic, with a search that needs no script', async () => {
  const path = '/preguntas-frecuentes/';
  const [all, search, none, magazine, sitemap] = await Promise.all([get(path), get(`${path}?q=TELEFONO`), get(`${path}?q=zzz`), get(path, 'revista.localhost'), get('/sitemap-0.xml')]);
  expect(all.status).toBe(200);
  expect(all.body.match(/<details/g)).toHaveLength(3);
  expect(all.body).toContain('Por <strong>teléfono</strong>.');
  expect(all.body).toContain('<meta name="description" content="Lo que más nos preguntan."');
  expect(canonical(all.body)).toBe(`https://${HOST}${path}`);
  expect(robots(all.body)).toMatch(/^index,follow/);
  expect(all.body).not.toMatch(/<script(?! type="application\/ld\+json")/);
  expect(search.body.match(/<details[^>]* open/g)).toHaveLength(1);
  expect(search.body).toContain('1 pregunta para «TELEFONO»');
  expect(none.body).not.toContain('<details');
  for (const r of [search, none]) expect(robots(r.body)).toBe('noindex,follow');
  expect(magazine.status).toBe(200);
  expect(magazine.body).toContain('¿Cómo pido una cita?');
  expect(sitemap.body).toContain(`${path}<`);
});

test('an author with a profile has a page and signs; one without articles does not exist', async () => {
  const [article, page, idle, invented, sitemap] = await Promise.all(['/blog/consejos-0/', '/blog/?author=ana-nunez', '/blog/?author=sin-textos', '/blog/?author=nadie', '/sitemap-0.xml'].map((p) => get(p)));
  expect(article.body).toMatch(/<a href="\/blog\/\?author=ana-nunez" data-byline/);
  expect(article.body).toContain('class="an-scroll" role="region"');
  const data = (html: string) => [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1]));
  expect(data(article.body)[0].author).toMatchObject({ '@type': 'Person', name: 'Ana Núñez', jobTitle: 'Editora', sameAs: ['https://ana.example/'] });
  expect(data(page.body)[0]).toMatchObject({ '@type': 'ProfilePage', mainEntity: { name: 'Ana Núñez', url: `https://${HOST}/blog/?author=ana-nunez` } });
  expect(page.body).toContain('Escribe sobre &lt;salud&gt;.');
  expect(page.body).not.toContain('javascript:');
  expect(page.body.match(/data-post=/g)).toHaveLength(1);
  expect(canonical(page.body)).toBe(`https://${HOST}/blog/?author=ana-nunez`);
  for (const r of [idle, invented]) {
    expect(canonical(r.body)).toBe(`https://${HOST}/blog/`);
    expect(r.body).not.toContain('ProfilePage');
  }
  expect(sitemap.body).toContain('author=ana-nunez<');
  expect(sitemap.body).not.toContain('author=sin-textos');
});

test('on a phone the sections open under a button, and nothing is too small to touch', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const base = `http://${HOST}:${new URL(stack.baseUrl).port}`;
  await page.goto(`${base}/`);
  const nav = page.locator('.an-navigation');
  await expect(nav).toBeHidden();
  expect(await page.locator('.an-header').evaluate((e) => e.getBoundingClientRect().height)).toBeLessThan(80);
  await page.getByRole('button', { name: 'Menú' }).tap();
  await expect(nav.getByRole('link', { name: 'Preguntas' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(nav).toBeHidden();
  for (const path of ['/', '/blog/', '/blog/consejos-0/', '/preguntas-frecuentes/', '/blog/?author=ana-nunez']) {
    await page.goto(`${base}${path}`);
    const small = await page.evaluate(() => [...document.querySelectorAll('a,button,summary')].filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 1 && r.left > -900 && !e.closest('[aria-hidden=true],p,svg') && r.height < 43.5;
    }).map((e) => `${e.textContent?.trim()} ${Math.round(e.getBoundingClientRect().height)}`));
    expect(small, path).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
  await context.close();
});

test('reading path descriptions are part of the link and listing reports have a single named region', async ({ page }) => {
  await page.route('https://media.example/**', route => route.abort());
  await page.setViewportSize({ width: 375, height: 812 });
  const port = new URL(stack.baseUrl).port;
  await page.goto(`http://lectura.localhost:${port}/`);
  const path = page.getByRole('link', { name: /Por dónde empezar/ });
  await expect(path).toHaveAttribute('href', '/blog/guias-0/');
  await expect(path.locator('span')).toHaveText('Primera guía');
  await page.goto(`http://${HOST}:${port}/clinicas/jalisco/guadalajara/dos/`);
  await expect(page.locator('.listing-aside').getByRole('region')).toHaveAccessibleName(/.+/);
  expect((await new AxeBuilder({ page }).analyze()).violations.map(v => v.id)).toEqual([]);
});

test('mobile menu stays in a short viewport and returns keyboard focus, desktop has one navigation', async ({ page }) => {
  await page.route('https://media.example/**', route => route.abort());
  await page.setViewportSize({ width: 640, height: 320 });
  await page.goto(`http://${HOST}:${new URL(stack.baseUrl).port}/`);
  const button = page.locator('.an-menu');
  const nav = page.locator('.an-navigation');
  expect(await button.evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(48);
  await button.press('Enter');
  await expect(nav).toBeVisible();
  await nav.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
  expect(await nav.evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(320);
  const links = nav.getByRole('link');
  for (const link of await links.all()) {
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
    await expect(link).toBeInViewport();
  }
  await page.keyboard.press('Escape');
  await expect(nav).toBeHidden();
  await expect(button).toBeFocused();
  await page.setViewportSize({ width: 1360, height: 900 });
  await expect(button).toBeHidden();
  await expect(nav).toBeVisible();
});

test('motion uses CSS only, leaves the text visible and respects reduced motion', async ({ page }) => {
  await page.route('https://media.example/**', route => route.abort());
  const base = `http://${HOST}:${new URL(stack.baseUrl).port}`;
  await page.setViewportSize({ width: 375, height: 812 });
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    await page.emulateMedia({ reducedMotion });
    const reduced = reducedMotion === 'reduce';
    await page.goto(base + '/');
    await expect(page.locator('.an-hero-home img')).toHaveCSS('animation-name', reduced ? 'none' : 'an-arrive');
    await expect(page.locator('.an-hero-home h1')).toHaveCSS('opacity', '1');
    await expect(page.locator('.an-tiles a').first()).toHaveCSS('transition-duration', reduced ? '0s' : '0.18s, 0.18s');
    await expect(page.locator('.an-menu')).toHaveCSS('transition-duration', reduced ? '0s' : '0.14s');
    await page.locator('.an-menu').press('Enter');
    await expect(page.locator('.an-navigation')).toHaveCSS('animation-name', reduced ? 'none' : 'an-unfold');
    await page.keyboard.press('Escape');
    await page.goto(base + '/preguntas-frecuentes/');
    const question = page.locator('.an-questions details').first();
    await question.locator('summary').press('Enter');
    const answer = question.locator('.an-prose');
    await expect(answer).toBeVisible();
    await expect(answer).toHaveCSS('animation-name', reduced ? 'none' : 'an-unfold');
    await page.goto(base + '/clinicas/jalisco/guadalajara/dos/');
    await expect(page.locator('.an-visual figure')).toHaveCSS('animation-name', reduced ? 'none' : 'an-arrive');
  }
});

test('compact screens keep search, cards, category labels and request fields within reach', async ({ page }) => {
  const base = `http://${HOST}:${new URL(stack.baseUrl).port}`;
  await page.route('https://media.example/**', route => route.abort());
  for (const path of ['/', '/blog/', '/clinicas/', '/clinicas/agregar/', '/blog/guias-0/']) {
    await page.goto(base + path);
    await expect(page.locator('h1')).toBeVisible();
    for (const width of [320, 375, 759, 760]) {
      await page.setViewportSize({ width, height: 780 });
      const issues = await page.evaluate(() => {
        const problems: string[] = [];
        if (document.documentElement.scrollWidth > innerWidth) problems.push('page width');
        for (const el of document.querySelectorAll('.an-tiles span, .an-menu, .an-columns li a, .an-card h3 a, .place-grid a, .an-contents a, .an-chips a, .an-pagination a, .report input:not([type=radio]), .report button, .report select')) {
          const box = el.getBoundingClientRect();
          if (!box.width) continue;
          if (el.scrollWidth > el.clientWidth + 1 || box.right > innerWidth) problems.push(el.outerHTML.slice(0, 80));
          if (!el.matches('span') && innerWidth < 760 && box.height < 48) problems.push(el.className + ' ' + box.height);
        }
        return problems;
      });
      expect(issues, path + ' ' + width).toEqual([]);
    }
  }
});

test('only validated tenant colours override the answers stylesheet', () => {
  const theme = { accent: 'bad;display:none', display_font: 'system-sans' };
  expect(answersTokens({ theme }, null)).not.toMatch(/--(?:accent|fg|bg|on):|display:none/);
  expect(answersTokens({ theme: { ...theme, accent: '#123ABC', accent_contrast: '#ffffff' } }, null))
    .toContain('--accent:#123ABC;--on:#ffffff');
});

test('the pure rules', () => {
  expect(readQuestions('<p>Sin preguntas.</p>')).toEqual({ intro: '<p>Sin preguntas.</p>', topics: [] });
  expect(authorsOf({ modules: { authors: 'roto' } })).toEqual([]);
  expect(authorsOf({ modules: { authors: [{ name: 'A', bio: 'x' }, { name: 'a', bio: 'repetida' }, { name: 'B' }, null] } }).map((a) => a.slug)).toEqual(['a']);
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
