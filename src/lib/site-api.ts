/**
 * The only thing this site knows about `1platform-api`: its HTTP surface.
 *
 * Nothing here imports from that repository, and nothing here should. The two
 * are separate products with separate deploys; the contract between them is the
 * shape below and the URL it is fetched from.
 *
 * The types are written out rather than generated because writing them out is
 * what makes a contract change VISIBLE in a diff. A generated client updates
 * silently and the reviewer sees a lockfile.
 */

import type { SiteSocialLinks } from './social-links'

/** Closed values accepted by the API and safe to map to local code. */
export const DISPLAY_FONTS = [
  'space-grotesk',
  'instrument-serif',
  'system-serif',
  'system-sans',
  'system-mono',
  'manrope',
] as const

export type DisplayFont = (typeof DISPLAY_FONTS)[number]

export const HOME_TEMPLATES = [
  'platform-commerce',
  'service-lead',
  'photographic-service',
  // blog-sitio-de-marca-generado §23 E-1: the home IS the blog. Configured by
  // the site's editorial block in the Core, never by tenant code.
  'editorial-blog',
  // One Platform Apps: a portal of apps with a product page and legal pages per app.
  'apps-catalog',
] as const

export type HomeTemplate = (typeof HOME_TEMPLATES)[number]

/**
 * Published, tenant-owned brand assets.  These are deliberately separate from
 * `theme`: colours are tokens, while an icon or social card is a resource.
 * `null` means derive both assets from the tenant's existing brand fields.
 */
export interface SiteBrandAssets {
  icon?: string | null
  social_image?: string | null
  /**
   * The home-screen icon. Optional exactly like its two siblings: an API from
   * before this field means "derive", not "take the tenant offline".
   *
   * It is a THIRD field rather than a reuse of `icon` because the two are not
   * interchangeable. `icon` is free to be an SVG — tenant #1's is — and Safari
   * does not accept SVG for a touch icon, so a tenant declaring one would be
   * advertising an asset the device cannot draw.
   */
  apple_touch_icon?: string | null
}

/**
 * The tenant's UPLOADED logo (api#519): the fingerprint of a PNG the API stores
 * and serves at `/api/v1/sites/{slug}/logo/{sha256}.png`. This site re-serves it
 * from its own origin (`/brand/logo/<sha256>.png`) and derives the favicon, the
 * touch icon and the social card from it. Declared `brand_assets` still win.
 */
export interface SiteBrandLogo {
  sha256: string
  width: number
  height: number
}

const SHA256_HEX = /^[0-9a-f]{64}$/

/**
 * A usable logo or null — never a reason to take the tenant offline.
 *
 * Unlike the fields `isTenant` checks, a malformed `brand_logo` is IGNORED: the
 * site still renders, with its monogram. The logo is decoration; refusing the
 * whole manifest over it would turn one bad field into an outage.
 */
export function normalizeBrandLogo(value: unknown): SiteBrandLogo | null {
  if (!value || typeof value !== 'object') return null
  const v = value as Record<string, unknown>
  const positive = (n: unknown) => typeof n === 'number' && Number.isInteger(n) && n > 0
  if (typeof v.sha256 !== 'string' || !SHA256_HEX.test(v.sha256)) return null
  if (!positive(v.width) || !positive(v.height)) return null
  return { sha256: v.sha256, width: v.width as number, height: v.height as number }
}

