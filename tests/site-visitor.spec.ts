import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

import {
  configuredTrustedCidrs,
  resolveVisitor,
  signVisitor,
  visitorHeaders,
  withVisitor,
} from '../src/lib/site-visitor';

/**
 * api#1294 — the visitor this server signs for when it calls the Core's blog.
 *
 * The chain is browser → Cloudflare → front door → container nginx → Node, each
 * hop of ours APPENDING who connected to it. So the forwarded header Node sees
 * ends in `<visitor>, <edge>, <front door>` and anything to the left of the
 * visitor is whatever the browser wrote. These cases pin that the walk returns
 * the visitor and never the forged part.
 */

const FRONT_DOOR = ['185.125.168.236/32'];
const EDGE = '172.70.1.2'; // inside 172.64.0.0/13
const DOOR = '185.125.168.236';
const SECRET = 'k'.repeat(32);

test.describe('resolveVisitor', () => {
  test('takes the address before the edge and our hops', () => {
    expect(resolveVisitor(`203.0.113.7, ${EDGE}, ${DOOR}`, FRONT_DOOR)).toBe('203.0.113.7');
  });

  test('ignores what the browser wrote to the left', () => {
    expect(resolveVisitor(`1.2.3.4, 203.0.113.7, ${EDGE}, ${DOOR}`, FRONT_DOOR)).toBe('203.0.113.7');
  });

  test('a forged edge address in front of the real visitor is not believed', () => {
    // The browser claims to be an edge: only ONE edge is skipped, the real one.
    expect(resolveVisitor(`${EDGE}, 203.0.113.7, ${EDGE}, ${DOOR}`, FRONT_DOOR)).toBe('203.0.113.7');
  });

  test('the docker bridge and loopback are our hops too', () => {
    expect(resolveVisitor(`203.0.113.7, ${EDGE}, ${DOOR}, 172.18.0.1`, FRONT_DOOR)).toBe('203.0.113.7');
  });

  test('without the front door configured, the front door is the visitor (coarse, never forged)', () => {
    expect(resolveVisitor(`1.2.3.4, 203.0.113.7, ${EDGE}, ${DOOR}`, [])).toBe(DOOR);
  });

  test('ipv6 visitors and ports/brackets parse', () => {
    expect(resolveVisitor(`[2001:db8::5]:443, 2606:4700::1, ${DOOR}`, FRONT_DOOR)).toBe('2001:db8::5');
  });

  test('nothing usable ⇒ null, never a guess', () => {
    expect(resolveVisitor(null, FRONT_DOOR)).toBeNull();
    expect(resolveVisitor('', FRONT_DOOR)).toBeNull();
    expect(resolveVisitor(`no-es-ip, ${DOOR}`, FRONT_DOOR)).toBeNull();
    expect(resolveVisitor(`${DOOR}`, FRONT_DOOR)).toBeNull();
  });
});

test('SITE_TRUSTED_PROXY_CIDRS: JSON or commas, too broad is dropped', () => {
  expect(configuredTrustedCidrs('["185.125.168.236/32"]')).toEqual(['185.125.168.236/32']);
  expect(configuredTrustedCidrs('185.125.168.236/32, 10.1.0.0/16')).toEqual(['185.125.168.236/32', '10.1.0.0/16']);
  expect(configuredTrustedCidrs('0.0.0.0/0,::/0,1.0.0.0/8')).toEqual([]);
  expect(configuredTrustedCidrs('')).toEqual([]);
  expect(configuredTrustedCidrs('[broken')).toEqual([]);
});

test('the wire vector is the Core’s (tests/unit/core/test_site_visitor.py)', () => {
  expect(signVisitor(SECRET, 'post', '/api/v1/sites/peptidos/blog/newsletter', '1800000000', '203.0.113.7')).toBe(
    '3c1106dd8056cc2a76ab90035c16959cb28879f850040df9c0e0e1d8192e90e0',
  );
});

