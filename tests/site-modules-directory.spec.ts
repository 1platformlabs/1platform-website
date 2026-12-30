/**
 * The public directory of a content site, on the BUILT server (SCM-07, SCM-08: T-19, T-20
 * website half, T-21, T-22, T-26, T-31). The Core is the contract fake.
 */
import { request as httpRequest } from 'node:http';
import { chromium, expect, test } from '@playwright/test';
import { hoursTables, readablePhone, safeJson } from '../src/lib/directory-view';
import { parseDirectory } from '../src/lib/module-routes';
import { completeListing, directory, partialListing, sampleListings } from './helpers/directory-fixture';
import { startFakeSiteStack, type FakeSite, type FakeSiteStack } from './helpers/fake-site-api';
import { getWithHost } from './helpers/http-host';
import { moduleSite } from './helpers/module-sites';

const ADS = { ads: { publisher_id: 'pub-1111222233334444' } };
const CODE = 'pagead2.googlesyndication.com';
const FICHA = '/clinicas/jalisco/guadalajara/sonrisa-norte/';
const HOSTILE = 'Clínica </script><script>alert(1)</script> & <b>Hijos</b>';

let reportStatus: number | null = null;
let failing: number | 'hang' | null = null;
const main = directory(sampleListings(), { reportStatus: () => reportStatus });
const cae = directory(sampleListings(), { failWith: () => failing });
const cuelga = directory(sampleListings(), { failWith: () => failing });
const grande = directory(Array.from({ length: 2_300 }, (_, i) => completeListing(`ficha-${i + 1}`, `Ficha ${i + 1}`)));
const agotado = directory(sampleListings());
const english = directory([...Array.from({ length: 6 }, (_, i) => completeListing(`clinic-${i}`, `Sample Clinic ${i}`)), partialListing('bare', 'Bare Clinic')], {
  base: 'clinics', singular: 'clinic', plural: 'clinics', categories: [{ id: 'dentales', name: 'Dental clinics' }],
});

const sites: FakeSite[] = [
  moduleSite({ slug: 'salud', tenant: { region: 'MX' }, modules: { blocks: () => ADS, directory: main } }),
  moduleSite({ slug: 'bilingue', from: 'bilingual', modules: { directory: directory(sampleListings()) } }),
  moduleSite({ slug: 'health', from: 'bilingual', tenant: { locales: ['en'], default_locale: 'en' }, modules: { directory: english } }),
  moduleSite({ slug: 'sin-directorio', modules: { blocks: () => ADS } }),
  moduleSite({ slug: 'solo-whatsapp', modules: { directory: directory([completeListing('solo', 'Solo mensajes', { phones: [] })]) } }),
  moduleSite({ slug: 'vacio', modules: { directory: directory([]) } }),
  moduleSite({ slug: 'pocas', modules: { blocks: () => ADS, directory: directory([1, 2, 3, 4].map((n) => completeListing(`c-${n}`, `Cuatro ${n}`))) } }),
  moduleSite({ slug: 'hostil', modules: { directory: directory([completeListing('hostil', HOSTILE, { description: '</script>\u2028' })]) } }),
  moduleSite({ slug: 'cuelga', modules: { directory: cuelga } }),
  moduleSite({ slug: 'cae', modules: { directory: cae } }),
  moduleSite({ slug: 'grande', modules: { directory: grande } }),
  moduleSite({ slug: 'agotado', modules: { directory: agotado } }),
];

let stack: FakeSiteStack;
test.beforeAll(async () => { stack = await startFakeSiteStack(sites, { host: 'salud.localhost', path: '/' }); });
test.afterAll(async () => stack?.stop());

const get = (path: string, site = 'salud') => getWithHost(`${stack.baseUrl}${path}`, `${site}.localhost`);
const robotsOf = (body: string) => /<meta name="robots" content="([^"]+)"/.exec(body)?.[1];
const canonicalOf = (body: string) => /<link rel="canonical" href="([^"]+)"/.exec(body)?.[1];
const jsonLd = (body: string) => [...body.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]) as Record<string, any>);
/** The document without its quoted attribute values: there a `<` is plain text. */
const markup = (body: string) => body.replace(/="[^"]*"/g, '');
const listed = (body: string) => [...body.matchAll(/data-listing="([^"]+)"/g)].map((m) => m[1]);

function post(path: string, site: string, body: string, headers: Record<string, string>) {
  const target = new URL(stack.baseUrl);
  return new Promise<{ status: number; body: string; headers: Record<string, unknown> }>((resolve, reject) => {
    const req = httpRequest(
      { hostname: target.hostname, port: target.port, path, method: 'POST', headers: { host: `${site}.localhost`, connection: 'close', 'content-type': 'application/x-www-form-urlencoded', ...headers } },
      (res) => { let data = ''; res.on('data', (c) => (data += c)); res.on('end', () => resolve({ status: res.statusCode ?? 0, body: data, headers: res.headers })); },
    );
    req.on('error', reject);
    req.end(body);
  });
}

/** Runs `body` against a Core that answers what `answer` says, counting its reads. */
async function withCore(answer: () => Response, body: (calls: string[]) => Promise<void>) {
  const { __testing } = await import('../src/lib/site-directory');
  const real = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = (async (url: string) => { calls.push(String(url)); return answer(); }) as typeof fetch;
  __testing.reset();
  try { await body(calls); } finally { globalThis.fetch = real; __testing.reset(); }
}
const json = (data: unknown, status = 200) => new Response(JSON.stringify({ data }), { status });

