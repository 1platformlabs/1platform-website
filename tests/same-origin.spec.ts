/**
 * The cross-site barrier for form posts, measured on the BUILT server with hosts that are
 * not `*.localhost` (website#225): there Chromium treats the origin as trustworthy and
 * sends `Sec-Fetch-Site`, so the suite never saw a reader without it refused with a 403.
 */
import { request as httpRequest } from 'node:http';
import { chromium, expect, test } from '@playwright/test';
import { isCrossSiteForm, sameOrigin } from '../src/lib/same-origin';
import { loadEditorialFixture, startFakeSiteStack, type FakeSite, type FakeSiteStack } from './helpers/fake-site-api';

const [, cuaderno] = loadEditorialFixture();
const HOST = 'boletin.example';
const owned: FakeSite = {
  tenant: { ...cuaderno.manifest, slug: 'boletin-demo', domain: HOST },
  pages: new Map((cuaderno.manifest.locales as string[]).map((l) => [l, [{ route: '@common', locale: l, blocks: { 'editorial.site': 'boletin-demo' } }]])),
  blog: { editorial: cuaderno.editorial, posts: cuaderno.posts },
} as FakeSite;

let stack: FakeSiteStack;
test.beforeAll(async () => {
  stack = await startFakeSiteStack([owned], { host: HOST, path: '/' });
});
test.afterAll(async () => stack?.stop());

const FORM = 'intent=newsletter&email=lectora%40example.com&consent=true';

function post(headers: Record<string, string>) {
  return new Promise<number>((resolve, reject) => {
    const req = httpRequest(
      { hostname: '127.0.0.1', port: stack.port, path: '/blog/', method: 'POST', headers: { host: HOST, connection: 'close', 'content-type': 'application/x-www-form-urlencoded', ...headers } },
      (res) => {
        res.resume();
        res.on('end', () => resolve(res.statusCode ?? 0));
      },
    );
    req.on('error', reject);
    req.end(FORM);
  });
}

test('the site’s own origin is heard without Sec-Fetch-Site', async () => {
  owned.blog!.captured = [];
  expect(await post({ origin: `http://${HOST}` })).toBe(303);
  // Behind the edge the reader is on https while the origin speaks http.
  expect(await post({ origin: `https://${HOST}` })).toBe(303);
  expect(owned.blog!.captured).toHaveLength(2);
});

test('another origin is refused, whatever X-Forwarded-Host claims', async () => {
  owned.blog!.captured = [];
  expect(await post({ origin: 'https://evil.example' })).toBe(403);
  expect(await post({ origin: 'https://evil.example', 'x-forwarded-host': 'evil.example' })).toBe(403);
  expect(await post({ origin: 'null' })).toBe(403);
  expect(await post({ origin: `http://${HOST}`, 'sec-fetch-site': 'cross-site' })).toBe(403);
  expect(await post({ origin: `http://${HOST}`, 'sec-fetch-site': 'same-site' })).toBe(403);
  expect(owned.blog!.captured).toEqual([]);
});

test('the gate examines what Astro’s own check examined', () => {
  const req = (method: string, headers: Record<string, string>) =>
    new Request('http://localhost/', { method, headers: { host: HOST, ...headers } });
  const foreign = { origin: 'https://evil.example' };
  for (const method of ['GET', 'HEAD', 'OPTIONS']) expect(isCrossSiteForm(req(method, foreign))).toBe(false);
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) expect(isCrossSiteForm(req(method, foreign))).toBe(true);
  for (const type of ['multipart/form-data; boundary=x', 'Text/Plain']) {
    expect(isCrossSiteForm(req('POST', { ...foreign, 'content-type': type }))).toBe(true);
  }
  expect(isCrossSiteForm(req('POST', { ...foreign, 'content-type': 'application/json' }))).toBe(false);
  // Neither header: the framework let it through, the handlers do not.
  expect(isCrossSiteForm(req('POST', {}))).toBe(false);
  expect(sameOrigin(req('POST', {}))).toBe(false);
  expect(sameOrigin(req('POST', { 'x-forwarded-host': 'evil.example', ...foreign }))).toBe(false);
});

test('a reader without JavaScript on plain http subscribes to the newsletter', async () => {
  owned.blog!.captured = [];
  const browser = await chromium.launch({ args: [`--host-resolver-rules=MAP ${HOST} 127.0.0.1`] });
  try {
    const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
    await page.goto(`http://${HOST}:${stack.port}/`);
    const form = page.locator('form', { has: page.locator('input[name="intent"][value="newsletter"]') }).first();
    await form.locator('input[type="email"]').fill('lectora@example.com');
    // Keyboard, not check()/click(): their «stable» wait needs animation frames, which a
    // page with JavaScript off never gets.
    await form.locator('input[type="checkbox"]').press('Space');
    const sent = page.waitForResponse((r) => r.request().method() === 'POST');
    await form.locator('button[type="submit"]').press('Enter');
    const response = await sent;
    expect((await response.request().allHeaders())['sec-fetch-site']).toBeUndefined();
    expect(response.status()).toBe(303);
    expect(owned.blog!.captured).toHaveLength(1);
  } finally {
    await browser.close();
  }
});
