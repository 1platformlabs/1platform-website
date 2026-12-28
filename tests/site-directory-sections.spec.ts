/** The optional parts each site switches on in its directory: open now, quick answers, distance. */
import { expect, test } from '@playwright/test';
import { readableDistance, readablePhone } from '../src/lib/directory-view';
import { openState } from '../src/lib/open-now';
import { completeListing, directory } from './helpers/directory-fixture';
import { startFakeSiteStack, type FakeSiteStack } from './helpers/fake-site-api';
import { getWithHost } from './helpers/http-host';
import { moduleSite } from './helpers/module-sites';

const LIST = '/clinicas/jalisco/guadalajara/';
const ALWAYS = { label: null, days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], opens: null, closes: null, all_day: true };
// Every day, and only for its first minute: at noon it is closed.
const CLOSED = { ...ALWAYS, opens: '00:00', closes: '00:01', all_day: false };
const parts = (sections?: string[]) => directory([
  completeListing('uno', 'Uno', { hours: [ALWAYS], timezone: 'America/Tijuana', distance_m: 1240 }),
  completeListing('dos', 'Dos', { hours: [CLOSED], timezone: 'America/Tijuana', distance_m: 340 }),
  completeListing('tres', 'Tres', { hours: [ALWAYS], timezone: null }),
], { sections });
const answers = () => ({ layout: { card_style: 'border', home_sections: ['directory'], structure: 'answers' } });

const COMPARED = {
  total: 6, with_hours: 5, saturday: 4, sunday: 0, early: 1, late: 0, whatsapp: 3,
  fields: [{ key: 'seguros', label: 'Seguros aceptados', values: [{ name: 'Aseguradora <Uno>', count: 4 }] }, { key: 'estacionamiento', label: 'Estacionamiento', values: [{ name: null, count: 2 }] }],
  checked_from: '2026-12-10', checked_to: '2026-12-12',
};
const six = (indexable: boolean) => directory(
  Array.from({ length: 6 }, (_, i) => completeListing(`c-${i}`, `C ${i}`)), { compare: () => ({ indexable, comparison: COMPARED }) });

let stack: FakeSiteStack;
test.beforeAll(async () => {
  stack = await startFakeSiteStack([
    moduleSite({ slug: 'partes', modules: { blocks: answers, directory: parts(['open_now', 'quick_answers', 'distance', 'algo-nuevo']) } }),
    moduleSite({ slug: 'partes-revista', modules: { directory: parts(['open_now']) } }),
    moduleSite({ slug: 'compara', modules: { blocks: answers, directory: six(true) } }),
    moduleSite({ slug: 'repetida', modules: { directory: six(false) } }),
    moduleSite({ slug: 'sin-partes', modules: { blocks: answers, directory: parts() } }),
  ], { host: 'partes.localhost', path: '/' });
});
test.afterAll(async () => stack?.stop());
const get = async (site: string, path: string) => (await getWithHost(`${stack.baseUrl}${path}`, `${site}.localhost`)).body;
const at = (site: string, path: string) => `${stack.baseUrl.replace(/\/\/[^:/]+/, `//${site}.localhost`)}${path}`;

test('open now: by the clock of the place, and nothing when it is not known', () => {
  const span = (days: string[], opens: string, closes: string, label: string | null = null) => ({ label, days: days as never, opens, closes, allDay: false });
  const week = ['mon', 'tue', 'wed', 'thu', 'fri'];
  const monday = new Date('2026-12-28T17:30:00Z'); // 11:30 in Mexico City, 09:30 in Tijuana
  const hours = [span(week, '10:00', '14:00')];
  expect(openState(hours, 'America/Mexico_City', monday)).toBe('open');
  expect(openState(hours, 'America/Tijuana', monday)).toBe('closed');
  expect(openState(hours, null, monday)).toBeNull();
  expect(openState(hours, 'Marte/Olimpo', monday)).toBeNull();
  // Sunday has no hours published: unknown, not closed.
  expect(openState(hours, 'America/Mexico_City', new Date('2026-12-27T17:30:00Z'))).toBeNull();
  // Only emergencies: it does not say the place is open.
  expect(openState([span(week, '00:00', '23:59', 'Urgencias')], 'America/Mexico_City', monday)).toBeNull();
  // One in the morning of Saturday is still Friday's night.
  const late = [span(['fri'], '20:00', '02:00')];
  expect(openState(late, 'America/Mexico_City', new Date('2027-01-02T07:00:00Z'))).toBe('open');
  expect(openState(late, 'America/Mexico_City', new Date('2027-01-02T09:00:00Z'))).toBeNull();
  // It closes at the minute it says.
  expect(openState(hours, 'America/Mexico_City', new Date('2026-12-28T20:00:00Z'))).toBe('closed');
});

