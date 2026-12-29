/**
 * What the directory pages compute from a listing: addresses, links, opening hours, dates
 * and structured data. Pure — no I/O, no clock: «open now» is `open-now.ts`, in the browser.
 */
import { addSegment, categorySegment, type DirectoryRoute } from './module-routes'
import { DAYS, INDEXABLE_FROM, type Comparison, type Day, type Hours, type Listing, type ListingCard } from './site-directory'

// ── addresses (D-12) ────────────────────────────────────────────────────────
export function directoryPath(base: string, locale: string, route: DirectoryRoute): string {
  const segments = (() => {
    switch (route.kind) {
      case 'home': return []
      case 'add': return [addSegment(locale)]
      case 'state': return [route.state]
      case 'city': return [route.state, route.city]
      case 'listing': return [route.state, route.city, route.listing]
      case 'category': return [categorySegment(locale), route.category]
      case 'category-city': return [categorySegment(locale), route.category, route.state, route.city]
    }
  })()
  return `/${[base, ...segments].join('/')}/`
}

export const listingPath = (base: string, l: Pick<ListingCard, 'slug' | 'state' | 'city'>): string =>
  directoryPath(base, '', { kind: 'listing', state: l.state.slug, city: l.city.slug, listing: l.slug })

/** Page 1 with enough complete listings. Everything after it is `noindex, follow` (D-12, D-13). */
export const isIndexableList = (completeTotal: number, page: number): boolean => page === 1 && completeTotal >= INDEXABLE_FROM

/** The lines of a comparison with something to say: not those nobody meets, nor hours without hours. */
export type ComparisonKey = 'saturday' | 'sunday' | 'early' | 'late' | 'whatsapp'
export function comparisonLines(c: Comparison): { key: ComparisonKey; count: number; of: number }[] {
  const ofHours = (['saturday', 'sunday', 'early', 'late'] as const).map((key) => ({ key, count: c[key], of: c.withHours }))
  return [...ofHours, { key: 'whatsapp' as const, count: c.whatsapp, of: c.total }].filter((x) => x.count > 0 && x.of > 1)
}

/** `?page=` as a page number; anything else is page 1. */
export function pageOf(params: URLSearchParams): number {
  const raw = params.get('page') ?? ''
  return /^[1-9][0-9]{0,3}$/.test(raw) ? Math.min(1000, Number(raw)) : 1
}

export const capitalise = (words: string): string => words.charAt(0).toLocaleUpperCase() + words.slice(1)

// ── links ───────────────────────────────────────────────────────────────────
/** Country codes this can group for reading; any other number is shown as it is stored. */
const GROUPS: Record<string, number[]> = {
  '1': [3, 3, 4], '34': [3, 3, 3], '52': [3, 3, 4], '57': [3, 3, 4],
  '502': [4, 4], '503': [4, 4], '504': [4, 4], '505': [4, 4], '506': [4, 4], '507': [4, 4],
}

/** Mexico: only these area codes have two digits; the rest have three. */
const MX_SHORT_AREA = /^52(?:33|55|56|81)/

export function readablePhone(phone: string): string {
  const digits = phone.slice(1)
  for (const [code, usual] of Object.entries(GROUPS)) {
    const groups = MX_SHORT_AREA.test(digits) && code === '52' ? [2, 4, 4] : usual
    if (!digits.startsWith(code) || digits.length !== code.length + groups.reduce((a, b) => a + b, 0)) continue
    let at = code.length
    return [`+${code}`, ...groups.map((n) => digits.slice(at, (at += n)))].join(' ')
  }
  return phone
}

export const whatsappUrl = (phone: string): string => `https://wa.me/${phone.slice(1)}`

/** The universal map link: it opens the phone's map app, or a browser. `null` with nothing to point at. */
export function mapUrl(l: Pick<Listing, 'name' | 'address' | 'city' | 'state' | 'lat' | 'lng'>): string | null {
  const query =
    l.lat !== null && l.lng !== null ? `${l.lat},${l.lng}`
    : l.address ? [l.name, l.address, l.city.name, l.state.name].join(', ')
    : null
  return query && `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query })}`
}

/** 340 → «350 m», 1240 → «1.2 km». Rounded: it is a straight line, not a route. */
export function readableDistance(metres: number): string {
  if (metres < 975) return `${Math.max(50, Math.round(metres / 50) * 50)} m`
  return `${Math.round(metres / 100) / 10} km`
}

/** What a reader sees of an address: its host. */
export const hostOf = (url: string): string => new URL(url).hostname.replace(/^www\./, '')

// ── opening hours ───────────────────────────────────────────────────────────
export interface HoursRow {
  from: Day
  to: Day
  /** Empty = nothing is known about those days, which is not the same as closed. */
  spans: { opens: string; closes: string; allDay: boolean }[]
}
export interface HoursTable { label: string | null; rows: HoursRow[] }

/** One table per label, with neighbouring days of equal hours in one row. */
export function hoursTables(blocks: readonly Hours[]): HoursTable[] {
  const labels = [...new Set(blocks.map((b) => b.label))].sort((a, b) => Number(a !== null) - Number(b !== null))
  return labels.map((label) => {
    const rows: HoursRow[] = []
    for (const day of DAYS) {
      const spans = blocks
        .filter((b) => b.label === label && b.days.includes(day))
        .map((b) => ({ opens: b.opens ?? '', closes: b.closes ?? '', allDay: b.allDay }))
        .sort((a, b) => a.opens.localeCompare(b.opens))
      const last = rows.at(-1)
      if (last && JSON.stringify(last.spans) === JSON.stringify(spans)) last.to = day
      else rows.push({ from: day, to: day, spans })
    }
    // A named schedule (emergencies) only speaks of the days it names.
    return { label, rows: label === null ? rows : rows.filter((r) => r.spans.length > 0) }
  })
}

// ── structured data ─────────────────────────────────────────────────────────
const SCHEMA_DAYS: Record<Day, string> = {
  mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday',
}

/** JSON for a `<script>`: nothing a value contains can close it or open another (T-21). */
export const safeJson = (value: unknown): string =>
  JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)

/** Only what the page shows. No rating, no price, no coordinates: none of them is on it. */
export function listingJsonLd(l: Listing, schemaType: string, url: string, country: string | null | undefined): Record<string, unknown> {
  const hours = l.hours.filter((h) => h.label === null)
  return {
    '@context': 'https://schema.org',
    '@type': schemaType,
    '@id': url,
    name: l.name,
    ...(l.description && { description: l.description }),
    address: {
      '@type': 'PostalAddress',
      ...(l.address && { streetAddress: l.address }),
      addressLocality: l.city.name,
      addressRegion: l.state.name,
      ...(country && /^[A-Z]{2}$/.test(country) && { addressCountry: country }),
    },
    ...(l.phones.length > 0 && { telephone: l.phones.length === 1 ? l.phones[0] : l.phones }),
    ...(l.website && { url: l.website }),
    ...(hours.length > 0 && {
      openingHoursSpecification: hours.map((h) => ({
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: h.days.map((d) => SCHEMA_DAYS[d]),
        opens: h.allDay ? '00:00' : h.opens,
        closes: h.allDay ? '23:59' : h.closes,
      })),
    }),
  }
}

export interface Crumb { name: string; path: string }

export const breadcrumbJsonLd = (crumbs: readonly Crumb[], origin: string): Record<string, unknown> => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: `${origin}${c.path}` })),
})
