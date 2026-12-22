/** Products of the owner's store on the home and in the articles (SCM-09). */
import { expect, test } from '@playwright/test';
import { directory, sampleListings } from './helpers/directory-fixture';
import { startFakeSiteStack, type FakeSiteStack } from './helpers/fake-site-api';
import { getWithHost } from './helpers/http-host';
import { ENTRIES, moduleSite } from './helpers/module-sites';

const products = [
  { title: 'Kit básico', url: 'https://www.tienda.example/p/kit-basico' },
  { title: 'Guía <b>impresa</b>', url: 'https://www.tienda.example/p/guia' },
  { title: 'Hostil', url: 'javascript:alert(1)' },
  { url: 'https://www.tienda.example/p/sin-nombre' },
];
const withLink = { ...ENTRIES.es.posts[0], slug: 'con-referido', translation_key: 'con-referido', body: '## Opciones\n\nMira [este plan](/ir/hosting/).\n' };
const ALL = {
  ads: { publisher_id: 'pub-1111222233334444' },
  referrals: [{ name: 'hosting', url: 'https://destino.example/', label: 'Hosting' }],
  store: { products },
};
const sites = [
  moduleSite({ slug: 'todo', posts: [...ENTRIES.es.posts, withLink], modules: { blocks: () => ALL, directory: directory(sampleListings()) } }),
  moduleSite({ slug: 'oculta', modules: { blocks: () => ({ store: { products }, layout: { card_style: 'border', home_sections: ['hero', 'recent'] } }) } }),
  moduleSite({ slug: 'sin-validos', modules: { blocks: () => ({ store: { products: products.slice(2) } }) } }),
];

let stack: FakeSiteStack;
test.beforeAll(async () => { stack = await startFakeSiteStack(sites, { host: 'todo.localhost', path: '/' }); });
test.afterAll(async () => stack?.stop());
const get = async (path: string, site = 'todo') => (await getWithHost(`${stack.baseUrl}${path}`, `${site}.localhost`)).body;
const block = (body: string) => /<section class="store-products"[\s\S]*?<\/section>/.exec(body)?.[0] ?? '';

test('SCM-09 CA-2 · name and link on the home and in the articles; no price, no image', async () => {
  for (const path of ['/', '/blog/leer-documentacion/']) {
    const store = block(await get(path));
    expect(store, path).toContain('href="https://www.tienda.example/p/kit-basico"');
    expect(store).toContain('Kit básico');
    expect(store).toContain('Guía &lt;b&gt;impresa&lt;/b&gt;');
    expect(store).toContain('Continuarás en tienda.example');
    expect(store.match(/<li>/g)).toHaveLength(2);
    expect(store).not.toMatch(/<img|javascript:|\d+[.,]\d{2}|Q\s?\d/);
  }
  expect(block(await get('/blog/'))).toBe('');
});

test('a hidden section leaves the home, not the articles; with no usable product there is no block', async () => {
  expect(block(await get('/', 'oculta'))).toBe('');
  expect(block(await get('/blog/leer-documentacion/', 'oculta'))).not.toBe('');
  expect(block(await get('/', 'sin-validos'))).toBe('');
});

test('SCM-09 CA-4 · ads, referrals, directory and store together', async () => {
  const article = await get('/blog/con-referido/');
  for (const mark of ['pagead2.googlesyndication.com', 'rel="sponsored nofollow"', 'data-referral-notice', 'data-store-products']) expect(article, mark).toContain(mark);
  const home = await get('/');
  expect(home.indexOf('data-home-directory')).toBeLessThan(home.indexOf('data-store-products'));
  expect(home.indexOf('data-store-products')).toBeLessThan(home.indexOf('data-cta'));
});
