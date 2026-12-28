/**
 * A site's directory, read from the Core (sitios-de-contenido-monetizables SCM-07, §10).
 *
 * Its own cache, with its own numbers: a directory has thousands of addresses per site, so
 * it would push every blog out of a shared one; and a listing its owner hides has to stop
 * being served within two minutes. So 2,000 copies, 60 s fresh and 60 s more while they
 * are renewed. The price is declared: with the Core down the directory answers 503 after
 * two minutes, while the blog lives on its 24-hour copy.
 *
 * ONE read per key at a time, and budgets PER SITE that only cache misses spend, so a
 * directory being crawled cannot leave the other sites unread (R-6). There are three,
 * because two of them can be spent by anyone with invented text: searches, and listings
 * this process has no reason to believe exist. Neither can touch the one real pages use.
 *
 * A read that failed is not repeated for 30 s: with the Core hanging, every visit would
 * otherwise wait out its whole deadline. Every key starts with the site.
 */
import { SiteApiUnavailable } from './site-api'
import { ReadBudgetSpent, getJson, resolveCached, type Resolved } from './site-blog'
import { isSlug, outboundUrl, readNamed, schemaTypeOf, text } from './site-modules'
import { SiteBudgets, TenantCache } from './tenant-cache'

const FRESH_MS = 60_000
const MAX_AGE_MS = 120_000
const NEGATIVE_MS = 30_000
const MAX_ENTRIES = 2_000
const FAILURE_PAUSE_MS = 30_000
const READS_PER_MINUTE = 600
const SEARCHES_PER_MINUTE = 120
const UNKNOWN_LISTINGS_PER_MINUTE = 120
/** How long a page that can do without the directory waits for it. */
const SOON_MS = 300
/** Addresses of listings seen in an answer of the Core, all sites. */
const MAX_KNOWN = 60_000
const PRIME_INTERVAL_MS = 10 * 60_000
/** Fewer letters than this match nothing in the Core (D-16): not worth a read. */
export const MIN_QUERY = 3
/** A list is indexed from this many complete listings on (D-13). */
export const INDEXABLE_FROM = 5
export const SITEMAP_PAGE = 1_000
const LIST_PAGE = 24

export interface Place { slug: string; name: string }
export interface Counted { count: number; complete: number }
export type Category = { id: string; name: string } & Counted
export type Day = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'
export const DAYS: readonly Day[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']
export interface Hours { label: string | null; days: Day[]; opens: string | null; closes: string | null; allDay: boolean }

export interface ListingCard {
  slug: string
  name: string
  state: Place
  city: Place
  categories: string[]
  address: string | null
  phones: string[]
  whatsapp: string | null
  complete: boolean
  hours: Hours[]
  /** Of the place itself; `null` = not known, or the site does not say what is open now. */
  timezone: string | null
  /** Metres in a straight line from the listing it is a neighbour of. */
  distanceM: number | null
  /** Sent by the owner; `null` = none, and never a stand-in presented as the place. */
  photo: { url: string; alt: string } | null
}
export interface Listing extends ListingCard {
  lat: number | null
  lng: number | null
  website: string | null
  description: string | null
  attributes: Record<string, unknown>
  faq: { question: string; answer: string }[]
  facts: Record<string, { sourceId: string; checkedAt: string }>
}
export interface DirectoryField { key: string; label: string; type: 'text' | 'boolean' | 'list' }
export interface DirectorySource { id: string; name: string; url: string | null; note: string | null }
export type State = Place & Counted & { cities: (Place & Counted)[] }
/** Optional parts of the pages, switched on by the owner of each site. */
export type DirectorySection = 'open_now' | 'quick_answers' | 'distance'
const SECTIONS: readonly DirectorySection[] = ['open_now', 'quick_answers', 'distance']
export interface DirectorySummary {
  base: string
  singular: string
  plural: string
  schemaType: string
  fields: DirectoryField[]
  categories: Category[]
  sources: DirectorySource[]
  sections: DirectorySection[]
  states: State[]
  total: number
  indexableCount: number
}
/** What the listings of a list have in common, counted by the Core. */
export interface Comparison {
  total: number
  withHours: number
  saturday: number
  sunday: number
  early: number
  late: number
  whatsapp: number
  fields: { key: string; label: string; values: { name: string | null; count: number }[] }[]
  checkedFrom: string | null
  checkedTo: string | null
}
export interface ListingPage {
  items: ListingCard[]
  page: number
  pages: number
  total: number
  completeTotal: number
  state: Place | null
  city: Place | null
  category: { id: string; name: string } | null
  categories: Category[]
  /** The Core's own answer; `null` from one that does not give it yet. */
  indexable: boolean | null
  comparison: Comparison | null
}
export interface SitemapPage {
  items: { slug: string; state: string; city: string; updatedAt: string | null }[]
  total: number
  lists: { category: string | null; state: string | null; city: string | null }[]
}

// ── reading what the Core sends ─────────────────────────────────────────────
type Raw = Record<string, unknown>
const record = (v: unknown): Raw => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {})
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const strings = (v: unknown): string[] => list(v).filter((s): s is string => text(s) !== null)
const count = (v: unknown): number => (typeof v === 'number' && Number.isInteger(v) && v > 0 ? v : 0)
const counted = (raw: Raw): Counted => ({ count: count(raw.count), complete: count(raw.complete) })
const PHONE = /^\+[0-9]{7,15}$/
const TIME = /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/
const phone = (v: unknown): string | null => (typeof v === 'string' && PHONE.test(v) ? v : null)
const time = (v: unknown): string | null => (typeof v === 'string' && TIME.test(v) ? v : null)
const within = (v: unknown, limit: number): number | null =>
  typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= limit ? v : null