test.describe('one listing', () => {
  test('SCM-07 CA-1 · what a person needs: the actions, the hours, the details, the sources, the neighbours', async () => {
    const { status, body } = await get(FICHA);
    expect(status).toBe(200);
    expect(body).toContain('<h1 style="font-family:var(--display)">Clínica Sonrisa Norte</h1>');
    expect(body).toMatch(/href="tel:\+523312345678" data-action="call"/);
    expect(body).toMatch(/href="https:\/\/wa\.me\/523387654321" data-action="whatsapp"/);
    const map = /href="([^"]+)" data-action="directions"/.exec(body)?.[1].replaceAll('&amp;', '&').replaceAll('&#38;', '&') ?? '';
    expect(new URL(map).searchParams.get('query')).toBe('Clínica Sonrisa Norte, Av. Ejemplo 123, Col. Centro, Guadalajara, Jalisco');
    expect(body).toMatch(/href="https:\/\/www\.consultorio\.example\/" rel="nofollow" data-action="website"/);
    expect(body).toContain('+52 33 1234 5678');
    for (const words of ['Lunes a viernes', '09:00 a 14:00', '16:00 a 19:00', 'Sábado', 'Sin horario publicado', 'Urgencias', 'Sábado y domingo', '24 horas']) expect(body, words).toContain(words);
    expect(body).not.toMatch(/Abierto ahora|Open now/);
    expect(body).toMatch(/data-field="field:seguros"[\s\S]*?Aseguradora Uno, Aseguradora Dos[\s\S]*?Sitio oficial del negocio, consultado el 12 dic 2026/);
    expect(body).toMatch(/data-field="field:estacionamiento"[\s\S]*?<span>No<\/span>/);
    expect(body).toContain('¿Necesito cita?');
    expect(body).toMatch(/data-sources[\s\S]*?href="https:\/\/registro\.example\/"[\s\S]*?Dirección, Teléfono, Ubicación en el mapa\. Última consulta: 10 dic 2026/);
    const nearby = listed(body.slice(body.indexOf('data-nearby')));
    expect(nearby.length).toBeGreaterThanOrEqual(3);
    expect(nearby.length).toBeLessThanOrEqual(5);
    expect(nearby).not.toContain('sonrisa-norte');
    expect(body).toContain('href="/clinicas/categoria/dentales/jalisco/guadalajara/"');
  });

  test('SCM-07 CA-2 · what nobody confirmed says so, and offers no button', async () => {
    const { status, body } = await get('/clinicas/jalisco/guadalajara/sin-datos/');
    expect(status).toBe(200);
    for (const field of ['address', 'whatsapp', 'website', 'hours', 'field:seguros', 'field:estacionamiento', 'field:idiomas']) {
      // Inside ITS block: without the limit, the next field's «No confirmado» answered for it.
      expect(body, field).toMatch(new RegExp(`data-field="${field}"(?:(?!data-field|</section>)[^])*No confirmado`));
    }
    expect(body).toContain('data-action="call"');
    for (const action of ['whatsapp', 'directions', 'website']) expect(body, action).not.toContain(`data-action="${action}"`);
  });

  test('T-19 · only the complete one is indexed, announced and carries ads', async () => {
    const sitemap = (await get('/sitemap-d-1.xml')).body;
    for (const [slug, robots, ads] of [['sonrisa-norte', 'index,follow', true], ['sin-datos', 'noindex,follow', false], ['basica', 'noindex,follow', false]] as const) {
      const { status, body } = await get(`/clinicas/jalisco/guadalajara/${slug}/`);
      expect(status, slug).toBe(200);
      expect(robotsOf(body), slug).toBe(robots);
      expect(body.includes(CODE), slug).toBe(ads);
      expect(sitemap.includes(`/${slug}/</loc>`), slug).toBe(ads);
    }
  });

  test('SCM-07 CA-7 · the structured data says what the page says, and nothing about ratings or prices', async () => {
    const { body } = await get(FICHA);
    const data = jsonLd(body);
    const business = data.find((d) => d['@type'] === 'MedicalClinic')!;
    const visible = body.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
    expect(Object.keys(business).sort()).toEqual(['@context', '@id', '@type', 'address', 'description', 'name', 'openingHoursSpecification', 'telephone', 'url']);
    expect(business['@id']).toBe(`https://salud.localhost${FICHA}`);
    for (const value of [business.name, business.description, business.address.streetAddress, business.address.addressLocality, business.address.addressRegion]) expect(visible).toContain(value);
    expect(visible).toContain(readablePhone(business.telephone));
    expect(business.address.addressCountry).toBe('MX');
    for (const spec of business.openingHoursSpecification) { expect(visible).toContain(spec.opens); expect(visible).toContain(spec.closes); }
    expect(JSON.stringify(data)).not.toMatch(/rating|review|price/i);
    const trail = data.find((d) => d['@type'] === 'BreadcrumbList')!;
    expect(trail.itemListElement.map((i: any) => i.item)).toEqual(['/', '/clinicas/', '/clinicas/jalisco/', '/clinicas/jalisco/guadalajara/', FICHA].map((p) => `https://salud.localhost${p}`));
    // A poor listing claims only what it has.
    const poor = jsonLd((await get('/clinicas/jalisco/guadalajara/basica/')).body).find((d) => d['@type'] === 'MedicalClinic')!;
    expect(Object.keys(poor).sort()).toEqual(['@context', '@id', '@type', 'address', 'name']);
  });

  test('T-21 · a name with </script> neither closes the block nor opens another', async () => {
    const { status, body } = await get('/clinicas/jalisco/guadalajara/hostil/', 'hostil');
    expect(status).toBe(200);
    expect(markup(body)).not.toContain('<script>alert(1)');
    expect(jsonLd(body).find((d) => d['@type'] === 'MedicalClinic')!.name).toBe(HOSTILE);
    expect(safeJson({ a: '</script>\u2028&' })).toBe('{"a":"\\u003c/script\\u003e\\u2028\\u0026"}');
  });

  test('T-22 · an old state or city goes to the current address with a 301 that expires', async () => {
    for (const path of ['/clinicas/jalisco/zapopan/sonrisa-norte/', '/clinicas/guanajuato/guadalajara/sonrisa-norte/']) {
      const r = await get(path);
      expect(r.status).toBe(301);
      expect(r.headers.location).toBe(FICHA);
      expect(r.headers['cache-control']).toBe('public, max-age=3600');
    }
  });

  test('SCM-08 CA-4 · hidden, draft and invented listings are the site 404, and are in no list', async () => {
    for (const slug of ['oculta', 'borrador', 'inventada']) {
      const r = await get(`/clinicas/jalisco/guadalajara/${slug}/`);
      expect(r.status, slug).toBe(404);
      expect(r.body).toContain('data-preset="editorial-blog"');
      expect(r.body).not.toContain(CODE);
      expect(robotsOf(r.body)).toBe('noindex,nofollow');
    }
    expect((await get('/clinicas/?q=oculta')).body).toContain('data-state="no-match"');
  });
});

