/**
 * A site's directory, read from the Core (sitios-de-contenido-monetizables SCM-07, §10).
 *
 * Its own cache, with its own numbers: a directory has thousands of addresses per site, so
 * it would push every blog out of a shared one; and a listing its owner hides has to stop
 * being served within two minutes. So 2,000 copies, 60 s fresh and 60 s more while they
 * are renewed. The price is declared: with the Core down the directory answers 503 after
 * two minutes, while the blog lives on its 24-hour copy.
 *
 * ONE read per key at a time, and a budget of 600 reads a minute PER SITE that only cache
 * misses spend: a directory being crawled cannot leave the other sites unread (R-6).
 * Every key starts with the site.
 */
import { SiteApiUnavailable } from './site-api'
import { getJson, resolveCached, type Resolved } from './site-blog'
import { isSlug, outboundUrl, readNamed, schemaTypeOf, text } from './site-modules'
import { MissBudget, TenantCache } from './tenant-cache'

const FRESH_MS = 60_000
const MAX_AGE_MS = 120_000
const NEGATIVE_MS = 30_000
const MAX_ENTRIES = 2_000
const READS_PER_MINUTE = 600
/** Fewer letters than this match nothing in the Core (D-16): not worth a read. */
export const MIN_QUERY = 3
/** A list is indexed from this many complete listings on (D-13). */
export const INDEXABLE_FROM = 5
export const SITEMAP_PAGE = 1_000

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
export interface DirectorySummary {
  base: string
  singular: string
  plural: string
  schemaType: string
  fields: DirectoryField[]
  categories: Category[]
  sources: DirectorySource[]
  states: State[]
  total: number
  indexableCount: number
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

function listingPage(value: unknown): ListingPage {
  const raw = record(value)
  if (!Array.isArray(raw.items)) throw new SiteApiUnavailable('site API returned an unrecognised listing page')
  const total = count(raw.total)
  return {
    items: cards(raw.items),
    page: count(raw.page) || 1,
    pages: Math.max(1, Math.ceil(total / (count(raw.page_size) || 24))),
    total,
    completeTotal: count(raw.complete_total),
    state: place(raw.state),
    city: place(raw.city),
    category: readNamed([raw.category])[0] ?? null,
    categories: categories(raw.categories),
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
/** One per site that asked; its size is the number of sites with a directory. */
const budgets = new Map<string, MissBudget>()

function spend(site: string): void {
  let budget = budgets.get(site)
  if (!budget) budgets.set(site, (budget = new MissBudget(READS_PER_MINUTE)))
  if (!budget.allow(Date.now())) throw new SiteApiUnavailable(`directory read budget spent for ${site}`)
}

async function read<T>(site: string, path: string, parse: (data: unknown) => T): Promise<T | null> {
  const data = await getJson(`/sites/${encodeURIComponent(site)}/directory${path}`)
  return data === null ? null : parse(data)
}

/** A 404 while renewing drops the copy (a hidden listing), and is remembered for 30 s. */
function cached<T>(site: string, path: string, parse: (data: unknown) => T): Promise<Resolved<T>> {
  const key = `${site}:${path}`
  const now = Date.now()
  // Only a key with no usable copy costs budget; renewing one behind a reader does not.
  const isMiss = cache.lookup(key, now).value === null
  return resolveCached(
    cache as TenantCache<T>,
    key,
    async () => {
      if (isMiss) spend(site)
      return read(site, path, parse)
    },
    now,
    true,
    true,
  )
}

export const resolveDirectory = (site: string): Promise<Resolved<DirectorySummary>> => cached(site, '', summary)

export interface ListingQuery { state?: string; city?: string; category?: string; page: number }

export function resolveListings(site: string, query: ListingQuery): Promise<Resolved<ListingPage>> {
  const params = new URLSearchParams()
  if (query.category) params.set('category', query.category)
  if (query.state) params.set('state', query.state)
  if (query.city) params.set('city', query.city)
  params.set('page', String(query.page))
  return cached(site, `/listings?${params}`, listingPage)
}

/** Search results are never kept (D-16): a query is anyone's text, and keys are finite. */
export async function searchListings(site: string, q: string, page: number): Promise<Resolved<ListingPage>> {
  try {
    spend(site)
    const found = await read(site, `/listings?${new URLSearchParams({ q, page: String(page) })}`, listingPage)
    return found ? { outcome: 'resolved', value: found } : { outcome: 'absent' }
  } catch (err) {
    return { outcome: 'unavailable', reason: err instanceof Error ? err.message : String(err) }
  }
}

export const resolveListing = (site: string, slug: string): Promise<Resolved<ListingDetail>> =>
  cached(site, `/listings/${encodeURIComponent(slug)}`, detail)

export const resolveSitemapPage = (site: string, page: number): Promise<Resolved<SitemapPage>> =>
  cached(site, `/sitemap?page=${page}`, sitemapPage)

export const __testing = { cache, budgets, reset: () => { cache.reset(); budgets.clear() } }