function place(value: unknown): Place | null {
  const raw = record(value)
  const name = text(raw.name)
  return isSlug(raw.slug) && name ? { slug: raw.slug, name } : null
}

function hours(value: unknown): Hours[] {
  return list(value).flatMap((item) => {
    const raw = record(item)
    const days = DAYS.filter((d) => list(raw.days).includes(d))
    const opens = time(raw.opens)
    const closes = time(raw.closes)
    const allDay = raw.all_day === true
    return days.length > 0 && (allDay || (opens && closes)) ? [{ label: text(raw.label), days, opens, closes, allDay }] : []
  })
}

/** An https address, or a file this site serves. */
function photo(value: unknown, name: string): ListingCard['photo'] {
  const raw = record(value)
  const own = typeof raw.url === 'string' && /^\/editorial\/[a-z0-9-]+\.webp$/.test(raw.url) ? raw.url : null
  const url = own ?? outboundUrl(raw.url)
  return url ? { url, alt: text(raw.alt) ?? name } : null
}

function card(value: unknown): ListingCard | null {
  const raw = record(value)
  const name = text(raw.name)
  const state = place(raw.state)
  const city = place(raw.city)
  if (!isSlug(raw.slug) || !name || !state || !city) return null
  return {
    slug: raw.slug, name, state, city,
    categories: strings(raw.categories).filter(isSlug),
    address: text(raw.address),
    phones: strings(raw.phones).filter((p) => phone(p) !== null),
    whatsapp: phone(raw.whatsapp),
    complete: raw.quality === 'complete',
    hours: hours(raw.hours),
    timezone: text(raw.timezone),
    distanceM: typeof raw.distance_m === 'number' && raw.distance_m >= 0 && Number.isFinite(raw.distance_m) ? raw.distance_m : null,
    photo: photo(raw.photo, name),
  }
}
const cards = (value: unknown): ListingCard[] => list(value).flatMap((v) => card(v) ?? [])

const categories = (value: unknown): Category[] =>
  list(value).flatMap((item) => readNamed([item]).map((named) => ({ ...named, ...counted(record(item)) })))

