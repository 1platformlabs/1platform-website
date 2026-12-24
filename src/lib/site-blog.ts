/**
 * A site's blog, read from the Core over HTTP (blog-sitio-de-marca-generado D-9, §23 E-8).
 *
 * Three reads, three caches, every key carrying the site AND the locale:
 *
 *   list       `slug:locale`        the whole archive (pages of 50, merged)
 *   post       `slug:locale:post`   one body
 *   editorial  `slug:locale`        the editorial block projected to a locale
 *
 * Search, category filter and pagination are computed by the page over the
 * cached LIST and are never cached on their own, so no key can mix one query's
 * answer with another's. A site without data and without cache gets
 * `SiteApiUnavailable` (the caller answers 503) — never another site's posts.
 *
 * A slug that is not in the cached list triggers, at most once per 5 s per
 * (site, locale), a single-flight re-read of PAGE 1 only (where a newly
 * published post lands), bounded by a global budget; failing that, the page
 * answers the site's 404 — never 503 — and the miss is not remembered.
 */
import { manifestSource } from '../data/site-tenants'
import { bodyHasRawHtml } from './body-safety'
import { repoPage, repoPost } from './blog-repo-source'
import { apiBaseUrl, API_TIMEOUT_MS, SiteApiUnavailable } from './site-api'
import { visitorHeaders } from './site-visitor'
import { MissBudget, TenantCache } from './tenant-cache'

export interface BlogCard {
  slug: string
  title: string
  description: string
  category: string
  tags: string[]
  author: string | null
  image: string | null
  illustration: string | null
  reading_minutes: number | null
  translation_key: string
  published_at: string | null
  updated_at: string | null
}

export interface BlogPost extends BlogCard {
  body: string
  og_image: string | null
  faq: { question: string; answer: string }[]
  alternates: Record<string, string>
  related: BlogCard[]
}

export interface EditorialCategory {
  id: string
  name: string
  description: string
}

export interface Editorial {
  locale: string
  categories: EditorialCategory[]
  home: { kicker: string | null; title: string; intro: string; featured_post: string | null; illustration: string } | null
  reading_paths: { id: string; title: string; description: string; post: string }[]
  cta: { url: string; presentation: 'band' | 'card'; title: string; body: string; button: string } | null
  byline: string | null
  legal: { text: string; approved: boolean } | null
  newsletter: { available: false } | { available: true; title: string; body: string; consent_text: string; button: string }
  palette: { canvas: string; ink: string; highlight: string }
  reading_font: 'system-serif' | 'system-sans'
  /** Who signs. Raw: absent from an older API. Read it through `authorsOf()`. */
  authors?: unknown
  /** Raw on purpose: absent from an older API, possibly rotten. Read it through `modulesOf()`. */
  modules?: unknown
}

/** The body of a standard page (privacy, about, contact). */
export interface StandardPage {
  title: string
  body: string
}

export const ILLUSTRATIONS = [
  'chain', 'connections', 'grid', 'labels', 'lines', 'orbit', 'pages', 'pairs', 'questions',
] as const

/** A change made in the panel is visible within this, even on a site nobody visits. */
export const MODULES_MAX_AGE_MS = 120_000

const PAGE_SIZE = 50
const MAX_PAGES = 10
const RESCUE_INTERVAL_MS = 5_000
const RESCUE_BUDGET_PER_MINUTE = 60
/** Body reads per minute, all sites: keeps the site inside the Core's shared 600/min bucket (D-4b/D-9). */
const POST_READ_BUDGET_PER_MINUTE = 240

const lists = new TenantCache<BlogCard[]>()
const posts = new TenantCache<BlogPost>()
const editorials = new TenantCache<Editorial>()
const standardPages = new TenantCache<StandardPage>()
const lastRescue = new Map<string, number>()
const rescueFlights = new Map<string, Promise<void>>()
const rescueBudget = new MissBudget(RESCUE_BUDGET_PER_MINUTE)
const postReadBudget = new MissBudget(POST_READ_BUDGET_PER_MINUTE)

export const listKey = (slug: string, locale: string) => `${slug}:${locale}`
export const postKey = (slug: string, locale: string, post: string) => `${slug}:${locale}:${post}`