test.describe('lists', () => {
  test('a card never calls a WhatsApp number a phone', async () => {
    const { body } = await get('/clinicas/', 'solo-whatsapp');
    expect(body).toContain('1 clínica');
    const card = /<article class="listing-card"[\s\S]*?<\/article>/.exec((await get('/clinicas/jalisco/', 'solo-whatsapp')).body)![0];
    expect(card).toContain('<dt>WhatsApp</dt><dd><a href="https://wa.me/523387654321">');
    expect(card).not.toMatch(/Teléfono|tel:/);
  });

  test('SCM-07 CA-3, CA-4 · state, city, category and category in a city, linked to each other', async () => {
    const cases: [string, string, boolean][] = [
      ['/clinicas/', 'Clínicas por estado, ciudad y categoría', true],
      ['/clinicas/jalisco/', 'Clínicas en Jalisco', true],
      ['/clinicas/jalisco/guadalajara/', 'Clínicas en Guadalajara, Jalisco', true],
      ['/clinicas/categoria/dentales/', 'Clínicas dentales', true],
      ['/clinicas/categoria/dentales/jalisco/guadalajara/', 'Clínicas dentales en Guadalajara, Jalisco', true],
      ['/clinicas/jalisco/zapopan/', 'Clínicas en Zapopan, Jalisco', false],
      ['/clinicas/guanajuato/', 'Clínicas en Guanajuato', false],
      ['/clinicas/categoria/cardiologia/', 'Cardiología', false],
    ];
    for (const [path, heading, indexed] of cases) {
      const { status, body } = await get(path);
      expect(status, path).toBe(200);
      expect(body, path).toContain(`<h1 style="font-family:var(--display)">${heading}</h1>`);
      expect(robotsOf(body), path).toBe(indexed ? 'index,follow' : 'noindex,follow');
      expect(body.includes(CODE), path).toBe(indexed);
      expect(canonicalOf(body), path).toBe(`https://salud.localhost${path}`);
      expect(jsonLd(body).map((d) => d['@type']), path).toEqual(['BreadcrumbList']);
    }
    const home = (await get('/clinicas/')).body;
    for (const href of ['/clinicas/jalisco/', '/clinicas/jalisco/guadalajara/', '/clinicas/guanajuato/leon/', '/clinicas/categoria/cardiologia/']) expect(home, href).toContain(`href="${href}"`);
    expect(home).not.toContain('/categoria/sin-fichas/');
    expect((await get('/clinicas/jalisco/')).body).toContain('href="/clinicas/jalisco/zapopan/"');
    const city = (await get('/clinicas/jalisco/guadalajara/')).body;
    expect(city).toContain('href="/clinicas/categoria/cardiologia/jalisco/guadalajara/"');
    expect(city).toContain(`href="${FICHA}"`);
    // Four complete listings: the threshold is five.
    expect(robotsOf((await get('/clinicas/jalisco/', 'pocas')).body)).toBe('noindex,follow');
    expect((await get('/clinicas/', 'pocas')).body).not.toContain(CODE);
  });

  test('D-12 · page 2 is its own canonical, is not indexed and has no ads; past the end is a 404', async () => {
    const path = '/clinicas/jalisco/guadalajara/';
    const first = (await get(path)).body;
    const second = (await get(`${path}?page=2`)).body;
    expect(listed(first)).toHaveLength(24);
    expect(first).toContain(`href="${path}?page=2" rel="next"`);
    expect(listed(second).length).toBeGreaterThan(0);
    expect(listed(second).some((slug) => listed(first).includes(slug))).toBe(false);
    expect(canonicalOf(second)).toBe(`https://salud.localhost${path}?page=2`);
    expect(robotsOf(second)).toBe('noindex,follow');
    expect(second).not.toContain(CODE);
    expect((await get(`${path}?page=9`)).status).toBe(404);
    // Nonsense is page 1, and says so.
    for (const nonsense of ['abc', '-1', '0', '1e9']) expect(canonicalOf((await get(`${path}?page=${nonsense}`)).body)).toBe(`https://salud.localhost${path}`);
  });

  test('places and categories with nothing in them, and addresses that are no address, are 404', async () => {
    for (const path of [
      '/clinicas/oaxaca/', '/clinicas/jalisco/leon/', '/clinicas/categoria/sin-fichas/', '/clinicas/categoria/cardiologia/jalisco/zapopan/',
      '/clinicas/categoria/', '/clinicas/categoria/dentales/jalisco/', '/clinicas/category/dentales/', '/clinicas/a/b/c/d/e/', '/clinicas/JALISCO/', '/otra-base/jalisco/',
    ]) expect((await get(path)).status, path).toBe(404);
    // Longer than any name the Core can hold: no such address, and nothing asked.
    const long = (n: number) => 'a'.repeat(n);
    const before = main.reads!.length;
    for (const path of [`/clinicas/${long(61)}/`, `/clinicas/jalisco/${long(61)}/`, `/clinicas/categoria/${long(41)}/`, `/clinicas/jalisco/guadalajara/${long(101)}/`]) expect((await get(path)).status, path).toBe(404);
    expect(main.reads!.length).toBe(before);
    expect(parseDirectory(['jalisco', 'guadalajara', long(100)], 'es')).not.toBeNull();
    for (const rest of [[long(61)], ['jalisco', long(61)], ['categoria', long(41)], ['jalisco', 'guadalajara', long(101)]]) expect(parseDirectory(rest, 'es')).toBeNull();
    // And if the limits ever part ways, the API's refusal is still «no such address».
    await withCore(() => new Response(JSON.stringify({ detail: [] }), { status: 422 }), async () => {
      const { resolveListing } = await import('../src/lib/site-directory');
      expect((await resolveListing('limites', long(100))).outcome).toBe('absent');
    });
    expect(parseDirectory(['category', 'x'], 'es')).toBeNull();
    expect(parseDirectory(['categoria', 'x'], 'en')).toBeNull();
    expect(parseDirectory(['category', 'x'], 'en')).toEqual({ kind: 'category', category: 'x' });
  });

  test('SCM-07 CA-5, D-16 · search ignores accents, is not indexed, is not kept, and asks nothing for a short word', async () => {
    const r = await get('/clinicas/?q=CORAZON%20leon');
    expect(r.status).toBe(200);
    expect(listed(r.body)).toEqual(['cardio-leon']);
    expect(robotsOf(r.body)).toBe('noindex,follow');
    expect(r.body).not.toContain(CODE);
    expect(listed((await get('/clinicas/?q=cardi')).body).sort()).toEqual(['cardio-leon', 'sonrisa-norte']);
    // Past the last page of results there is no page, as in any list.
    expect(listed((await get('/clinicas/?q=dental&page=2')).body).length).toBeGreaterThan(0);
    for (const path of ['/clinicas/?q=dental&page=9', '/clinicas/?q=zzzz&page=2']) expect((await get(path)).status, path).toBe(404);
    const searches = () => main.reads!.filter((read) => read.includes('q=')).length;
    const before = searches();
    await get('/clinicas/?q=dental');
    await get('/clinicas/?q=dental');
    expect(searches()).toBe(before + 2);
    const short = await get('/clinicas/?q=a%20de');
    expect(short.body).toContain('data-state="short"');
    expect(searches()).toBe(before + 2);
    const none = await get('/clinicas/?q=%3Cscript%3Ealert(1)%3C/script%3E');
    expect(none.status).toBe(200);
    expect(none.body).toContain('data-state="no-match"');
    expect(markup(none.body)).not.toContain('<script>alert(1)');
  });

  test('T-26 · one language only, without a prefix, at the words of that language', async () => {
    for (const path of ['/en/clinicas/', '/en/clinicas/jalisco/']) expect((await get(path, 'bilingue')).status, path).toBe(404);
    expect((await get('/clinicas/jalisco/', 'bilingue')).status).toBe(200);
    expect((await get('/en/', 'bilingue')).body).not.toContain('/clinicas/');
    const en = await get('/clinics/category/dentales/', 'health');
    expect(en.status).toBe(200);
    expect(en.body).toContain('<html lang="en">');
    expect((await get('/clinics/categoria/dentales/', 'health')).status).toBe(404);
    const listing = (await get('/clinics/jalisco/guadalajara/bare/', 'health')).body;
    expect(listing).toContain('Not confirmed');
    expect(listing).not.toMatch(/No confirmado|Dirección|Horario/);
  });

  test('a site without a directory has none of this; an empty one says so', async () => {
    for (const path of ['/clinicas/', '/clinicas/jalisco/', FICHA]) expect((await get(path, 'sin-directorio')).status, path).toBe(404);
    expect((await get('/', 'sin-directorio')).body).not.toMatch(/data-home-directory|clinicas/);
    const empty = await get('/clinicas/', 'vacio');
    expect(empty.status).toBe(200);
    expect(empty.body).toContain('El directorio todavía no tiene fichas publicadas.');
    expect(robotsOf(empty.body)).toBe('noindex,follow');
  });

  test('the home and the menu lead to the directory', async () => {
    const { body } = await get('/');
    expect(body).toContain('data-home-directory');
    expect(body).toMatch(/<nav class="wrap main-nav"[\s\S]*?<a href="\/clinicas\/">Clínicas<\/a>/);
    expect(body).toContain('action="/clinicas/"');
  });
});