function summary(value: unknown): DirectorySummary {
  const raw = record(value)
  const singular = text(raw.singular)
  const plural = text(raw.plural)
  if (!isSlug(raw.base) || !singular || !plural) throw new SiteApiUnavailable('site API returned an unrecognised directory')
  return {
    base: raw.base, singular, plural,
    schemaType: schemaTypeOf(raw.schema_type),
    fields: list(raw.fields).flatMap((item) => {
      const f = record(item)
      const key = text(f.key)
      const label = text(f.label)
      const type = f.type === 'boolean' || f.type === 'list' ? f.type : 'text'
      return key && label ? [{ key, label, type } as DirectoryField] : []
    }),
    categories: categories(raw.categories),
    sources: list(raw.sources).flatMap((item) => {
      const s = record(item)
      const name = text(s.name)
      return isSlug(s.id) && name ? [{ id: s.id, name, url: outboundUrl(s.url), note: text(s.note) }] : []
    }),
    sections: SECTIONS.filter((section) => list(raw.sections).includes(section)),
    states: list(raw.states).flatMap((item) => {
      const state = place(item)
      if (!state) return []
      const cities = list(record(item).cities).flatMap((c) => {
        const city = place(c)
        return city ? [{ ...city, ...counted(record(c)) }] : []
      })
      return [{ ...state, ...counted(record(item)), cities }]
    }),
    total: count(raw.total),
    indexableCount: count(raw.indexable_count),
  }
}

function comparison(value: unknown): Comparison | null {
  const raw = record(value)
  const total = count(raw.total)
  if (total === 0) return null
  const day = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)
  return {
    total, withHours: count(raw.with_hours), saturday: count(raw.saturday), sunday: count(raw.sunday),
    early: count(raw.early), late: count(raw.late), whatsapp: count(raw.whatsapp),
    fields: list(raw.fields).flatMap((item) => {
      const f = record(item)
      const key = text(f.key)
      const label = text(f.label)
      const values = list(f.values).flatMap((v) => {
        const n = count(record(v).count)
        return n > 0 ? [{ name: text(record(v).name), count: n }] : []
      })
      return key && label && values.length > 0 ? [{ key, label, values }] : []
    }),
    checkedFrom: day(raw.checked_from), checkedTo: day(raw.checked_to),
  }
}

function listingPage(value: unknown): ListingPage {
  const raw = record(value)
  if (!Array.isArray(raw.items)) throw new SiteApiUnavailable('site API returned an unrecognised listing page')
  const total = count(raw.total)
  return {
    items: cards(raw.items),
    page: count(raw.page) || 1,
    pages: Math.max(1, Math.ceil(total / (count(raw.page_size) || LIST_PAGE))),
    total,
    completeTotal: count(raw.complete_total),
    state: place(raw.state),
    city: place(raw.city),
    category: readNamed([raw.category])[0] ?? null,
    categories: categories(raw.categories),
    indexable: typeof raw.indexable === 'boolean' ? raw.indexable : null,
    comparison: comparison(raw.comparison),
  }
}

export interface ListingDetail { listing: Listing; nearby: ListingCard[] }

function detail(value: unknown): ListingDetail {
  const raw = record(record(value).listing)
  const base = card(raw)
  if (!base) throw new SiteApiUnavailable('site API returned an unrecognised listing')
  return {
    listing: {
      ...base,
      lat: within(raw.lat, 90),
      lng: within(raw.lng, 180),
      website: outboundUrl(raw.website),
      description: text(raw.description),
      attributes: record(raw.attributes),
      faq: list(raw.faq).flatMap((item) => {
        const question = text(record(item).question)
        const answer = text(record(item).answer)
        return question && answer ? [{ question, answer }] : []
      }),
      facts: Object.fromEntries(
        Object.entries(record(raw.facts)).flatMap(([field, item]) => {
          const sourceId = text(record(item).source_id)
          const checkedAt = text(record(item).checked_at)
          return sourceId && checkedAt && /^\d{4}-\d{2}-\d{2}/.test(checkedAt) ? [[field, { sourceId, checkedAt: checkedAt.slice(0, 10) }]] : []
        }),
      ),
    },
    nearby: cards(record(value).nearby).slice(0, 5),
  }
}