/** The manifest, exactly as `GET /api/v1/sites/by-host` projects it. */
export interface SiteTenant {
  slug: string
  brand_name: string
  brand_mark: string | null
  brand_wordmark: string | null
  domain: string
  locales: string[]
  default_locale: string
  home_template: HomeTemplate
  theme: {
    accent: string
    accent_contrast: string
    display_font: DisplayFont
  }
  destinations: {
    docs: string | null
    app: string | null
    support: string | null
    status: string | null
  }
  // Optional during a rolling deploy: an API from before this additive field
  // means exactly the same as null (derive), not "take every tenant offline".
  brand_assets?: SiteBrandAssets | null
  /** The uploaded logo, or absent/null. Optional: an older API omits it. */
  brand_logo?: SiteBrandLogo | null
  /** Independent uploaded favicon. Older APIs omit this additive field. */
  brand_favicon?: SiteBrandLogo | null
  /**
   * The site's social profiles (WRS-04). Optional and outside `isTenant()` on
   * purpose, like `brand_assets`: an API from before the field omits it, and a
   * malformed value must switch off icons, never the tenant. Read it only
   * through `socialLinksOf()`, which re-runs the platform's rule.
   */
  social_links?: SiteSocialLinks | null
  pages: string[]
  /**
   * The Search Console ownership token, without the `.html` suffix, or null.
   * Served at `/<token>.html` to THIS tenant only — see
   * `src/pages/[token].html.ts` for why it stopped being a file in `public/`.
   */
  google_site_verification: string | null
  /**
   * Further tokens served BESIDE `google_site_verification`, each at
   * `/<token>.html` — added by the owner's Search Console connection when the
   * main one already holds somebody else's proof (1platform.pro, 2026-10-29).
   * Optional: an API that predates the field omits it.
   */
  google_site_verifications?: string[] | null
  indexable: boolean
  /**
   * ISO 3166-1 alpha-2 country the site addresses (`GT`), or absent/null when
   * the manifest does not say. Only used to qualify `og:locale` (`es_GT`); an
   * API from before this field omits it, which means exactly today's output.
   */
  region?: string | null
  /**
   * The Tag Manager web container this site loads (`GTM-XXXXXXX`), or
   * absent/null for none. Optional and outside `isTenant()` like `region`: an
   * older API omits it, and a malformed value switches the container off,
   * never the tenant. Read it only through `tagManagerIdOf()`.
   */
  tag_manager_id?: string | null
  /**
   * Measurement id (`G-XXXXXXXX`) of the traffic analytics connected to this
   * site from the panel, or absent/null for none. Derived by the API on every
   * read; optional and outside `isTenant()` like `tag_manager_id`. Read it only
   * through `analyticsIdOf()`.
   */
  analytics_measurement_id?: string | null
  /**
   * The host this request should be redirected to, or absent/null when it
   * should be served here.
   *
   * Only ever set when the request arrived on the site's PLATFORM address
   * (`<slug>.1platform.pro`) while its confirmed primary domain is something
   * else — the site moved onto its own domain and this address is now the old
   * one. The API computes it from the stored manifest and never echoes the
   * requested host back, so this is not a place a caller can inject a
   * destination.
   *
   * Optional, in both directions and on purpose: an API from before this field
   * omits it, and a site that is not redirecting sends null. Neither is
   * "take the tenant offline", which is why `isTenant()` does not require it.
   */
  redirect_to?: string | null
}

/**
 * Where the API lives.
 *
 * Read at CALL time, not at module load. Module scope in a long-lived server
 * runs once, at import, which in a container is before anything interesting has
 * happened — and it makes the value impossible to change in a test without
 * reloading the module.
 *
 * ⚠️ OPS: nothing gives the container this value yet. `docker-compose.prod.yml`
 * declares no `environment:` and no `env_file:`, and the deploy writes an empty
 * `.env.prod`. F5 has to add that channel; until it does, production falls back
 * to the public API host below, which is correct but leaves QA unable to point
 * at a QA API. That is a known, named gap rather than a silent default.
 */
export function apiBaseUrl(): string {
  const configured =
    typeof process !== 'undefined' ? process.env?.SITE_API_BASE_URL : undefined
  let base = configured || 'https://api.1platform.pro'
  while (base.endsWith('/')) base = base.slice(0, -1)
  return base
}

/** How long the site waits for the API before giving up on one attempt. */
export const API_TIMEOUT_MS = 3_000

export class SiteApiUnavailable extends Error {
  constructor(
    message: string,
    readonly cause?: unknown,
  ) {
    super(message)
    this.name = 'SiteApiUnavailable'
  }
}

/**
 * Resolve a host to its manifest.
 *
 * Three outcomes, deliberately distinct, because collapsing any two of them is
 * how a site starts serving the wrong thing:
 *
 *   a manifest   the host resolves and is published
 *   null         the API answered, and said no such published site (404)
 *   throws       the API did not answer, or answered something unusable
 *
 * The third is NOT the second. "We could not ask" must never render as "this
 * domain does not exist" — that would turn an API blip into every tenant's site
 * disappearing, with a 404 that looks deliberate.
 */