test.describe('sitemap', () => {
  const locs = (xml: string) => [...xml.matchAll(/<loc>https:\/\/[^/]+([^<]*)<\/loc>/g)].map((m) => m[1]);

  test('SCM-07 CA-6 · files of 1,000 addresses at most, every listing once, the lists apart', async () => {
    const index = locs((await get('/sitemap-index.xml', 'grande')).body);
    expect(index).toEqual(['/sitemap-0.xml', '/sitemap-d-1.xml', '/sitemap-d-2.xml', '/sitemap-d-3.xml', '/sitemap-d-4.xml']);
    const files = [];
    for (const path of index.slice(1)) {
      const r = await get(path, 'grande');
      expect(r.status, path).toBe(200);
      expect(locs(r.body).length, path).toBeLessThanOrEqual(1_000);
      files.push(...locs(r.body));
    }
    expect(new Set(files).size).toBe(files.length);
    expect(files.filter((p) => p.includes('/ficha-'))).toHaveLength(2_300);
    expect((await get('/sitemap-d-5.xml', 'grande')).status).toBe(404);
  });

  test('every address it names answers 200 and is indexed; nothing else of the directory is in it', async () => {
    const index = locs((await get('/sitemap-index.xml')).body);
    const named = (await Promise.all(index.slice(1).map(async (p) => locs((await get(p)).body)))).flat();
    expect(named).toContain('/clinicas/');
    expect(named).toContain(FICHA);
    expect(named).toContain('/clinicas/categoria/dentales/jalisco/guadalajara/');
    for (const path of named) {
      const r = await get(path);
      expect(r.status, path).toBe(200);
      expect(robotsOf(r.body), path).toBe('index,follow');
    }
    for (const out of ['/clinicas/jalisco/zapopan/', '/clinicas/guanajuato/', '/clinicas/jalisco/guadalajara/sin-datos/', '/clinicas/jalisco/guadalajara/oculta/']) expect(named).not.toContain(out);
    expect(locs((await get('/sitemap-index.xml', 'sin-directorio')).body)).toEqual(['/sitemap-0.xml']);
    expect((await get('/sitemap-d-1.xml', 'sin-directorio')).status).toBe(404);
  });
});

