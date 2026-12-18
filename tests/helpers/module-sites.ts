/** Editorial sites with modules, built on the two fixtures the preset is tested with. */
import type { FakeModules } from './fake-modules';
import { loadEditorialFixture, type FakeSite, type FixturePost } from './fake-site-api';

const [first, second] = loadEditorialFixture();
/** One site in Spanish only, one bilingual with Spanish at the root. */
export const ENTRIES = { es: first, bilingual: second } as const;

export interface SiteOptions {
  slug: string;
  from?: keyof typeof ENTRIES;
  modules?: FakeModules;
  tenant?: Record<string, unknown>;
  editorial?: Record<string, unknown>;
  posts?: FixturePost[];
  /** Serve no texts at all: `/pages` answers 404 and every page is a 503. */
  withoutCopy?: boolean;
}

export function moduleSite({ slug, from = 'es', modules, tenant, editorial, posts, withoutCopy }: SiteOptions): FakeSite {
  const entry = ENTRIES[from];
  const manifest: Record<string, unknown> & { slug: string; domain: string } = { ...entry.manifest, indexable: true, ...tenant, slug, domain: `${slug}.localhost` };
  const locales = manifest.locales as string[];
  return {
    tenant: manifest,
    pages: new Map(withoutCopy ? [] : locales.map((l) => [l, [{ route: '@common', locale: l, blocks: { 'editorial.site': slug } }]])),
    blog: { editorial: { ...entry.editorial, ...editorial }, posts: posts ?? entry.posts },
    modules,
  };
}

/** A sentence that exists only in the page it belongs to, to tell one site's text from another's. */
export const standardPage = (locale: string, key: string, title: string, mark: string) => ({
  locale, key, title, body: `${mark}\n\n## Detalle\n\nTexto de la página.\n`,
});