export async function fetchTenantByHost(host: string, signal?: AbortSignal): Promise<SiteTenant | null> {
  const url = `${apiBaseUrl()}/api/v1/sites/by-host?host=${encodeURIComponent(host)}`

  let response: Response
  const timeout = AbortSignal.timeout(API_TIMEOUT_MS)
  try {
    response = await fetch(url, {
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      headers: { accept: 'application/json' },
    })
  } catch (cause) {
    throw new SiteApiUnavailable(`could not reach the site API for host ${host}`, cause)
  }

  if (response.status === 404) return null
  if (!response.ok) {
    // 429 lands here too, and it must: being rate-limited is "could not ask",
    // not "does not exist". Answering 404 on a 429 would make a burst of traffic
    // look like the tenant was deleted.
    throw new SiteApiUnavailable(`site API answered ${response.status} for host ${host}`)
  }

  let body: unknown
  try {
    body = await response.json()
  } catch (cause) {
    throw new SiteApiUnavailable(`site API returned a body that is not JSON for host ${host}`, cause)
  }

  const tenant = unwrap(body)
  if (!isTenant(tenant)) {
    // A 200 whose shape we do not recognise is an unusable answer, not an
    // absent tenant. Rendering half a manifest is the outcome D-22 forbids.
    throw new SiteApiUnavailable(`site API returned an unrecognised manifest for host ${host}`)
  }
  return { ...tenant, brand_logo: normalizeBrandLogo(tenant.brand_logo), brand_favicon: normalizeBrandLogo(tenant.brand_favicon) }
}

/** The API wraps success payloads; accept both shapes rather than guess. */
function unwrap(body: unknown): unknown {
  if (body && typeof body === 'object' && 'data' in (body as Record<string, unknown>)) {
    return (body as Record<string, unknown>).data
  }
  return body
}

/**
 * A structural check, not a cast.
 *
 * `as SiteTenant` would compile and then hand `undefined` to the renderer, which
 * is how a page ends up with the literal string "undefined" in its title. Every
 * field the layout actually reads is verified present and of the right type.
 */
export function isTenant(value: unknown): value is SiteTenant {
  if (!value || typeof value !== 'object') return false
  const t = value as Record<string, unknown>
  const str = (v: unknown) => typeof v === 'string' && v.length > 0
  const strOrNull = (v: unknown) => v === null || typeof v === 'string'

  if (!str(t.slug) || !str(t.brand_name) || !str(t.domain)) return false
  if (!strOrNull(t.brand_mark) || !strOrNull(t.brand_wordmark)) return false
  if (!strOrNull(t.google_site_verification)) return false
  const extras = t.google_site_verifications
  if (extras !== undefined && extras !== null) {
    if (!Array.isArray(extras) || !extras.every((v) => typeof v === 'string')) return false
  }
  const assets = t.brand_assets
  if (assets !== undefined && assets !== null) {
    if (!assets || typeof assets !== 'object') return false
    const a = assets as Record<string, unknown>
    if ('icon' in a && !strOrNull(a.icon)) return false
    if ('social_image' in a && !strOrNull(a.social_image)) return false
    if ('apple_touch_icon' in a && !strOrNull(a.apple_touch_icon)) return false
  }
  if (!Array.isArray(t.locales) || t.locales.length === 0 || !t.locales.every(str)) return false
  if (!str(t.default_locale)) return false
  if (!(HOME_TEMPLATES as readonly unknown[]).includes(t.home_template)) return false
  if (typeof t.indexable !== 'boolean') return false
  if (!Array.isArray(t.pages) || !t.pages.every((p) => typeof p === 'string')) return false

  const theme = t.theme as Record<string, unknown> | undefined
  if (!theme || !str(theme.accent) || !str(theme.accent_contrast)) return false
  if (!(DISPLAY_FONTS as readonly unknown[]).includes(theme.display_font)) return false

  const dest = t.destinations as Record<string, unknown> | undefined
  if (!dest) return false
  for (const key of ['docs', 'app', 'support', 'status']) {
    if (!strOrNull(dest[key])) return false
  }
  return true
}

/** The shape the API enforces on a verification token. Checked again here
 *  because the token becomes a URL segment and a `text/html` body. */
const VERIFICATION_TOKEN = /^[A-Za-z0-9_-]{1,120}$/

/**
 * Every Search Console token THIS tenant declares: the main one and the ones
 * served beside it. The one answer for the route that serves them and for the
 * gate that lets their addresses through — two lists would drift.
 */
export function declaredVerificationTokens(
  tenant: Pick<SiteTenant, 'google_site_verification' | 'google_site_verifications'>,
): string[] {
  const all = [tenant.google_site_verification, ...(tenant.google_site_verifications ?? [])]
  return [...new Set(all.filter((t): t is string => typeof t === 'string' && VERIFICATION_TOKEN.test(t)))]
}