function sitemapPage(value: unknown): SitemapPage {
  const raw = record(value)
  if (!Array.isArray(raw.items)) throw new SiteApiUnavailable('site API returned an unrecognised directory sitemap')
  const slugOrNull = (v: unknown) => (isSlug(v) ? v : null)
  return {
    items: raw.items.flatMap((item) => {
      const i = record(item)
      return isSlug(i.slug) && isSlug(i.state) && isSlug(i.city) ? [{ slug: i.slug, state: i.state, city: i.city, updatedAt: text(i.updated_at) }] : []
    }),
    total: count(raw.total),
    lists: list(raw.lists).map((item) => {
      const i = record(item)
      return { category: slugOrNull(i.category), state: slugOrNull(i.state), city: slugOrNull(i.city) }
    }),
  }
}

// ── cache and budget ────────────────────────────────────────────────────────
const cache = new TenantCache<unknown>(FRESH_MS, MAX_AGE_MS, NEGATIVE_MS, MAX_ENTRIES)
const reads = new SiteBudgets(READS_PER_MINUTE)
const searches = new SiteBudgets(SEARCHES_PER_MINUTE)
const unknownListings = new SiteBudgets(UNKNOWN_LISTINGS_PER_MINUTE)

type Budget = Pick<SiteBudgets, 'allow'>

function spend(budget: Budget, site: string): void {
  if (!budget.allow(site)) throw new ReadBudgetSpent(`directory read budget spent for ${site}`)
}

async function read<T>(site: string, path: string, parse: (data: unknown) => T): Promise<T | null> {
  const data = await getJson(`/sites/${encodeURIComponent(site)}/directory${path}`, { invalidIsAbsent: true })
  return data === null ? null : parse(data)
}

// ── listings known to exist ─────────────────────────────────────────────────
/**
 * `site/listing` of every listing the Core has named: in a list, a search, the sitemap or
 * a listing's neighbours. Readers and crawlers arrive through those, so a real address is
 * almost always here, and an invented one never is. Only the Core adds to it.
 */
const known = new Set<string>()
const lastPrimed = new Map<string, number>()

function learn(site: string, listings: readonly { slug: string }[]): void {
  for (const { slug } of listings) {
    const key = `${site}/${slug}`
    known.delete(key)
    known.add(key)
  }
  for (const oldest of known) {
    if (known.size <= MAX_KNOWN) break
    known.delete(oldest)
  }
}

/**
 * Learns every indexed listing of a site from its sitemap. Only when the allowance for
 * unknown ones ran out — someone is inventing addresses — and at most every 10 minutes:
 * from then on the real ones stop depending on that allowance.
 */
function prime(site: string, now: number): void {
  if (now - (lastPrimed.get(site) ?? 0) < PRIME_INTERVAL_MS) return
  lastPrimed.set(site, now)
  void (async () => {
    for (let page = 1, pages = 1; page <= pages; page++) {
      spend(reads, site)
      const found = await read(site, `/sitemap?page=${page}`, sitemapPage)
      if (!found) return
      learn(site, found.items)
      pages = Math.min(20, Math.ceil(found.total / SITEMAP_PAGE))
    }
  })().catch((err: unknown) => {
    // Try again in half a minute, not on the next invented address.
    lastPrimed.set(site, now - PRIME_INTERVAL_MS + FAILURE_PAUSE_MS)
    console.warn('[directory] could not learn the listings of slug=%s reason=%s', site, String(err))
  })
}

/** A 404 while renewing drops the copy (a hidden listing), and is remembered for 30 s. */
function cached<T>(site: string, path: string, parse: (data: unknown) => T, budget: Budget = reads): Promise<Resolved<T>> {
  const key = `${site}:${path}`
  const now = Date.now()
  // Only a key with no usable copy costs budget; renewing one behind a reader does not.
  const isMiss = cache.lookup(key, now).value === null
  return resolveCached(
    cache as TenantCache<T>,
    key,
    async () => {
      if (isMiss) spend(budget, site)
      return read(site, path, parse)
    },
    now,
    { rememberAbsent: true, evictWhenAbsent: true, failurePauseMs: FAILURE_PAUSE_MS },
  )
}