test.describe('limits', () => {
  test('T-31, MEDIO-4 · invented listings and searches spend their own allowance, never the one of real pages nor of other sites', async () => {
    const reads = agotado.reads!;
    const batches = async (total: number, path: (n: number) => string) => {
      const statuses: number[] = [];
      for (let from = 0; from < total; from += 20) {
        statuses.push(...(await Promise.all(Array.from({ length: 20 }, (_, i) => get(path(from + i), 'agotado').then((r) => r.status)))));
      }
      return statuses;
    };
    // The site has just started: no list was read, so it knows of no listing at all.
    const invented = await batches(300, (n) => `/clinicas/jalisco/guadalajara/inventada-${n}/`);
    expect(new Set(invented)).toEqual(new Set([404, 503]));
    expect(reads.filter((r) => r.includes('inventada')).length).toBe(120);
    const refused = await get('/clinicas/jalisco/guadalajara/otra-mas/', 'agotado');
    expect(refused.status).toBe(503);
    expect(refused.headers['retry-after']).toBe('30');
    expect(refused.headers['cache-control']).toBe('no-store');
    // The indexed ones were learnt from the sitemap when the allowance ran out.
    await expect.poll(() => reads.some((r) => r.startsWith('/sitemap'))).toBe(true);
    await expect.poll(async () => (await get('/clinicas/jalisco/guadalajara/dental-7/', 'agotado')).status).toBe(200);

    const searches = await batches(160, (n) => `/clinicas/?q=palabra${n}`);
    expect(new Set(searches)).toEqual(new Set([200, 503]));
    expect(reads.filter((r) => r.includes('q=')).length).toBe(120);

    // Invented places and page numbers are answered from the counts: not one read.
    const before = reads.length;
    for (const path of ['/clinicas/inventado/', '/clinicas/jalisco/inventada/', '/clinicas/categoria/inventada/', '/clinicas/jalisco/?page=900']) expect((await get(path, 'agotado')).status, path).toBe(404);
    expect(reads.length).toBe(before);

    for (const path of ['/clinicas/', '/clinicas/jalisco/guadalajara/', '/clinicas/jalisco/guadalajara/dental-9/', '/']) expect((await get(path, 'agotado')).status, path).toBe(200);
    expect((await get('/clinicas/?q=leon', 'bilingue')).status).toBe(200);
  });

  test('T-31 · the main allowance: 600 reads a minute and site; what is kept and the other sites go on', async () => {
    await withCore(() => json({ items: [], total: 0, page: 1, page_size: 24 }), async (calls) => {
      const { resolveListings } = await import('../src/lib/site-directory');
      const outcomes = await Promise.all(Array.from({ length: 605 }, (_, i) => resolveListings('gastado', { page: i + 1 })));
      expect(outcomes.filter((r) => r.outcome === 'unavailable')).toHaveLength(5);
      expect(calls).toHaveLength(600);
      expect((await resolveListings('gastado', { page: 1 })).outcome).toBe('resolved');
      expect((await resolveListings('otro', { page: 1 })).outcome).toBe('resolved');
    });
  });

  test('ALTO-2 · a Core that hangs costs the home a moment, once, and the directory one wait per address', async () => {
    failing = 'hang';
    try {
      const timed = async (path: string) => { const from = Date.now(); const r = await get(path, 'cuelga'); return { ...r, ms: Date.now() - from }; };
      const first = await timed('/');
      expect(first.status).toBe(200);
      expect(first.body).toContain('data-home-directory');
      expect(first.ms).toBeLessThan(1_500);
      const listing = await timed(FICHA);
      expect(listing.status).toBe(503);
      for (const [path, status] of [['/', 200], [FICHA, 503], ['/blog/', 200]] as const) {
        const again = await timed(path);
        expect(again.status, path).toBe(status);
        expect(again.ms, path).toBeLessThan(250);
      }
    } finally {
      failing = null;
    }
  });

  test('a failed read is not repeated for 30 s, and then it is', async () => {
    let broken = true;
    const realNow = Date.now;
    let now = realNow();
    Date.now = () => now;
    try {
      await withCore(() => (broken ? new Response('', { status: 503 }) : json({ listing: completeListing('una', 'Una'), nearby: [] })), async (calls) => {
        const { resolveListing } = await import('../src/lib/site-directory');
        for (let i = 0; i < 5; i++) expect((await resolveListing('memoria', 'una')).outcome).toBe('unavailable');
        expect(calls).toHaveLength(1);
        broken = false;
        now += 31_000;
        expect((await resolveListing('memoria', 'una')).outcome).toBe('resolved');
      });
    } finally {
      Date.now = realNow;
    }
  });

  test('the directory fails alone: its pages are 503, the home and the blog are not', async () => {
    failing = 503;
    try {
      for (const path of ['/clinicas/', '/clinicas/jalisco/', FICHA, '/clinicas/?q=dental']) {
        const r = await get(path, 'cae');
        expect(r.status, path).toBe(503);
        expect(r.headers['retry-after'], path).toBe('30');
        expect(r.body, path).toContain('data-preset="editorial-blog"');
      }
      expect((await get('/', 'cae')).body).toContain('data-home-directory');
      expect((await get('/blog/', 'cae')).status).toBe(200);
      expect((await get('/sitemap-index.xml', 'cae')).body).toContain('/sitemap-d-1.xml');
    } finally {
      failing = null;
    }
  });

  test('§10 · one read per key at a time, kept 60 s, gone within 2 minutes of being hidden', async () => {
    const { resolveListing, resolveListings, __testing } = await import('../src/lib/site-directory');
    const realFetch = globalThis.fetch;
    const realNow = Date.now;
    let now = realNow();
    let calls = 0;
    let gone = false;
    Date.now = () => now;
    globalThis.fetch = (async () => {
      calls += 1;
      await new Promise((r) => setTimeout(r, 5));
      return gone
        ? new Response(JSON.stringify({ data: { code: 'site_listing_not_found' } }), { status: 404 })
        : new Response(JSON.stringify({ data: { listing: completeListing('una', 'Una'), nearby: [] } }));
    }) as typeof fetch;
    try {
      __testing.reset();
      const all = await Promise.all(Array.from({ length: 30 }, () => resolveListing('reloj', 'una')));
      expect(all.every((r) => r.outcome === 'resolved')).toBe(true);
      expect(calls).toBe(1);
      now += 59_000;
      await resolveListing('reloj', 'una');
      expect(calls).toBe(1);
      // Hidden now: the next reader still gets the copy, and that visit drops it.
      gone = true;
      now += 30_000;
      expect((await resolveListing('reloj', 'una')).outcome).toBe('resolved');
      await new Promise((r) => setTimeout(r, 30));
      expect((await resolveListing('reloj', 'una')).outcome).toBe('absent');
      // And with nobody visiting in between, two minutes are the limit.
      gone = false;
      now += 60_000;
      expect((await resolveListing('reloj', 'una')).outcome).toBe('resolved');
      gone = true;
      now += 121_000;
      expect((await resolveListing('reloj', 'una')).outcome).toBe('absent');
      // Two sites, one key each.
      gone = false;
      expect((await resolveListing('otro-reloj', 'una')).outcome).toBe('resolved');
      // Room for 2,000 copies, and never more.
      __testing.reset();
      for (let i = 0; i < 2_100; i++) __testing.cache.store(`k:${i}`, {}, now);
      expect(__testing.cache.stats().positive).toBe(2_000);
      expect((await resolveListings('reloj', { page: 1 })).outcome).toBe('unavailable');
    } finally {
      globalThis.fetch = realFetch;
      Date.now = realNow;
      __testing.reset();
    }
  });
});

