/**
 * Ads, referrals and standard pages of a content site, on the BUILT server
 * (sitios-de-contenido-monetizables SCM-01/02/03: T-2…T-4, T-6, T-8, T-9, T-26, T-27, T-32).
 * The Core is the contract fake of `helpers/fake-modules.ts`.
 */
import { request as httpRequest } from 'node:http';
import { expect, test } from '@playwright/test';
import { adsAccount, adsScriptSrc, adsTxtLine } from '../src/lib/ads';
import { startFakeSiteStack, type FakeSiteStack } from './helpers/fake-site-api';
import { getWithHost } from './helpers/http-host';
import { ENTRIES, moduleSite, standardPage } from './helpers/module-sites';

const A = 'pub-1111222233334444';
const B = 'pub-5555666677778888';
const READER = { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1' };

const referrals = [
  { name: 'hosting', url: 'https://destino.example/plan?ref=7', label: 'Hosting' },
  { name: 'hostil', url: 'javascript:alert(1)', label: 'x' },
  { name: 'con-tilde', url: 'https://cafeteria-ñandú.example/menú?q=añejo', label: 'x' },
  { name: 'con-clave', url: 'https://user:pass@destino.example/', label: 'x' },
];
const withLink = {
  ...ENTRIES.es.posts[0], slug: 'con-referido', translation_key: 'con-referido',
  body: '## Opciones\n\nMira [este plan](/ir/hosting/), [el mismo, completo](https://uno.localhost/ir/hosting/), [con www](https://www.uno.localhost/ir/hosting/), [otra lectura](/blog/numero-lote/) y [un sitio ajeno](https://otro.example/ir/hosting/).\n',
};

let destination = 'https://destino.example/plan?ref=7';
let down = false;
const uno = moduleSite({
  slug: 'uno',
  posts: [...ENTRIES.es.posts, withLink],
  modules: {
    blocks: () => ({ ads: { publisher_id: A }, referrals: [{ ...referrals[0], url: destination }, ...referrals.slice(1)], bloque_futuro: { x: 1 } }),
    pages: [standardPage('es', 'privacy', 'Política de privacidad', 'MARCA-PRIVACIDAD-UNO'), standardPage('es', 'about', 'Acerca de', 'MARCA-ACERCA-UNO')],
    hits: [],
  },
});
const dos = moduleSite({
  slug: 'dos', from: 'bilingual',
  modules: {
    blocks: () => ({ ads: { publisher_id: B } }),
    pages: [standardPage('es', 'privacy', 'Privacidad', 'MARCA-PRIVACIDAD-DOS'), standardPage('en', 'privacy', 'Privacy', 'MARK-PRIVACY-DOS'), standardPage('en', 'contact', 'Contact', 'MARK-CONTACT-DOS')],
  },
});
const sites = [
  uno,
  dos,
  moduleSite({ slug: 'podrido', modules: { blocks: () => ({ ads: { publisher_id: 'pub-1"><script>alert(1)</script>' }, layout: 'x', pages: 7, referrals: { a: 1 }, store: [], directory: { base: '../x' } }) } }),
  moduleSite({ slug: 'viejo', modules: { omitKey: true } }),
  moduleSite({ slug: 'provisional', tenant: { indexable: false }, modules: { blocks: () => ({ ads: { publisher_id: A } }) } }),
  moduleSite({ slug: 'sin-textos', withoutCopy: true, modules: { blocks: () => ({ ads: { publisher_id: A }, referrals }) } }),
  moduleSite({ slug: 'sin-articulos', posts: [], modules: { blocks: () => ({ ads: { publisher_id: A } }) } }),
  moduleSite({ slug: 'contador-colgado', modules: { blocks: () => ({ referrals }), hitStatus: () => 'hang' } }),
  moduleSite({ slug: 'contador-roto', modules: { blocks: () => ({ referrals }), hitStatus: () => 500 } }),
  { ...moduleSite({ slug: 'cae', modules: { blocks: () => ({ ads: { publisher_id: A }, referrals }), pages: [standardPage('es', 'privacy', 'Privacidad', 'X')] } }), down: () => down },
  { ...moduleSite({ slug: 'sin-editorial', modules: { blocks: () => ({ ads: { publisher_id: A } }) } }) },
];
// This one resolves its host, and then the Core stops answering for its blog.
sites.at(-1)!.blog!.failWith = () => 503;

let stack: FakeSiteStack;
test.beforeAll(async () => { stack = await startFakeSiteStack(sites, { host: 'uno.localhost', path: '/' }); });
test.afterAll(async () => stack?.stop());

const get = (path: string, site: string, headers: Record<string, string> = {}) => getWithHost(`${stack.baseUrl}${path}`, `${site}.localhost`, headers);
const count = (body: string, needle: string) => body.split(needle).length - 1;
const CODE = 'pagead2.googlesyndication.com';

function head(path: string, site: string) {
  const target = new URL(stack.baseUrl);
  return new Promise<number>((resolve, reject) => {
    const req = httpRequest({ hostname: target.hostname, port: target.port, path, method: 'HEAD', headers: { host: `${site}.localhost`, connection: 'close', ...READER } }, (res) => { res.resume(); resolve(res.statusCode ?? 0); });
    req.on('error', reject);
    req.end();
  });
}

test.describe('ads', () => {
  test('T-32 · the two spellings of one account', () => {
    expect(adsTxtLine(A)).toBe('google.com, pub-1111222233334444, DIRECT, f08c47fec0942fa0');
    expect(adsAccount(A)).toBe('ca-pub-1111222233334444');
    expect(adsScriptSrc(A)).toBe('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1111222233334444');
    for (const bad of ['pub-123', 'ca-pub-1111222233334444', `${A}\n`, 'pub-11112222333344445']) expect(() => adsTxtLine(bad)).toThrow();
  });

  test('T-2 · two sites, each with its own account and never the other one', async () => {
    for (const [site, own, other] of [['uno', A, B], ['dos', B, A]]) {
      const txt = await get('/ads.txt', site);
      expect(txt.status).toBe(200);
      expect(txt.body).toBe(`google.com, ${own}, DIRECT, f08c47fec0942fa0\n`);
      expect(String(txt.headers['content-type'])).toContain('text/plain');
      const home = await get('/', site);
      expect(home.body).toContain(`<meta name="google-adsense-account" content="ca-${own}">`);
      expect(home.body).toContain(`client=ca-${own}`);
      expect(home.body).not.toContain(other);
    }
  });

  test('T-3 · the code loads only on indexable pages with own content; the mark is everywhere', async () => {
    const cases: [string, number, number][] = [
      ['/', 200, 1], ['/blog/leer-documentacion/', 200, 1],
      ['/blog/', 200, 0], ['/blog/?q=lote', 200, 0], ['/privacidad/', 200, 0], ['/no-existe/', 404, 0], ['/blog/no-existe/', 404, 0], ['/ir/no-existe/', 404, 0],
    ];
    for (const [path, status, scripts] of cases) {
      const r = await get(path, 'uno');
      expect(r.status, path).toBe(status);
      expect(count(r.body, CODE), path).toBe(scripts);
      expect(count(r.body, 'google-adsense-account'), path).toBe(1);
    }
    // Eligible pages of a site that is not indexed, and a home with no article: no code.
    expect(count((await get('/', 'provisional')).body, CODE)).toBe(0);
    expect(count((await get('/blog/leer-documentacion/', 'provisional')).body, CODE)).toBe(0);
    expect(count((await get('/', 'sin-articulos')).body, CODE)).toBe(0);
  });

  test('T-4 · rotten blocks, or an API without the key: the site answers 200 with everything off', async () => {
    for (const site of ['podrido', 'viejo']) {
      for (const path of ['/', '/blog/', '/blog/leer-documentacion/']) {
        const r = await get(path, site);
        expect(r.status, `${site}${path}`).toBe(200);
        expect(r.body).not.toMatch(/adsbygoogle|google-adsense-account|alert\(1\)|footer-pages|editorial-modules/);
      }
      expect((await get('/ads.txt', site)).status).toBe(404);
    }
  });
});

test.describe('referrals', () => {
  test('SCM-02 CA-1 · a 302 nobody may store, to the current destination', async () => {
    const r = await get('/ir/hosting/', 'uno', READER);
    expect(r.status).toBe(302);
    expect(r.headers.location).toBe(destination);
    expect(r.headers['cache-control']).toBe('no-store');
  });

  test('a destination with accents travels encoded, not as a 500', async () => {
    const r = await get('/ir/con-tilde/', 'uno', READER);
    expect(r.status).toBe(302);
    expect(r.headers.location).toBe('https://xn--cafeteria-and-rkb2l.example/men%C3%BA?q=a%C3%B1ejo');
  });

  test('T-6 · invented, of another site, or with a hostile destination: the site 404', async () => {
    for (const [path, site] of [['/ir/inventado/', 'uno'], ['/ir/hosting/', 'dos'], ['/ir/hostil/', 'uno'], ['/ir/con-clave/', 'uno'], ['/en/ir/hosting/', 'dos']]) {
      const r = await get(path, site, READER);
      expect(r.status, `${site}${path}`).toBe(404);
      expect(r.headers.location).toBeUndefined();
    }
  });

  test('T-8 · a referral link carries its rel and the page says so; an own link does not', async () => {
    const r = await get('/blog/con-referido/', 'uno');
    expect(r.status).toBe(200);
    expect(r.body).toContain('<a href="/ir/hosting/" rel="sponsored nofollow">');
    expect(r.body).toContain('<a href="https://uno.localhost/ir/hosting/" rel="sponsored nofollow">');
    expect(r.body).toContain('<a href="https://www.uno.localhost/ir/hosting/" rel="sponsored nofollow">');
    expect(r.body).toContain('<a href="/blog/numero-lote/">otra lectura</a>');
    expect(r.body).toContain('<a href="https://otro.example/ir/hosting/">');
    expect(count(r.body, 'data-referral-notice')).toBe(1);
    expect(r.body.indexOf('data-referral-notice')).toBeLessThan(r.body.indexOf('/ir/hosting/'));
    const plain = await get('/blog/numero-lote/', 'uno');
    expect(plain.body).not.toContain('data-referral-notice');
  });

  test('T-9 · a person counts; HEAD, prefetch and robots are redirected without counting', async () => {
    const hits = uno.modules!.hits!;
    hits.length = 0;
    expect(await head('/ir/hosting/', 'uno')).toBe(302);
    for (const headers of [
      { ...READER, 'sec-purpose': 'prefetch;prerender' }, { ...READER, purpose: 'prefetch' },
      { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)' }, { 'user-agent': 'facebookexternalhit/1.1' }, {},
    ] as Record<string, string>[]) {
      expect((await get('/ir/hosting/', 'uno', headers)).status).toBe(302);
    }
    await get('/ir/hosting/', 'uno', READER);
    await expect.poll(() => hits.length).toBe(1);
    await new Promise((r) => setTimeout(r, 200));
    expect(hits).toEqual(['hosting']);
  });

  test('T-9 · a counter that hangs or fails never delays the redirect nor takes the process down', async () => {
    for (const site of ['contador-colgado', 'contador-roto']) {
      const started = Date.now();
      expect((await get('/ir/hosting/', site, READER)).status).toBe(302);
      expect(Date.now() - started).toBeLessThan(1_500);
    }
    // Past the counter's own deadline (3 s): its rejection must have been handled.
    await new Promise((r) => setTimeout(r, 3_500));
    // The adapter survives an unhandled one and logs it, so the log is the witness.
    expect((await get('/', 'uno')).status).toBe(200);
    for (const site of ['contador-colgado', 'contador-roto']) expect(stack.log()).toContain(`[referral] not counted slug=${site} name=hosting`);
    expect(stack.log()).not.toMatch(/unhandled rejection/i);
  });

  test('SCM-02 CA-5 · closed to crawlers and absent from the sitemap', async () => {
    expect((await get('/robots.txt', 'uno')).body).toMatch(/User-agent: \*\nAllow: \/\nDisallow: \/api\/\nDisallow: \/ir\/\n/);
    expect((await get('/sitemap-0.xml', 'uno')).body).not.toContain('/ir/');
  });
});

test.describe('standard pages', () => {
  test('SCM-03 CA-2, T-26 · served at the address of the site language, in every footer; the rest is 404', async () => {
    const page = await get('/privacidad/', 'uno');
    expect(page.status).toBe(200);
    expect(page.body).toContain('MARCA-PRIVACIDAD-UNO');
    expect(page.body).toContain('<link rel="canonical" href="https://uno.localhost/privacidad/">');
    expect(page.body).toContain('content="index,follow"');
    expect((await get('/nosotros/', 'uno')).body).toContain('MARCA-ACERCA-UNO');
    for (const path of ['/', '/blog/', '/blog/leer-documentacion/', '/no-existe/']) {
      const r = await get(path, 'uno');
      const footer = r.body.match(/<nav class="footer-pages"[\s\S]*?<\/nav>/)?.[0] ?? '';
      expect(footer, path).toContain('href="/privacidad/"');
      expect(footer, path).toContain('href="/nosotros/"');
      expect(footer, path).not.toContain('/contacto/');
    }
    for (const path of ['/contacto/', '/privacy/', '/about/', '/terminos/']) expect((await get(path, 'uno')).status, path).toBe(404);
  });

  test('T-26 · never the legal text of the platform, whatever the address', async () => {
    for (const [path, site] of [['/privacidad/', 'uno'], ['/privacidad/', 'dos'], ['/en/privacy/', 'dos'], ['/privacidad/', 'viejo'], ['/terminos/', 'uno']]) {
      const r = await get(path, site);
      expect(r.body, `${site}${path}`).toContain('data-preset="editorial-blog"');
      expect(r.body, `${site}${path}`).not.toMatch(/1Platform Labs|One Platform/);
    }
  });

  test('two languages: each page pairs only with a twin that exists', async () => {
    const en = await get('/en/privacy/', 'dos');
    expect(en.status).toBe(200);
    expect(en.body).toContain('MARK-PRIVACY-DOS');
    expect(en.body).toContain('hreflang="es" href="https://dos.localhost/privacidad/"');
    const contact = await get('/en/contact/', 'dos');
    expect(contact.status).toBe(200);
    expect(contact.body).not.toContain('hreflang="es"');
    expect((await get('/contacto/', 'dos')).status).toBe(404);
    const sitemap = (await get('/sitemap-0.xml', 'dos')).body;
    expect(sitemap).toContain('<loc>https://dos.localhost/en/contact/</loc>');
    expect(sitemap).not.toContain('https://dos.localhost/contacto/');
  });
});

test.describe('when something is missing', () => {
  test('T-27 · no texts: /ads.txt and /ir/ answer the same; a page is still a 503', async () => {
    expect((await get('/', 'sin-textos')).status).toBe(503);
    expect((await get('/ads.txt', 'sin-textos')).body).toBe(`google.com, ${A}, DIRECT, f08c47fec0942fa0\n`);
    const r = await get('/ir/hosting/', 'sin-textos', READER);
    expect(r.status).toBe(302);
    expect(r.headers.location).toBe('https://destino.example/plan?ref=7');
  });

  test('T-9 · the Core goes down with the modules in cache: the redirect still leaves', async () => {
    expect((await get('/', 'cae')).status).toBe(200);
    down = true;
    try {
      expect((await get('/ir/hosting/', 'cae', READER)).status).toBe(302);
      expect((await get('/ads.txt', 'cae')).status).toBe(200);
    } finally {
      down = false;
    }
  });

  test('D-21 · no copy and no Core: 503 only where a module could have answered', async () => {
    for (const path of ['/ads.txt', '/ir/hosting/', '/privacidad/', '/clinicas/jalisco/']) {
      const r = await get(path, 'sin-editorial', READER);
      expect(r.status, path).toBe(503);
      expect(r.headers['retry-after'], path).toBe('30');
    }
    // A fixed or reserved address keeps today's answer.
    for (const path of ['/pricing/', '/terminos/', '/A/', '/x.html']) expect((await get(path, 'sin-editorial')).status, path).toBe(404);
  });

  test('another template never answers a module address', async () => {
    // The manifest decides the template; the fake serves a blog either way.
    const { moduleShapeOf } = await import('../src/lib/module-routes');
    const tenant = { ...uno.tenant, home_template: 'service-lead' } as never;
    for (const path of ['/ads.txt', '/ir/hosting/', '/privacidad/', '/clinicas/', '/sitemap-d-1.xml']) expect(moduleShapeOf(path, tenant), path).toBeNull();
  });
});

test('SCM-02 CA-1 · past two minutes the answer is asked for, not handed out old; a silent Core leaves the old one', async () => {
  const { resolveEditorialWithin, __testing } = await import('../src/lib/site-blog');
  const real = globalThis.fetch;
  let url = 'https://antes.example/';
  let calls = 0;
  let broken = false;
  globalThis.fetch = (async () => {
    calls += 1;
    if (broken) throw new Error('unreachable');
    return new Response(JSON.stringify({ data: { categories: [], palette: {}, modules: { referrals: [{ name: 'x', url, label: 'x' }] } } }));
  }) as typeof fetch;
  try {
    const at = Date.now();
    const read = async (now: number) => JSON.stringify(await resolveEditorialWithin('reloj', 'es', 120_000, now));
    __testing.editorials.reset();
    expect(await read(at)).toContain('antes.example');
    url = 'https://despues.example/';
    expect(await read(at + 121_000)).toContain('despues.example');
    // The Core stops answering: the copy stays, and only one reader waits for the failure.
    broken = true;
    const before = calls;
    expect(await read(at + 250_000)).toContain('despues.example');
    expect(await read(at + 251_000)).toContain('despues.example');
    expect(calls).toBe(before + 1);
  } finally {
    globalThis.fetch = real;
    __testing.editorials.reset();
  }
});

/** Runs `body` with a Core that answers what `answer` says, counting the reads it gets. */
async function withCore(answer: (url: string) => Promise<Response> | Response, body: (reads: string[]) => Promise<void>) {
  const { __testing } = await import('../src/lib/site-blog');
  const real = globalThis.fetch;
  const reads: string[] = [];
  globalThis.fetch = (async (url: string) => { reads.push(String(url)); await new Promise((r) => setTimeout(r, 5)); return answer(String(url)); }) as typeof fetch;
  const reset = () => { __testing.editorials.reset(); __testing.standardPages.reset(); };
  reset();
  try { await body(reads); } finally { globalThis.fetch = real; reset(); }
}
const json = (data: unknown, status = 200) => new Response(JSON.stringify({ data }), { status });

test('100 readers when the two minutes are up cost ONE read; a removed block is forgotten and remembered as absent', async () => {
  const { resolveEditorial, resolveEditorialWithin } = await import('../src/lib/site-blog');
  let gone = false;
  await withCore(() => (gone ? json({ code: 'site_unresolved' }, 404) : json({ categories: [], palette: {} })), async (reads) => {
    const at = Date.now() - 400_000;
    await resolveEditorialWithin('cien', 'es', 120_000, at);
    expect(reads).toHaveLength(1);
    const many = (now: number) => Promise.all(Array.from({ length: 100 }, () => resolveEditorialWithin('cien', 'es', 120_000, now)));
    expect((await many(at + 130_000)).every((r) => r.outcome === 'resolved')).toBe(true);
    expect(reads).toHaveLength(2);
    gone = true;
    expect((await many(at + 400_000)).every((r) => r.outcome === 'absent')).toBe(true);
    expect(reads).toHaveLength(3);
    // Nobody gets the old copy, and nobody asks again, for half a minute.
    expect((await resolveEditorial('cien', 'es')).outcome).toBe('absent');
    expect(reads).toHaveLength(3);
  });
});

test('an edited privacy page reaches its first reader after hours without visits', async () => {
  const { resolveStandardPage } = await import('../src/lib/site-blog');
  let body = 'ANTES';
  await withCore(() => json({ title: 'Privacidad', body }), async (reads) => {
    const at = Date.now();
    const read = async (now: number) => JSON.stringify(await resolveStandardPage('horas', 'es', 'privacy', now));
    expect(await read(at)).toContain('ANTES');
    body = 'DESPUES';
    expect(await read(at + 5 * 3_600_000)).toContain('DESPUES');
    expect(reads).toHaveLength(2);
  });
});