export async function getJson(path: string, options: { invalidIsAbsent?: boolean } = {}): Promise<unknown | null> {
  const url = `${apiBaseUrl()}/api/v1${path}`
  let response: Response
  try {
    response = await fetch(url, {
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
      // api#1294: the visitor this read is for, signed, so the Core's ceiling is theirs.
      headers: { accept: 'application/json', ...visitorHeaders('GET', url) },
    })
  } catch (cause) {
    throw new SiteApiUnavailable(`could not reach the site API for ${path}`, cause)
  }
  // An address the API refuses as malformed (too long, out of range) names nothing.
  if (response.status === 422 && options.invalidIsAbsent) return null
  if (response.status === 404) {
    // Only the Core's OWN 404 (a typed `data.code`: no such site, post or language) means
    // "absent". A bare 404 is a route the API does not have — an older or rolled-back
    // Core — and reading it as "no blog" served an empty archive with 200 while the 16
    // indexed articles 404'd (red team, deploy-prod 2026-11-10).
    const typed = await response
      .json()
      .then((b: { data?: { code?: unknown } } | null) => typeof b?.data?.code === 'string')
      .catch(() => false)
    if (typed) return null
    throw new SiteApiUnavailable(`site API has no route for ${path} (bare 404)`)
  }
  if (!response.ok) throw new SiteApiUnavailable(`site API answered ${response.status} for ${path}`)
  let body: unknown
  try {
    body = await response.json()
  } catch (cause) {
    throw new SiteApiUnavailable(`site API returned a body that is not JSON for ${path}`, cause)
  }
  return body && typeof body === 'object' && 'data' in body ? (body as { data: unknown }).data : body
}

const enc = encodeURIComponent

function isCard(v: unknown): v is BlogCard {
  if (!v || typeof v !== 'object') return false
  const c = v as Record<string, unknown>
  return typeof c.slug === 'string' && typeof c.title === 'string' && typeof c.category === 'string'
}

async function fetchPage(slug: string, locale: string, page: number) {
  if (manifestSource() === 'repo') return repoPage(slug, locale, page, PAGE_SIZE)
  const data = (await getJson(`/sites/${enc(slug)}/blog?locale=${enc(locale)}&page=${page}&page_size=${PAGE_SIZE}`)) as
    | { items: unknown[]; total: number }
    | null
  if (data === null) return null
  if (!Array.isArray(data.items) || !data.items.every(isCard)) {
    throw new SiteApiUnavailable(`site API returned an unrecognised blog list for ${slug}/${locale}`)
  }
  return { items: data.items as BlogCard[], total: Number(data.total) || 0 }
}

/** The whole archive, deduplicated by slug, newest first. `null` = no blog. */
export async function fetchArchive(slug: string, locale: string): Promise<BlogCard[] | null> {
  const first = await fetchPage(slug, locale, 1)
  if (first === null) return null
  const all = [...first.items]
  const pages = Math.min(MAX_PAGES, Math.ceil(first.total / PAGE_SIZE))
  for (let page = 2; page <= pages; page++) {
    const next = await fetchPage(slug, locale, page)
    if (next) all.push(...next.items)
  }
  return dedupe(all)
}

function dedupe(cards: BlogCard[]): BlogCard[] {
  const seen = new Set<string>()
  return cards.filter((c) => (seen.has(c.slug) ? false : (seen.add(c.slug), true)))
}

export type Resolved<T> = { outcome: 'resolved'; value: T } | { outcome: 'absent' } | { outcome: 'unavailable'; reason: string }

/** Refused by the site itself, without asking the Core. */
export class ReadBudgetSpent extends SiteApiUnavailable {}

export interface CachePolicy {
  /** Answer «absent» from memory for a while after a typed 404. */
  rememberAbsent?: boolean
  /** A typed 404 while renewing drops the copy. */
  evictWhenAbsent?: boolean
  /** After a failure with no copy, answer «unavailable» at once for this long. */
  failurePauseMs?: number
}