test.describe('reports', () => {
  const FORM = 'kind=claim&message=Este%20negocio%20es%20m%C3%ADo&email=duena%40example.com';
  const JSON_SAME = { accept: 'application/json', 'sec-fetch-site': 'same-origin' };

  test('SCM-08 CA-1 · received only after the Core accepted it, the same the second time', async () => {
    main.reports!.length = 0;
    for (let i = 0; i < 2; i++) {
      const r = await post(FICHA, 'salud', FORM, JSON_SAME);
      expect(r.status).toBe(202);
      expect(JSON.parse(r.body)).toEqual({ ok: true, outcome: 'ok' });
    }
    expect(main.reports).toEqual(Array(2).fill({ listing: 'sonrisa-norte', kind: 'claim', message: 'Este negocio es mío', email: 'duena@example.com' }));
    expect(stack.log()).not.toContain('duena@example.com');
  });

  test('refusals: too many, too short, from another site', async () => {
    main.reports!.length = 0;
    reportStatus = 429;
    try {
      const r = await post(FICHA, 'salud', FORM, JSON_SAME);
      expect(r.status).toBe(429);
      expect(JSON.parse(r.body).outcome).toBe('limit');
    } finally {
      reportStatus = null;
    }
    expect((await post(FICHA, 'salud', 'kind=data&message=%20%20a', JSON_SAME)).status).toBe(422);
    expect([400, 403]).toContain((await post(FICHA, 'salud', FORM, { ...JSON_SAME, 'sec-fetch-site': 'cross-site', origin: 'https://evil.example' })).status);
    expect(main.reports).toEqual([]);
  });

  test('E2E · a reader whose browser sends no Sec-Fetch-Site (plain http, older browsers) is heard', async () => {
    // Behind the proxy the adapter builds `request.url` on localhost; the reader's Origin is
    // the site's own host. Measured on the bench: 403 «Cross-site POST form submissions…».
    main.reports!.length = 0;
    const json = JSON.stringify({ kind: 'claim', message: 'Este negocio es mío', email: 'duena@example.com' });
    const own = { accept: 'application/json', 'content-type': 'application/json', origin: 'http://salud.localhost' };
    expect((await post(FICHA, 'salud', json, own)).status).toBe(202);
    expect(main.reports).toEqual([{ listing: 'sonrisa-norte', kind: 'claim', message: 'Este negocio es mío', email: 'duena@example.com' }]);
    // Another site's page, same body, no Sec-Fetch-Site: still refused, and the Core never hears.
    expect([400, 403]).toContain((await post(FICHA, 'salud', json, { ...own, origin: 'https://evil.example' })).status);
    expect((await post(FICHA, 'salud', json, { accept: 'application/json', 'content-type': 'application/json' })).status).toBe(400);
    expect(main.reports!.length).toBe(1);
  });

  test('the handler refuses another origin by itself, before the Core hears of it', async () => {
    // The framework answers 403 first on the served site, so this barrier is measured alone.
    const { handleReportPost } = await import('../src/lib/listing-report');
    const realFetch = globalThis.fetch;
    let calls = 0;
    globalThis.fetch = (async () => { calls += 1; return new Response('{}', { status: 202 }); }) as typeof fetch;
    const send = (site: string) =>
      handleReportPost({
        request: new Request('https://salud.localhost/x/', { method: 'POST', body: new URLSearchParams(FORM), headers: { accept: 'application/json', 'sec-fetch-site': site } }),
        locals: { tenant: { slug: 'salud' } },
      } as never, 'sonrisa-norte', FICHA);
    try {
      expect((await send('cross-site')).status).toBe(400);
      expect(calls).toBe(0);
      expect((await send('same-origin')).status).toBe(202);
      expect(calls).toBe(1);
    } finally {
      globalThis.fetch = realFetch;
    }
  });

  test('ALTO-1 · a flood of reports is refused here: at most 30 a minute and site reach the Core', async () => {
    const { handleReportPost, __testing } = await import('../src/lib/listing-report');
    const send = (site: string) =>
      handleReportPost({
        request: new Request('https://x.localhost/x/', { method: 'POST', body: new URLSearchParams(FORM), headers: JSON_SAME }),
        locals: { tenant: { slug: site } },
      } as never, 'sonrisa-norte', FICHA).then((r) => r.status);
    __testing.reset();
    try {
      await withCore(() => new Response('{}', { status: 202 }), async (calls) => {
        const statuses = await Promise.all(Array.from({ length: 100 }, () => send('inundado')));
        expect(statuses.filter((x) => x === 202)).toHaveLength(30);
        expect(statuses.filter((x) => x === 429)).toHaveLength(70);
        expect(calls).toHaveLength(30);
        expect(await send('tranquilo')).toBe(202);
      });
    } finally {
      __testing.reset();
    }
  });

  test('without JavaScript it comes back to the listing with the outcome', async () => {
    const r = await post(FICHA, 'salud', FORM, { 'sec-fetch-site': 'same-origin', referer: 'https://evil.example/' });
    expect(r.status).toBe(303);
    expect(r.headers.location).toBe(`${FICHA}#reportar`);
    const cookie = String(r.headers['set-cookie']).split(';')[0];
    const back = await getWithHost(`${stack.baseUrl}${FICHA}`, 'salud.localhost', { cookie });
    expect(back.body).toMatch(/data-state="ok">Listo\. Recibimos tu mensaje/);
  });

  test('with JavaScript it answers in place', async () => {
    // `*.localhost` is a secure context, so Chromium sends `Sec-Fetch-Site` here; the reader whose
    // browser does not is covered request by request in the test above (E2E bench, 2026-12-20).
    const browser = await chromium.launch({ args: ['--host-resolver-rules=MAP *.localhost 127.0.0.1'] });
    try {
      const page = await (await browser.newContext()).newPage();
      await page.goto(`http://salud.localhost:${stack.port}${FICHA}`);
      await page.getByLabel('Este negocio es mío').check();
      await page.getByLabel('Cuéntanos qué hay que corregir').fill('Soy la dueña, el teléfono cambió.');
      await page.getByRole('button', { name: 'Enviar' }).click();
      await expect(page.locator('[data-report-status]')).toHaveText('Listo. Recibimos tu mensaje y lo vamos a revisar.');
      reportStatus = 429;
      await page.getByLabel('Cuéntanos qué hay que corregir').fill('Otra vez.');
      await page.getByRole('button', { name: 'Enviar' }).click();
      await expect(page.locator('[data-report-status]')).toContainText('Inténtalo de nuevo más tarde');
    } finally {
      reportStatus = null;
      await browser.close();
    }
  });
});

