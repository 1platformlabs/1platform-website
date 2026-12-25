/**
 * The directory's half of the sitemap (SCM-07 CA-6): files of 1,000 addresses at most.
 *
 * Files 1…P carry the complete listings, one page of the Core each. The lists worth
 * indexing come after them, in files of their own: added to file 1 they would take it past
 * its thousand.
 */
import { directoryPath, isIndexableList, listingPath } from './directory-view'
import { resolveModules } from './module-routes'
import type { SiteTenant } from './site-api'
import { SITEMAP_PAGE, resolveSitemapPage, type SitemapPage } from './site-directory'
import type { DirectoryModule } from './site-modules'

export interface SitemapEntry { path: string; lastmod: string | null }

/** The lists as addresses, the directory's home first. */
function listEntries(first: SitemapPage, module: DirectoryModule, locale: string): SitemapEntry[] {
  const path = (route: Parameters<typeof directoryPath>[2]) => ({ path: directoryPath(module.base, locale, route), lastmod: null })
  const entries = isIndexableList(first.total, 1) ? [path({ kind: 'home' })] : []
  for (const { category, state, city } of first.lists) {
    if (category && state && city) entries.push(path({ kind: 'category-city', category, state, city }))
    else if (category && !state) entries.push(path({ kind: 'category', category }))
    else if (state && city) entries.push(path({ kind: 'city', state, city }))
    else if (state && !category) entries.push(path({ kind: 'state', state }))
  }
  return entries
}

const listingFiles = (total: number) => Math.ceil(total / SITEMAP_PAGE)

async function directoryOf(tenant: SiteTenant): Promise<DirectoryModule | null | 'unavailable'> {
  if (tenant.home_template !== 'editorial-blog') return null
  const found = await resolveModules(tenant)
  return found.outcome === 'unavailable' ? 'unavailable' : found.modules.directory
}

/**
 * How many `sitemap-d-<n>.xml` the index names; `null` = it cannot be known now. A Core
 * that does not answer about the directory still leaves the count of the cached editorial
 * block, so a blog's index outlives its directory.
 */
export async function directorySitemapFiles(tenant: SiteTenant): Promise<number | null> {
  const module = await directoryOf(tenant)
  if (module === 'unavailable') return null
  if (!module) return 0
  const first = await resolveSitemapPage(tenant.slug, 1)
  if (first.outcome !== 'resolved') return listingFiles(module.indexableCount)
  return listingFiles(first.value.total) + Math.ceil(listEntries(first.value, module, tenant.default_locale).length / SITEMAP_PAGE)
}

/** The addresses of file `n`; empty when there is no such file. */
export async function directorySitemapFile(tenant: SiteTenant, n: number): Promise<SitemapEntry[] | null> {
  const module = await directoryOf(tenant)
  if (module === 'unavailable') return null
  if (!module) return []
  const first = await resolveSitemapPage(tenant.slug, 1)
  if (first.outcome === 'absent') return []
  if (first.outcome === 'unavailable') return null
  const files = listingFiles(first.value.total)
  if (n > files) {
    const from = (n - files - 1) * SITEMAP_PAGE
    return listEntries(first.value, module, tenant.default_locale).slice(from, from + SITEMAP_PAGE)
  }
  const page = n === 1 ? first : await resolveSitemapPage(tenant.slug, n)
  if (page.outcome !== 'resolved') return page.outcome === 'absent' ? [] : null
  return page.value.items.map((i) => ({
    path: listingPath(module.base, { slug: i.slug, state: { slug: i.state, name: '' }, city: { slug: i.city, name: '' } }),
    lastmod: i.updatedAt && /^\d{4}-\d{2}-\d{2}/.test(i.updatedAt) ? i.updatedAt.slice(0, 10) : null,
  }))
}