test('distances and Mexican phones read as people write them', () => {
  expect([340, 1240, 12_000].map((m) => readableDistance(m))).toEqual(['350 m', '1.2 km', '12 km']);
  expect(['+523312345678', '+525512345678', '+526861234567', '+524421234567'].map(readablePhone)).toEqual([
    '+52 33 1234 5678', '+52 55 1234 5678', '+52 686 123 4567', '+52 442 123 4567',
  ]);
});

test('a list keeps only what is open, and says how many', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-28T20:00:00Z'));
  for (const [site, path] of [['partes', LIST], ['partes', '/clinicas/?q=dentales'], ['partes-revista', LIST]]) {
    await page.goto(at(site, path));
    const card = (slug: string) => page.locator(`[data-listing="${slug}"]`);
    await expect(card('uno')).toContainText('Abierto ahora');
    await expect(card('dos')).toContainText('Cerrado ahora');
    await expect(card('tres')).not.toContainText(/Abierto ahora|Cerrado ahora/);
    const filter = page.getByRole('button', { name: 'Ver sólo lo abierto ahora' });
    await filter.click();
    await expect(filter).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-listing]:visible')).toHaveCount(1);
    await expect(page.getByText('Abierto ahora en esta página: 1')).toBeVisible();
    await filter.click();
    await expect(page.locator('[data-listing]:visible')).toHaveCount(3);
  }
});

test('a listing: its lists with bullets, only what is confirmed, answers with their source, distances', async ({ page }) => {
  const body = await get('partes', `${LIST}uno/`);
  const section = (id: string) => new RegExp(`<section[^>]*aria-labelledby="${id}"[\\s\\S]*?</section>`).exec(body)?.[0] ?? '';
  expect(section('l-seguros')).toMatch(/<li>Aseguradora Uno<\/li>\s*<li>Aseguradora Dos<\/li>/);
  expect(section('l-details')).toContain('Datos prácticos');
  expect(section('l-details')).toContain('data-field="field:estacionamiento"');
  expect(body).not.toContain('field:idiomas');
  const faq = section('l-faq');
  // The owner's own come first.
  expect(faq.indexOf('¿Necesito cita?')).toBeGreaterThan(0);
  expect(faq.indexOf('¿Necesito cita?')).toBeLessThan(faq.indexOf('¿Cuál es el horario de Uno?'));
  expect(faq).toMatch(/¿Uno abre en fin de semana\?<\/h3>\s*<p>Sábado: 24 horas\. Domingo: 24 horas\./);
  // What the page already says once is not asked again.
  expect(faq).not.toMatch(/Dónde está|Cómo contacto|Seguros aceptados/);
  expect(faq).not.toContain('Idiomas');
  expect(section('l-nearby')).toContain('A 350 m en línea recta');
  await page.goto(at('partes', `${LIST}uno/`));
  await expect(page.locator('.listing-heading')).toContainText('Abierto ahora');
});

test('a site that did not ask for them has none of it', async ({ page }) => {
  const body = await get('sin-partes', `${LIST}uno/`);
  expect(body).not.toMatch(/¿Cuál es el horario/);
  expect(body).toContain('¿Necesito cita?');
  expect(await get('sin-partes', LIST)).not.toContain('data-open-filter');
  await page.goto(at('sin-partes', LIST));
  await expect(page.locator('.open-now:visible')).toHaveCount(0);
});

test('a list says what its listings have in common, and only what somebody meets', async () => {
  const body = await get('compara', LIST);
  const block = /<section class="listing-comparison"[\s\S]*?<\/section>/.exec(body)?.[0] ?? '';
  expect(block).toContain('Compara clínicas en Guadalajara, Jalisco');
  expect(block).toMatch(/data-compare="saturday"[\s\S]*?4 de 5/);
  expect(block).toMatch(/data-compare="whatsapp"[\s\S]*?3 de 6/);
  expect(block).toContain('Aseguradora &lt;Uno&gt; (4)');
  expect(block).toMatch(/data-compare="field:estacionamiento"[\s\S]*?2 de 6/);
  expect(block).not.toMatch(/data-compare="(?:sunday|late)"/);
  expect(block).toMatch(/entre el .*10.* y el .*12/);
  expect(body).toContain('content="index,follow');
});

test('a list the Core calls a repetition is served and kept out of search engines', async () => {
  expect(await get('repetida', LIST)).toContain('content="noindex,follow"');
  // A Core that does not say it yet: the count decides, as before.
  expect(await get('partes', LIST)).not.toContain('listing-comparison');
});