test.describe('asking for a listing', () => {
  const ADD = '/clinicas/agregar/';
  const ASKED = { name: 'Clínica Nueva', state: 'Jalisco', city: 'Tonalá', category: 'dentales', phone: '33 1234 5678', website: 'www.nueva.mx', email: 'duena@example.com' };
  const JSON_OWN = { accept: 'application/json', 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' };
  test.beforeEach(() => { main.requests = []; });

  test('the page is reached from the directory and its lists, and is not indexed', async () => {
    for (const from of ['/clinicas/', '/clinicas/jalisco/', '/clinicas/?q=zzzzzz']) {
      expect((await getWithHost(`${stack.baseUrl}${from}`, 'salud.localhost')).body, from).toContain(`href="${ADD}"`);
    }
    const page = await getWithHost(`${stack.baseUrl}${ADD}`, 'salud.localhost');
    expect(page.status).toBe(200);
    expect(page.body).toMatch(/<h1[^>]*>Agrega tu clínica<\/h1>/);
    expect(page.body).toMatch(/name="robots" content="noindex, ?follow"/);
    // The other language's word is a state nobody has.
    expect((await getWithHost(`${stack.baseUrl}/clinicas/add/`, 'salud.localhost')).status).toBe(404);
  });

  test('received only after the Core accepted it, with no e-mail in the log', async () => {
    const r = await post(ADD, 'salud', JSON.stringify({ ...ASKED, address: '  ', otro: 'x' }), JSON_OWN);
    expect([r.status, JSON.parse(r.body)]).toEqual([202, { ok: true, outcome: 'ok' }]);
    expect(main.requests).toEqual([ASKED]);
    expect(stack.log()).not.toContain('duena@example.com');
  });

  test('refusals never reach the owner: incomplete, a program, another site, too many', async () => {
    expect((await post(ADD, 'salud', JSON.stringify({ ...ASKED, email: '' }), JSON_OWN)).status).toBe(422);
    expect((await post(ADD, 'salud', JSON.stringify({ ...ASKED, category: 'inventada' }), JSON_OWN)).status).toBe(422);
    expect((await post(ADD, 'salud', JSON.stringify({ ...ASKED, company_fax: '1' }), JSON_OWN)).status).toBe(202);
    expect([400, 403]).toContain((await post(ADD, 'salud', JSON.stringify(ASKED), { ...JSON_OWN, 'sec-fetch-site': 'cross-site', origin: 'https://evil.example' })).status);
    reportStatus = 429;
    try {
      expect(JSON.parse((await post(ADD, 'salud', JSON.stringify(ASKED), JSON_OWN)).body).outcome).toBe('limit');
    } finally {
      reportStatus = null;
    }
    expect(main.requests).toEqual([]);
  });

  test('without JavaScript it comes back to the page with the outcome', async () => {
    const r = await post(ADD, 'salud', new URLSearchParams(ASKED).toString(), { 'sec-fetch-site': 'same-origin' });
    expect([r.status, r.headers.location]).toEqual([303, `${ADD}#solicitud`]);
    const cookie = String(r.headers['set-cookie']).split(';')[0];
    expect((await getWithHost(`${stack.baseUrl}${ADD}`, 'salud.localhost', { cookie })).body).toMatch(/data-state="ok">Listo\. Recibimos tu solicitud/);
  });

  test('the answer stays on screen when it arrives while the page is still gliding elsewhere', async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: 375, height: 740 } });
    await page.addInitScript(() => {
      const send = window.fetch;
      window.fetch = async (...args) => {
        const response = await send(...args);
        // The button sits right above the answer, which has no box until it has text.
        document.querySelector('form[data-report] button')!.scrollIntoView({ block: 'center', behavior: 'instant' });
        const from = window.scrollY;
        window.scrollTo({ top: 0, behavior: 'smooth' });
        while (window.scrollY === from) await new Promise(requestAnimationFrame);
        return response;
      };
    });
    await page.goto('http://salud.localhost:' + stack.port + ADD);
    for (const field of ['name', 'state', 'city', 'email'] as const) await page.locator('#add-' + field).fill(ASKED[field]);
    await page.getByRole('button', { name: 'Enviar solicitud' }).press('Enter');
    const result = page.locator('[data-report-status]');
    await expect(result).toBeFocused();
    // Look once the page has stopped: the same position for 20 frames in a row.
    await page.evaluate(async () => {
      for (let still = 0, last = window.scrollY; still < 20; last = window.scrollY) {
        await new Promise(requestAnimationFrame);
        still = window.scrollY === last ? still + 1 : 0;
      }
    });
    await expect(result).toBeInViewport({ timeout: 1 });
    await page.close();
  });

  for (const javaScriptEnabled of [true, false]) {
    test('keyboard validation and request result focus with JavaScript ' + javaScriptEnabled, async ({ browser }) => {
      const page = await browser.newPage({ javaScriptEnabled, viewport: { width: 375, height: 740 } });
      await page.goto('http://salud.localhost:' + stack.port + ADD);
      const submit = page.getByRole('button', { name: 'Enviar solicitud' });
      await submit.press('Enter');
      await expect(page.locator('#add-name')).toBeFocused();
      for (const field of ['name', 'state', 'city'] as const) await page.locator('#add-' + field).fill(ASKED[field]);
      const email = page.locator('#add-email');
      await email.fill('invalid@localhost');
      expect.soft(await email.evaluate((input: HTMLInputElement) => input.checkValidity())).toBe(false);
      await email.fill('invalid');
      await submit.press('Enter');
      await expect(email).toBeFocused();
      await email.fill(ASKED.email);
      const website = page.locator('#add-website');
      await website.fill('https://entrada.example/acerca?ref=1#datos');
      expect(await website.evaluate((input: HTMLInputElement) => input.checkValidity())).toBe(true);
      await website.fill('javascript:alert(1)');
      await submit.press('Enter');
      await expect(website).toBeFocused();
      expect(main.requests).toEqual([]);
      await website.fill(ASKED.website);
      await submit.press('Enter');
      const result = page.locator('[data-report-status]');
      await expect(result).toHaveText('Listo. Recibimos tu solicitud y la vamos a revisar.');
      await expect(result).toHaveAttribute('role', 'status');
      await expect(result).toBeFocused();
      await expect(result).toBeInViewport();
      expect(main.requests).toHaveLength(1);
      reportStatus = 429;
      try {
        for (const field of ['name', 'state', 'city', 'email'] as const) await page.locator('#add-' + field).fill(ASKED[field]);
        await submit.press('Enter');
        await expect(result).toHaveAttribute('data-state', 'limit');
        await expect(result).toBeFocused();
        await expect(result).toBeInViewport();
        expect(main.requests).toHaveLength(1);
      } finally {
        reportStatus = null;
      }
      await page.close();
    });
  }

  test('in a browser: filled, sent and confirmed in place, with nothing cut on a phone', async () => {
    const browser = await chromium.launch({ args: ['--host-resolver-rules=MAP *.localhost 127.0.0.1'] });
    try {
      const page = await (await browser.newContext({ viewport: { width: 360, height: 780 } })).newPage();
      await page.goto(`http://salud.localhost:${stack.port}${ADD}`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
      await page.getByLabel('Nombre *').fill(ASKED.name);
      await page.getByLabel('Estado *').fill(ASKED.state);
      await page.getByLabel('Ciudad *').fill(ASKED.city);
      await page.getByLabel('Categoría').selectOption(ASKED.category);
      await page.getByLabel('Tu correo *').fill(ASKED.email);
      await page.getByRole('button', { name: 'Enviar solicitud' }).click();
      await expect(page.locator('[data-report-status]')).toHaveText('Listo. Recibimos tu solicitud y la vamos a revisar.');
      await expect(page.locator('[data-report-status]')).toBeFocused();
      expect(main.requests).toHaveLength(1);
    } finally {
      await browser.close();
    }
  });
});

test('opening hours: equal neighbours share a row, unknown days are not called closed', () => {
  const block = (days: string[], opens: string, closes: string) => ({ label: null, days: days as never, opens, closes, allDay: false });
  const [table] = hoursTables([block(['mon', 'tue', 'thu'], '09:00', '18:00'), block(['sat'], '22:00', '03:00')]);
  expect(table.rows.map((r) => [r.from, r.to, r.spans.length])).toEqual([['mon', 'tue', 1], ['wed', 'wed', 0], ['thu', 'thu', 1], ['fri', 'fri', 0], ['sat', 'sat', 1], ['sun', 'sun', 0]]);
  expect(hoursTables([])).toEqual([]);
  expect(readablePhone('+50212345678')).toBe('+502 1234 5678');
  expect(readablePhone('+4915112345678')).toBe('+4915112345678');
});
