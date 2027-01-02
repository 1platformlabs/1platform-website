import { expect, test } from '@playwright/test';
import { servedHtml } from './helpers/served';

/**
 * Network reviews check that the site names the registered company behind the
 * brand. Each legal page says it in its opening and again under contact.
 */
for (const [route, operator, contact] of [
  ['/privacy/', 'operated by AdClicker S.A.', 'Company:'],
  ['/terms/', 'operated by AdClicker S.A.', 'Company:'],
  ['/es/privacidad/', 'operado por AdClicker S.A.', 'Empresa:'],
  ['/es/terminos/', 'operado por AdClicker S.A.', 'Empresa:'],
] as const) {
  test(`${route} names the registered company that operates One Platform`, async () => {
    const html = await servedHtml(route);
    const opening = html.indexOf(operator);
    expect(opening).toBeGreaterThan(-1);
    expect(opening).toBeLessThan(html.indexOf('<h2', opening));
    expect(html).toContain(`<strong>${contact}</strong> AdClicker S.A. (1Platform Labs)`);
  });
}
