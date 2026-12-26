/** Categories and authors of an `answers` site for its sitemap: there each one is a canonical page.
 * Empty for any other site, and one with no article is not offered. */
import { categoryHref } from './answers-seo'
import { authorHref, authorsOf } from './site-authors'
import type { SiteTenant } from './site-api'
import { resolveArchive, resolveEditorial } from './site-blog'
import { localesOf } from './site-locale'
import { modulesOf } from './site-modules'
import type { SiteUrl } from './site-routes'

export async function categoryUrls(tenant: SiteTenant, localizePath: (path: string, locale: never) => string): Promise<SiteUrl[]> {
  if (tenant.home_template !== 'editorial-blog') return []
  const urls: SiteUrl[] = []
  for (const locale of localesOf(tenant)) {
    const [editorial, archive] = await Promise.all([resolveEditorial(tenant.slug, locale), resolveArchive(tenant.slug, locale)])
    if (editorial.outcome !== 'resolved' || archive.outcome !== 'resolved') continue
    if (modulesOf(editorial.value).layout.structure !== 'answers') continue
    const library = localizePath('/blog/', locale as never)
    for (const { id } of editorial.value.categories) {
      if (archive.value.some((p) => p.category === id)) urls.push({ path: categoryHref(library, id), alternates: [] })
    }
    for (const { slug, name } of authorsOf(editorial.value)) {
      if (archive.value.some((p) => p.author === name)) urls.push({ path: authorHref(library, slug), alternates: [] })
    }
  }
  return urls
}
