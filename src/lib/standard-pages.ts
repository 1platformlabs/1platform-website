/** Privacy, about and contact of a content site (SCM-03): which language publishes which. */
import { resolveModules } from './module-routes'
import type { SiteTenant } from './site-api'
import { localesOf } from './site-locale'
import { STANDARD_PAGE_KEYS, type StandardPageKey } from './site-modules'
import type { SiteUrl } from './site-routes'

type Localise = (path: string, locale: never) => string

/** Address per language of one page, only where it is published. `null` = the Core did not say. */
export async function standardPageAlternates(
  tenant: SiteTenant,
  key: StandardPageKey,
  localizePath: Localise,
): Promise<Record<string, string> | null> {
  const out: Record<string, string> = {}
  for (const locale of localesOf(tenant)) {
    const found = await resolveModules(tenant, locale)
    if (found.outcome === 'unavailable') return null
    if (found.modules.pages.some((p) => p.key === key)) out[locale] = localizePath(`/${key}/`, locale as never)
  }
  return out
}

/** The pages as sitemap entries. Empty for any other template. */
export async function standardPageUrls(tenant: SiteTenant, localizePath: Localise): Promise<SiteUrl[] | null> {
  if (tenant.home_template !== 'editorial-blog') return []
  const urls: SiteUrl[] = []
  for (const key of STANDARD_PAGE_KEYS) {
    const byLocale = await standardPageAlternates(tenant, key, localizePath)
    if (byLocale === null) return null
    const alternates = Object.entries(byLocale).map(([lang, path]) => ({ lang, path }))
    for (const { path } of alternates) urls.push({ path, alternates: alternates.length > 1 ? alternates : [] })
  }
  return urls
}
