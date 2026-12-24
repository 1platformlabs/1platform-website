/**
 * What the `answers` structure tells a search engine about a page. Pure: data in, data out.
 * Only what the page shows is claimed: no rating, no invented author, no invented image.
 */
import type { BlogCard, BlogPost, Editorial } from './site-blog'
import type { Crumb } from './directory-view'

type Json = Record<string, unknown>
const TITLE_ROOM = 60

/** The question first; the site's name only when the result still shows both. */
export function pageTitle(title: string, siteName: string): string {
  const full = `${title} · ${siteName}`
  return full.length <= TITLE_ROOM ? full : title
}

/** The most telling of several titles that fits, best first; the last one when none does. */
export function fittingTitle(titles: readonly [string, ...string[]], siteName: string): string {
  const fits = titles.find((t) => t.length <= TITLE_ROOM)
  return pageTitle(fits ?? titles[titles.length - 1], siteName)
}

/** Address of a category (and page) that is its own canonical, unlike a filter. */
export function categoryHref(library: string, category: string | null, page = 1): string {
  const query = new URLSearchParams()
  if (category) query.set('category', category)
  if (page > 1) query.set('page', String(page))
  const qs = query.toString()
  return qs ? `${library}?${qs}` : library
}

/** Same category first, then what the Core paired, never the post itself nor a repeat. */
export function moreInCategory(post: Pick<BlogPost, 'slug' | 'category' | 'related'>, archive: readonly BlogCard[], limit = 8): BlogCard[] {
  const seen = new Set([post.slug])
  const pool = [...post.related.filter((p) => p.category === post.category), ...archive.filter((p) => p.category === post.category), ...post.related]
  return pool.filter((p) => !seen.has(p.slug) && Boolean(seen.add(p.slug))).slice(0, limit)
}

const words = (value: string) => new Set(value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 5).map((w) => w.slice(0, 6)))

/** Articles for the reader of a listing: those that name its kind first, then the newest. */
export function guidesFor(kind: string, archive: readonly BlogCard[], limit = 4): BlogCard[] {
  const wanted = words(kind)
  const shared = (p: BlogCard) => [...words(`${p.title} ${p.description}`)].filter((w) => wanted.has(w)).length
  return archive.map((p) => [p, shared(p)] as const).sort((a, b) => b[1] - a[1]).slice(0, limit).map(([p]) => p)
}

/** Edited on a later day than it was published; the same day is not news. */
export function updatedLater(post: Pick<BlogCard, 'published_at' | 'updated_at'>): string | null {
  const { published_at: published, updated_at: updated } = post
  return published && updated && updated.slice(0, 10) > published.slice(0, 10) ? updated : null
}

export function articleJsonLd(post: BlogPost, site: { name: string; origin: string; url: string; locale: string; editorial: Editorial | null }): Json {
  const organization = { '@type': 'Organization', name: site.name, url: `${site.origin}/` }
  const image = post.image ?? post.og_image
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.description,
    inLanguage: site.locale,
    mainEntityOfPage: site.url,
    ...(post.published_at && { datePublished: post.published_at, dateModified: post.updated_at ?? post.published_at }),
    ...(image && { image: new URL(image, site.origin).href }),
    author: post.author && post.author !== site.name ? { '@type': 'Person', name: post.author } : organization,
    publisher: organization,
  }
}

/** The site and who publishes it, for its home. */
export function siteJsonLd(site: { name: string; origin: string; url: string; locale: string; logo: string }): Json {
  const id = `${site.origin}/#organization`
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': `${site.url}#website`, name: site.name, url: site.url, inLanguage: site.locale, publisher: { '@id': id } },
      { '@type': 'Organization', '@id': id, name: site.name, url: `${site.origin}/`, logo: new URL(site.logo, site.origin).href },
    ],
  }
}

/** A list of the directory, in the order the page shows it. */
export const listJsonLd = (name: string, url: string, locale: string, items: readonly { name: string; url: string }[]): Json => ({
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name,
  url,
  inLanguage: locale,
  mainEntity: { '@type': 'ItemList', numberOfItems: items.length, itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, name: item.name, url: item.url })) },
})

export const crumbList = (...crumbs: (Crumb | null)[]): Crumb[] => crumbs.filter((c): c is Crumb => c !== null)