export const resolveDirectory = (site: string): Promise<Resolved<DirectorySummary>> => cached(site, '', summary)

/**
 * The same, for a page that is whole without it (the home): it waits a moment and goes on.
 * The read is not dropped — it fills the cache for the next visit.
 */
export const resolveDirectorySoon = (site: string): Promise<Resolved<DirectorySummary>> => soon(resolveDirectory(site))
/** The first listings of a site, for its home. The Core sends the complete ones first. */
export const resolveListingsSoon = (site: string): Promise<Resolved<ListingPage>> => soon(resolveListings(site, { page: 1 }))

/** An answer the page can do without: whoever is late is left out of this visit. */
export async function soon<T>(reading: Promise<Resolved<T>>): Promise<Resolved<T>> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<Resolved<T>>((resolve) => {
    timer = setTimeout(() => resolve({ outcome: 'unavailable', reason: 'the directory took too long for this page' }), SOON_MS)
  })
  try {
    return await Promise.race([reading, late])
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Could this list have anything in it, by the directory's own counts? Decided before
 * asking for it, so invented places and page numbers cost nothing.
 */
export function listMayExist(directory: DirectorySummary, query: ListingQuery): boolean {
  const state = query.state ? directory.states.find((s) => s.slug === query.state) : undefined
  const city = query.city ? state?.cities.find((c) => c.slug === query.city) : undefined
  const category = query.category ? directory.categories.find((c) => c.id === query.category) : undefined
  if ((query.state && !state) || (query.city && !city) || (query.category && !category)) return false
  const most = Math.min(...[state, city, category].flatMap((x) => (x ? [x.count] : [])), directory.total)
  return query.page <= Math.ceil(most / LIST_PAGE)
}

export interface ListingQuery { state?: string; city?: string; category?: string; page: number }

export function resolveListings(site: string, query: ListingQuery): Promise<Resolved<ListingPage>> {
  const params = new URLSearchParams()
  if (query.category) params.set('category', query.category)
  if (query.state) params.set('state', query.state)
  if (query.city) params.set('city', query.city)
  params.set('page', String(query.page))
  return cached(site, `/listings?${params}`, (data) => learned(site, listingPage(data)))
}

function learned(site: string, page: ListingPage): ListingPage {
  learn(site, page.items)
  return page
}

/** Search results are never kept (D-16): a query is anyone's text, and keys are finite. */
export async function searchListings(site: string, q: string, page: number): Promise<Resolved<ListingPage>> {
  try {
    spend(searches, site)
    const found = await read(site, `/listings?${new URLSearchParams({ q, page: String(page) })}`, (data) => learned(site, listingPage(data)))
    return found ? { outcome: 'resolved', value: found } : { outcome: 'absent' }
  } catch (err) {
    return { outcome: 'unavailable', reason: err instanceof Error ? err.message : String(err) }
  }
}

/** The allowance of listings nobody named yet; running out of it is what sets `prime` off. */
const unknown: Budget = {
  allow(site) {
    const allowed = unknownListings.allow(site)
    if (!allowed) prime(site, Date.now())
    return allowed
  },
}

export async function resolveListing(site: string, slug: string): Promise<Resolved<ListingDetail>> {
  const found = await cached(
    site,
    `/listings/${encodeURIComponent(slug)}`,
    (data) => {
      const value = detail(data)
      learn(site, [value.listing, ...value.nearby])
      return value
    },
    known.has(`${site}/${slug}`) ? reads : unknown,
  )
  if (found.outcome === 'absent') known.delete(`${site}/${slug}`)
  return found
}

export const resolveSitemapPage = (site: string, page: number): Promise<Resolved<SitemapPage>> =>
  cached(site, `/sitemap?page=${page}`, (data) => {
    const value = sitemapPage(data)
    learn(site, value.items)
    return value
  })

export const __testing = {
  cache,
  reset: () => {
    cache.reset()
    for (const budget of [reads, searches, unknownListings]) budget.reset()
    known.clear()
    lastPrimed.clear()
  },
}
