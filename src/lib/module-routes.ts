/**
 * The addresses a site has because of a MODULE (D-21): `/ads.txt`, `/ir/<name>/`,
 * `/sitemap-d-<n>.xml`, the standard pages and the directory.
 *
 * Apart from `site-routes.ts` on purpose. `isPublishedRequest` is synchronous and cannot
 * know a directory's `base`, and `physicalRouteOf` translates by language, which would
 * send a customer's `/privacidad/` to the PLATFORM's legal page. Neither is touched: this
 * answers first, only for `editorial-blog`, and `none` means "today's path".
 *
 * The address is filtered by SHAPE before anything is read, so the blog's fixed routes
 * cost nothing new. What passes reads the modules of the cached editorial block — the one
 * that visit was about to ask for anyway.
 *
 * Do not import `site-routes` here: editorial pages import this module, and that one
 * drags the platform's stylesheets into their bundle.
 */
import reserved from '../data/reserved_site_paths.json' with { type: 'json' }
import type { SiteTenant } from './site-api'
import { MODULES_MAX_AGE_MS, resolveEditorialWithin } from './site-blog'
import { localeForRequest, makeLocalizePath } from './site-locale'
import { STANDARD_PAGE_KEYS, isSlug, modulesOf, type SiteModules, type StandardPageKey } from './site-modules'

const RESERVED = new Set<string>(reserved)

export type ModulesFound = { outcome: 'resolved'; modules: SiteModules } | { outcome: 'unavailable' }

/** The modules of a site in one language (its default when omitted). No editorial block = all off. */
export async function resolveModules(tenant: SiteTenant, locale: string = tenant.default_locale): Promise<ModulesFound> {
  const editorial = await resolveEditorialWithin(tenant.slug, locale, MODULES_MAX_AGE_MS)
  if (editorial.outcome === 'unavailable') {
    console.warn('[modules] unavailable slug=%s reason=%s', tenant.slug, editorial.reason)
    return { outcome: 'unavailable' }
  }
  return { outcome: 'resolved', modules: modulesOf(editorial.outcome === 'resolved' ? editorial.value : null) }
}

/** What a directory address asks for, once split (D-12). */
export type DirectoryRoute =
  | { kind: 'home' }
  | { kind: 'add' }
  | { kind: 'state'; state: string }
  | { kind: 'city'; state: string; city: string }
  | { kind: 'category'; category: string }
  | { kind: 'category-city'; category: string; state: string; city: string }
  | { kind: 'listing'; state: string; city: string; listing: string }

/** The segment categories live under, in the language of the directory. */
export const categorySegment = (locale: string): string => (locale === 'en' ? 'category' : 'categoria')
/** The page that asks for a listing. The Core accepts no state with either name. */
export const addSegment = (locale: string): string => (locale === 'en' ? 'add' : 'agregar')
const CATEGORY_SEGMENTS = new Set(['categoria', 'category'])

/** The longest each name can be in the Core; past it the address names nothing. */
const MAX_PLACE = 60
const MAX_CATEGORY = 40
const MAX_LISTING = 100

/** `null` when the segments are not a directory address at all. */
export function parseDirectory(rest: readonly string[], locale: string): DirectoryRoute | null {
  const route = splitDirectory(rest, locale)
  if (!route) return null
  const { state = '', city = '', category = '', listing = '' } = route as Partial<Record<'state' | 'city' | 'category' | 'listing', string>>
  const fits = state.length <= MAX_PLACE && city.length <= MAX_PLACE && category.length <= MAX_CATEGORY && listing.length <= MAX_LISTING
  return fits ? route : null
}

function splitDirectory(rest: readonly string[], locale: string): DirectoryRoute | null {
  if (rest.length === 0) return { kind: 'home' }
  const [first, second, third, fourth] = rest
  if (CATEGORY_SEGMENTS.has(first)) {
    if (first !== categorySegment(locale)) return null
    if (rest.length === 2) return { kind: 'category', category: second }
    if (rest.length === 4) return { kind: 'category-city', category: second, state: third, city: fourth }
    return null
  }
  if (rest.length === 1 && first === addSegment(locale)) return { kind: 'add' }
  if (rest.length === 1) return { kind: 'state', state: first }
  if (rest.length === 2) return { kind: 'city', state: first, city: second }
  if (rest.length === 3) return { kind: 'listing', state: first, city: second, listing: third }
  return null
}

