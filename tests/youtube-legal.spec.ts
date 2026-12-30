import { expect, test } from '@playwright/test';
import { servedHtml } from './helpers/served';

/**
 * youtube-videos-y-shorts T-31 (YVS-05 CA-8): the privacy policy and the terms
 * say how YouTube is used, link to Google and say how to revoke, in both
 * languages. Measured on the served HTML.
 */
const REVOKE = 'https://security.google.com/settings/security/permissions';

const privacyLinks = [
  'https://policies.google.com/privacy',
  'https://developers.google.com/terms/api-services-user-data-policy',
  'https://www.youtube.com/t/terms',
  REVOKE,
];

for (const [route, heading, facts] of [
  [
    '/privacy/',
    'Information from YouTube channels you connect',
    ['YouTube API Services', 'Limited Use', 'kept for 30 days', 'up to 16 months', 'within 7 days'],
  ],
  [
    '/es/privacidad/',
    'Información de los canales de YouTube que conectas',
    ['YouTube API Services', 'uso limitado', 'se conservan 30 días', 'hasta 16 meses', 'dentro de los 7 días'],
  ],
] as const) {
  test(`${route} explains YouTube, links to Google and says how to revoke`, async () => {
    const html = await servedHtml(route);
    expect(html).toContain(heading);
    for (const fact of facts) expect(html).toContain(fact);
    for (const href of privacyLinks) expect(html).toContain(`href="${href}"`);
  });
}

for (const [route, sentence] of [
  ['/terms/', 'By using this feature you agree to the'],
  ['/es/terminos/', 'Al usar esta función aceptas los'],
] as const) {
  test(`${route} binds the person to the YouTube terms`, async () => {
    const html = await servedHtml(route);
    expect(html).toContain(sentence);
    expect(html).toContain('href="https://www.youtube.com/t/terms"');
  });
}
