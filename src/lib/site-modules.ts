/**
 * What a content site has switched on, as the Core publishes it in the `modules` key of
 * the editorial read (sitios-de-contenido-monetizables D-3).
 *
 * TOLERANT BLOCK BY BLOCK, and that is the contract: an API from before the epic omits
 * the key, a newer one may add blocks this build does not know, and a stored block can be
 * rotten. Each of those switches off ITS block and nothing else; the page always renders.
 * The Core validates on write; every value that reaches a script address, a `Location`
 * header or an `href` is checked again here, because this is the side that emits it.
 *
 * Pure: no I/O and no imports that drag a stylesheet into an editorial bundle.
 */

/** `pub-` and sixteen digits, the only form that is stored (D-4). */
const PUBLISHER_ID = /^pub-[0-9]{16}$/
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export const STANDARD_PAGE_KEYS = ['about', 'contact', 'faq', 'privacy'] as const
export type StandardPageKey = (typeof STANDARD_PAGE_KEYS)[number]

/** Today's home, in today's order. `directory` and `store` draw nothing until switched on. */
export const HOME_SECTIONS = ['hero', 'paths', 'recent', 'directory', 'store', 'cta', 'newsletter'] as const
export type HomeSection = (typeof HOME_SECTIONS)[number]
const REQUIRED_SECTIONS: readonly HomeSection[] = ['hero', 'recent']

export const CARD_STYLES = ['border', 'flat', 'soft'] as const
export type CardStyle = (typeof CARD_STYLES)[number]

/** `magazine` = the preset as it always was. `answers` = the light, search-first pages of
 * `render/editorial-answers`. An API that does not send it, or an unknown value, is `magazine`. */
export const STRUCTURES = ['magazine', 'answers'] as const
export type Structure = (typeof STRUCTURES)[number]

/** schema.org types a listing may claim: the value reaches JSON-LD, so the list is closed. */
const SCHEMA_TYPES = new Set([
  'LocalBusiness', 'MedicalClinic', 'Dentist', 'Restaurant', 'LodgingBusiness', 'Store', 'ProfessionalService',
  'AutoRepair', 'BeautySalon', 'SportsActivityLocation', 'EducationalOrganization',
])
export const schemaTypeOf = (value: unknown): string =>
  typeof value === 'string' && SCHEMA_TYPES.has(value) ? value : 'LocalBusiness'

export interface Referral { name: string; url: string; label: string }
export interface StoreProduct { title: string; url: string }
export interface DirectoryModule {
  base: string
  singular: string
  plural: string
  schemaType: string
  categories: { id: string; name: string }[]
  indexableCount: number
}

export interface SiteModules {
  ads: { publisherId: string } | null
  /** `themed` = the owner saved a theme and it is usable; without it the preset is untouched. */
  layout: { themed: boolean; cardStyle: CardStyle; homeSections: readonly HomeSection[]; structure: Structure }
  pages: { key: StandardPageKey; title: string }[]
  referrals: Referral[]
  store: { products: StoreProduct[] } | null
  directory: DirectoryModule | null
}

type Raw = Record<string, unknown>
const record = (v: unknown): Raw | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : null)
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
export const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v : null)
export const isSlug = (v: unknown): v is string => typeof v === 'string' && SLUG.test(v)

/** https, with a host and without credentials — refused, never repaired. */
export function outboundUrl(value: unknown): string | null {
  if (typeof value !== 'string' || /[\s\\\u0000-\u001f\u007f]/.test(value)) return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname && !url.username && !url.password ? value : null
  } catch {
    return null
  }
}

function readAds(raw: unknown): SiteModules['ads'] {
  const id = record(raw)?.publisher_id
  return typeof id === 'string' && PUBLISHER_ID.test(id) ? { publisherId: id } : null
}

/** A list that repeats, names an unknown section or drops a required one is unusable. */
function readSections(raw: unknown): readonly HomeSection[] | null {
  const sections = list(raw)
  const known = sections.every((s) => (HOME_SECTIONS as readonly unknown[]).includes(s))
  const complete = REQUIRED_SECTIONS.every((s) => sections.includes(s))
  return known && complete && new Set(sections).size === sections.length ? (sections as HomeSection[]) : null
}

function readLayout(raw: unknown): SiteModules['layout'] {
  const block = record(raw)
  const style = CARD_STYLES.find((s) => s === block?.card_style)
  const sections = readSections(block?.home_sections)
  return { themed: Boolean(style && sections), cardStyle: style ?? 'border', homeSections: sections ?? HOME_SECTIONS, structure: STRUCTURES.find((s) => s === block?.structure) ?? 'magazine' }
}

function readPages(raw: unknown): SiteModules['pages'] {
  return list(raw).flatMap((item) => {
    const page = record(item)
    const title = text(page?.title)
    const key = page?.key
    return title && (STANDARD_PAGE_KEYS as readonly unknown[]).includes(key) ? [{ key: key as StandardPageKey, title }] : []
  })
}

function readReferrals(raw: unknown): Referral[] {
  return list(raw).flatMap((item) => {
    const referral = record(item)
    const url = outboundUrl(referral?.url)
    return isSlug(referral?.name) && url ? [{ name: referral.name, url, label: text(referral.label) ?? referral.name }] : []
  })
}

function readStore(raw: unknown): SiteModules['store'] {
  const products = list(record(raw)?.products).flatMap((item) => {
    const product = record(item)
    const title = text(product?.title)
    const url = outboundUrl(product?.url)
    return title && url ? [{ title, url }] : []
  })
  return products.length > 0 ? { products: products.slice(0, 8) } : null
}

/** `{id, name}` pairs, as categories travel everywhere in the directory contract. */
export function readNamed(raw: unknown): { id: string; name: string }[] {
  return list(raw).flatMap((item) => {
    const entry = record(item)
    const name = text(entry?.name)
    return isSlug(entry?.id) && name ? [{ id: entry.id, name }] : []
  })
}

function readDirectory(raw: unknown): DirectoryModule | null {
  const block = record(raw)
  const singular = text(block?.singular)
  const plural = text(block?.plural)
  if (!block || !isSlug(block.base) || !singular || !plural) return null
  const count = block.indexable_count
  return {
    base: block.base,
    singular,
    plural,
    schemaType: schemaTypeOf(block.schema_type),
    categories: readNamed(block.categories),
    indexableCount: typeof count === 'number' && Number.isInteger(count) && count > 0 ? count : 0,
  }
}

export function readModules(raw: unknown): SiteModules {
  const modules = record(raw)
  return {
    ads: readAds(modules?.ads),
    layout: readLayout(modules?.layout),
    pages: readPages(modules?.pages),
    referrals: readReferrals(modules?.referrals),
    store: readStore(modules?.store),
    directory: readDirectory(modules?.directory),
  }
}

/** The modules of an editorial block, or everything off when there is no block. */
export const modulesOf = (editorial: { modules?: unknown } | null | undefined): SiteModules => readModules(editorial?.modules)
