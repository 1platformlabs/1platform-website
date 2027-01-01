import { expect, test } from '@playwright/test';
import { servedHtml } from './helpers/served';

/**
 * The network's app review asks the policy to name the app and say who "we" is
 * in its opening, before the first section. Measured on the served HTML.
 */
for (const [route, controller, firstSection, heading] of [
  [
    '/privacy/',
    'refer to 1Platform Labs',
    '1. Information We Collect',
    'Information from TikTok accounts you connect',
  ],
  [
    '/es/privacidad/',
    'se refieren a 1Platform Labs',
    '1. Información que recopilamos',
    'Información de las cuentas de TikTok que conectas',
  ],
] as const) {
  test(`${route} opens by saying who operates One Platform`, async () => {
    const html = await servedHtml(route);
    const at = html.indexOf(controller);
    expect(at).toBeGreaterThan(-1);
    expect(at).toBeLessThan(html.indexOf(firstSection));
  });

  test(`${route} explains the TikTok connection`, async () => {
    const html = await servedHtml(route);
    expect(html).toContain(heading);
    expect(html).toContain('href="https://www.tiktok.com/legal/page/row/privacy-policy/en"');
  });
}