export async function resolveCached<T>(
  cache: TenantCache<T>,
  key: string,
  fetcher: () => Promise<T | null>,
  now = Date.now(),
  { rememberAbsent = false, evictWhenAbsent = false, failurePauseMs = 0 }: CachePolicy = {},
): Promise<Resolved<T>> {
  const hit = cache.lookup(key, now)
  if (hit.value && hit.age === 'fresh') return { outcome: 'resolved', value: hit.value }
  if (hit.value && hit.age === 'stale') {
    cache.refreshInBackground(key, fetcher, now, { evictWhenAbsent })
    return { outcome: 'resolved', value: hit.value }
  }
  // A site with no blog is asked again in 30 s, not on every request. Bodies are
  // not remembered as missing: a post republished a second ago must show.
  if (rememberAbsent && cache.isKnownMissing(key, now)) return { outcome: 'absent' }
  if (cache.failedWithin(key, now, failurePauseMs)) return { outcome: 'unavailable', reason: `a read of ${key} failed moments ago` }
  // ONE read per key on a miss: concurrent requests for the same key share it. Without
  // this a cold start (deploy, restart) sent N reads to the Core for N simultaneous
  // visitors and spent the shared budgets into 503s (red team, deploy-prod 2026-11-10).
  let pending = missesOf(cache).get(key) as Promise<Resolved<T>> | undefined
  if (!pending) {
    pending = (async (): Promise<Resolved<T>> => {
      try {
        const value = await fetcher()
        if (value === null) {
          if (rememberAbsent) cache.rememberMissing(key, now)
          return { outcome: 'absent' }
        }
        cache.store(key, value, now)
        return { outcome: 'resolved', value }
      } catch (err) {
        // A site over its own budget says nothing about the Core: not a failure to remember.
        if (!(err instanceof ReadBudgetSpent)) cache.rememberFailure(key, now)
        return { outcome: 'unavailable', reason: err instanceof Error ? err.message : String(err) }
      }
    })().finally(() => missesOf(cache).delete(key))
    missesOf(cache).set(key, pending)
  }
  return pending
}

const misses = new WeakMap<object, Map<string, Promise<unknown>>>()
function missesOf(cache: object): Map<string, Promise<unknown>> {
  let map = misses.get(cache)
  if (!map) misses.set(cache, (map = new Map()))
  return map
}

export function resolveArchive(slug: string, locale: string): Promise<Resolved<BlogCard[]>> {
  return resolveCached(lists, listKey(slug, locale), () => fetchArchive(slug, locale), Date.now(), { rememberAbsent: true })
}

async function fetchEditorial(slug: string, locale: string): Promise<Editorial | null> {
  const data = (await getJson(`/sites/${enc(slug)}/blog/editorial?locale=${enc(locale)}`)) as Editorial | null
  if (data !== null && (!Array.isArray(data.categories) || typeof data.palette !== 'object')) {
    throw new SiteApiUnavailable(`site API returned an unrecognised editorial block for ${slug}/${locale}`)
  }
  return data
}

/** A 404 means the block is gone: the copy goes with it and is not asked for during 30 s. */
const EDITORIAL_POLICY: CachePolicy = { rememberAbsent: true, evictWhenAbsent: true }

export function resolveEditorial(slug: string, locale: string): Promise<Resolved<Editorial>> {
  return resolveCached(editorials, listKey(slug, locale), () => fetchEditorial(slug, locale), Date.now(), EDITORIAL_POLICY)
}

/** After a failed wait, the old copy is served without waiting again for this long. */
const FAILED_REFRESH_PAUSE_MS = 30_000

/**
 * A copy no older than `maxAgeMs` while the Core answers.
 *
 * `resolveCached` hands out a stale copy and refreshes behind it, so on a site nobody
 * visited for hours the FIRST reader gets an hours-old answer. That is fine for a colour
 * and wrong for a paused referral or a corrected privacy page (SCM-02 CA-1: two minutes).
 * Past the limit this waits for the refresh — the ONE in flight for that key, shared with
 * every other reader. A Core that does not answer still leaves the old copy.
 */
async function resolveWithin<T>(
  cache: TenantCache<T>,
  key: string,
  fetcher: () => Promise<T | null>,
  maxAgeMs: number,
  now: number,
  policy: CachePolicy,
): Promise<Resolved<T>> {
  const hit = cache.lookup(key, now)
  if (!hit.value || (hit.ageMs ?? 0) <= maxAgeMs) return resolveCached(cache, key, fetcher, now, policy)
  if (!cache.failedWithin(key, now, FAILED_REFRESH_PAUSE_MS)) {
    cache.refreshInBackground(key, fetcher, now, { evictWhenAbsent: true })
    await cache.flight(key)
  }
  const value = cache.lookup(key, now).value
  if (value) return { outcome: 'resolved', value }
  return { outcome: 'absent' }
}

export function resolveEditorialWithin(slug: string, locale: string, maxAgeMs: number, now = Date.now()): Promise<Resolved<Editorial>> {
  return resolveWithin(editorials, listKey(slug, locale), () => fetchEditorial(slug, locale), maxAgeMs, now, EDITORIAL_POLICY)
}

async function fetchStandardPage(slug: string, locale: string, page: string): Promise<StandardPage | null> {
  const data = (await getJson(`/sites/${enc(slug)}/blog/pages/${enc(page)}?locale=${enc(locale)}`)) as StandardPage | null
  if (data === null) return null
  if (typeof data.title !== 'string' || typeof data.body !== 'string') {
    throw new SiteApiUnavailable(`site API returned an unrecognised page for ${slug}/${locale}/${page}`)
  }
  if (bodyHasRawHtml(data.body)) throw new SiteApiUnavailable(`page ${slug}/${locale}/${page} carries raw HTML; refusing to render it`)
  return data
}