test.describe('visitorHeaders', () => {
  const URL_ = 'https://api.example/api/v1/sites/peptidos/blog/newsletter';
  const withSecret = <T>(value: string | undefined, body: () => T): T => {
    const before = process.env.SITE_VISITOR_SIGNING_SECRET;
    if (value === undefined) delete process.env.SITE_VISITOR_SIGNING_SECRET;
    else process.env.SITE_VISITOR_SIGNING_SECRET = value;
    try {
      return body();
    } finally {
      if (before === undefined) delete process.env.SITE_VISITOR_SIGNING_SECRET;
      else process.env.SITE_VISITOR_SIGNING_SECRET = before;
    }
  };

  test('signs method, path, second and visitor of THIS request', () => {
    const h = withSecret(SECRET, () => withVisitor('203.0.113.7', () => visitorHeaders('POST', URL_, 1_800_000_000_999)));
    expect(h).toEqual({
      'x-site-visitor-ip': '203.0.113.7',
      'x-site-visitor-timestamp': '1800000000',
      'x-site-visitor-signature': '3c1106dd8056cc2a76ab90035c16959cb28879f850040df9c0e0e1d8192e90e0',
    });
  });

  test('no secret, a short secret or no visitor ⇒ nothing declared (the Core counts as before)', () => {
    expect(withSecret(undefined, () => withVisitor('203.0.113.7', () => visitorHeaders('POST', URL_)))).toEqual({});
    expect(withSecret('corto', () => withVisitor('203.0.113.7', () => visitorHeaders('POST', URL_)))).toEqual({});
    expect(withSecret(SECRET, () => withVisitor(null, () => visitorHeaders('POST', URL_)))).toEqual({});
    expect(withSecret(SECRET, () => visitorHeaders('POST', URL_))).toEqual({});
  });

  test('two concurrent requests keep their own visitor', async () => {
    process.env.SITE_VISITOR_SIGNING_SECRET = SECRET;
    try {
      const seen = await Promise.all([
        withVisitor('203.0.113.1', async () => {
          await new Promise((r) => setTimeout(r, 5));
          return visitorHeaders('GET', URL_)['x-site-visitor-ip'];
        }),
        withVisitor('203.0.113.2', async () => visitorHeaders('GET', URL_)['x-site-visitor-ip']),
      ]);
      expect(seen).toEqual(['203.0.113.1', '203.0.113.2']);
    } finally {
      delete process.env.SITE_VISITOR_SIGNING_SECRET;
    }
  });
});

test('both Core calls carry the visitor and the deploy wires the secret', () => {
  expect(readFileSync('src/lib/site-blog.ts', 'utf-8')).toContain("visitorHeaders('GET', url)");
  expect(readFileSync('src/lib/editorial-page.ts', 'utf-8')).toContain("visitorHeaders('POST', endpoint)");
  expect(readFileSync('src/middleware.ts', 'utf-8')).toMatch(/withVisitor\(visitorFromHeaders\(context\.request\.headers\)/);
  const workflow = readFileSync('.github/workflows/prod.yml', 'utf-8');
  expect(workflow).toContain('SITE_VISITOR_SIGNING_SECRET: ${{ secrets.SITE_VISITOR_SIGNING_SECRET }}');
  expect(workflow).toMatch(/envs: [^\n]*SITE_VISITOR_SIGNING_SECRET/);
  expect(workflow).toContain('echo "SITE_VISITOR_SIGNING_SECRET=${SITE_VISITOR_SIGNING_SECRET}"');
  const compose = readFileSync('docker-compose.prod.yml', 'utf-8');
  expect(compose).toContain('SITE_VISITOR_SIGNING_SECRET: "${SITE_VISITOR_SIGNING_SECRET:-}"');
  expect(compose).toContain(`SITE_TRUSTED_PROXY_CIDRS: '["185.125.168.236/32"]'`);
});