type Shape =
  | { stage: 'early'; kind: 'file' }
  | { stage: 'early'; kind: 'referral'; name: string }
  | { stage: 'page'; kind: 'standard'; key: StandardPageKey }
  | { stage: 'page'; kind: 'directory'; base: string; route: DirectoryRoute }

const SITEMAP_FILE = /^\/sitemap-d-[1-9][0-9]{0,3}\.xml$/
const REFERRAL = /^\/ir\/([a-z0-9]+(?:-[a-z0-9]+)*)\/$/

/** Could a module own this address? Pure; reads nothing. */
export function moduleShapeOf(pathname: string, tenant: SiteTenant): Shape | null {
  if (tenant.home_template !== 'editorial-blog') return null
  if (pathname === '/ads.txt' || SITEMAP_FILE.test(pathname)) return { stage: 'early', kind: 'file' }
  const referral = REFERRAL.exec(pathname)
  if (referral) return { stage: 'early', kind: 'referral', name: referral[1] }

  const locale = localeForRequest(pathname, tenant)
  const localise = makeLocalizePath(tenant)
  const key = STANDARD_PAGE_KEYS.find((k) => localise(`/${k}/`, locale) === pathname)
  if (key) return { stage: 'page', kind: 'standard', key }

  // The directory exists only in the main language, without a prefix: an address of any
  // other language starts with its code, and every language code is a reserved name.
  if (!pathname.endsWith('/')) return null
  const [base, ...rest] = pathname.slice(1, -1).split('/')
  if (!isSlug(base) || RESERVED.has(base) || !rest.every(isSlug)) return null
  const route = parseDirectory(rest, locale)
  return route && { stage: 'page', kind: 'directory', base, route }
}

export type ModuleRoute =
  | { outcome: 'none' }
  | { outcome: 'unavailable' }
  /** `physical: null` = the address is already the file that serves it. */
  | { outcome: 'serve'; physical: string | null; directory?: DirectoryRoute }

const NONE: ModuleRoute = { outcome: 'none' }
const RENDER = '/render/editorial-blog'
const ANSWERS_RENDER = '/render/editorial-answers'

/** Does this site's module own the address? Pure: shape and modules in, route out. */
export function matchModuleRoute(shape: Shape, modules: SiteModules): ModuleRoute {
  switch (shape.kind) {
    case 'file':
      return { outcome: 'serve', physical: null }
    case 'referral':
      return modules.referrals.some((r) => r.name === shape.name) ? { outcome: 'serve', physical: null } : NONE
    case 'standard':
      return modules.pages.some((p) => p.key === shape.key) ? { outcome: 'serve', physical: shape.key === 'faq' && modules.layout.structure === 'answers' ? `${ANSWERS_RENDER}/faq/` : `${RENDER}/page/${shape.key}/` } : NONE
    case 'directory': {
      if (modules.directory?.base !== shape.base) return NONE
      const page = shape.route.kind === 'home' ? '' : shape.route.kind === 'add' ? 'add/' : shape.route.kind === 'listing' ? 'listing/' : 'list/'
      return { outcome: 'serve', physical: `${RENDER}/directory/${page}`, directory: shape.route }
    }
  }
}

/**
 * The middleware's question, asked twice: `early` before the site's copy is fetched (those
 * answers need no texts) and `page` right before rendering.
 */
export async function moduleRouteFor(pathname: string, tenant: SiteTenant, stage: Shape['stage']): Promise<ModuleRoute> {
  const shape = moduleShapeOf(pathname, tenant)
  if (!shape || shape.stage !== stage) return NONE
  // `/ads.txt` and the sitemap files answer their own 404/503 as files, not as pages.
  if (shape.kind === 'file') return { outcome: 'serve', physical: null }
  const found = await resolveModules(tenant, localeForRequest(pathname, tenant))
  return found.outcome === 'unavailable' ? found : matchModuleRoute(shape, found.modules)
}

/**
 * The physical home, library or article for the structure the site's theme chose. They are
 * separate files, not a branch inside a page: Astro links every stylesheet a page COULD
 * use, and the point of `answers` is not to download the other one. Without the modules
 * the page is the usual one, which says itself what failed.
 */
export async function structuredRoute(physical: string, tenant: SiteTenant, locale: string): Promise<string> {
  if (!physical.startsWith(`${RENDER}/`)) return physical
  const found = await resolveModules(tenant, locale)
  return found.outcome === 'resolved' && found.modules.layout.structure === 'answers'
    ? `${ANSWERS_RENDER}${physical.slice(RENDER.length)}`
    : physical
}