/** An edited page reaches its first reader within two minutes, like the rest of the modules. */
export function resolveStandardPage(slug: string, locale: string, page: string, now = Date.now()): Promise<Resolved<StandardPage>> {
  return resolveWithin(standardPages, postKey(slug, locale, page), () => fetchStandardPage(slug, locale, page), MODULES_MAX_AGE_MS, now, { evictWhenAbsent: true })
}

export type Listed = 'listed' | 'absent' | 'unavailable'

/**
 * Is `post` in this site's archive?
 *
 *   listed       it is (in the cached archive, or in page 1 just re-read)
 *   absent       it is not; the site answers ITS 404 (also when the re-read failed:
 *                a Core that is down or rate-limiting never turns an invented slug into 503)
 *   unavailable  there is no archive at all (no cache, Core unreachable): 503
 *
 * Re-reads page 1 at most every 5 s per site and locale (single flight, global
 * budget) so a post published a second ago is visible to its first visitor, and
 * invented slugs cost at most one list read per interval.
 */
export async function checkListed(slug: string, locale: string, post: string, now = Date.now()): Promise<Listed> {
  const archive = await resolveArchive(slug, locale)
  if (archive.outcome === 'unavailable') return 'unavailable'
  if (archive.outcome === 'resolved' && archive.value.some((c) => c.slug === post)) return 'listed'
  const key = listKey(slug, locale)
  // `absent` (the site has no blog yet) also takes the rescue: its first post is page 1.
  if (now - (lastRescue.get(key) ?? 0) < RESCUE_INTERVAL_MS || !rescueBudget.allow(now)) return 'absent'
  lastRescue.set(key, now)
  let flight = rescueFlights.get(key)
  if (!flight) {
    flight = (async () => {
      try {
        const first = await fetchPage(slug, locale, 1)
        if (!first) return
        const current = lists.lookup(key, now).value
        const merged = dedupe([...first.items, ...(current ?? [])])
        if (current) lists.merge(key, merged)
        else lists.store(key, merged, now)
      } catch {
        /* the attempt is recorded; a failure resolves to the site's 404 */
      } finally {
        rescueFlights.delete(key)
      }
    })()
    rescueFlights.set(key, flight)
  }
  await flight
  return (lists.lookup(key, Date.now()).value ?? []).some((c) => c.slug === post) ? 'listed' : 'absent'
}

export async function postIsListed(slug: string, locale: string, post: string, now = Date.now()): Promise<boolean> {
  return (await checkListed(slug, locale, post, now)) === 'listed'
}

export { bodyHasRawHtml, stripCodeSpans } from './body-safety'

export async function resolvePost(slug: string, locale: string, post: string): Promise<Resolved<BlogPost>> {
  return resolveCached(posts, postKey(slug, locale, post), async () => {
    if (manifestSource() === 'repo') return repoPost(slug, locale, post)
    // The site's own ceiling on body reads (D-9): a burst of distinct, listed
    // slugs must not drain the Core's shared public bucket.
    if (!postReadBudget.allow(Date.now())) throw new SiteApiUnavailable('the site spent its post read budget for this minute')
    const data = (await getJson(`/sites/${enc(slug)}/blog/${enc(post)}?locale=${enc(locale)}`)) as BlogPost | null
    if (data === null) return null
    if (!isCard(data) || typeof data.body !== 'string') {
      throw new SiteApiUnavailable(`site API returned an unrecognised post for ${slug}/${locale}`)
    }
    if (bodyHasRawHtml(data.body)) {
      throw new SiteApiUnavailable(`post ${slug}/${locale}/${post} carries raw HTML; refusing to render it`)
    }
    return data
  })
}

/** Case- and accent-insensitive form (E-1 / BSM-07 CA-3). */
export function fold(text: string): string {
  return (text ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase('und')
}

/** Every word of the query must appear in title, category name or excerpt. */
export function searchCards(cards: BlogCard[], query: string, categoryName: (id: string) => string): BlogCard[] {
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return cards
  return cards.filter((c) => {
    const hay = fold(`${c.title} ${c.description} ${categoryName(c.category)}`)
    return words.every((w) => hay.includes(w))
  })
}

export const __testing = { lists, posts, editorials, standardPages, lastRescue, resetRescue: () => { rescueBudget.reset(); postReadBudget.reset() } }
