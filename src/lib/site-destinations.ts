/**
 * The tenant's outbound destinations, as data (D-7).
 *
 * WHY A HELPER AND NOT JUST `locals.tenant.destinations`
 * ------------------------------------------------------
 * Most call sites do not want the bare URL — they want the app with an intent
 * (`?intent=store`) or the docs with a sub-path (`api-docs`). Written by hand
 * that becomes `https://app.1platform.pro/app/?intent=store` in thirty-two
 * places, which is exactly what it WAS: measured across `src/page-content/`,
 * 32 literal destination URLs in 15 files, none of them reading the manifest.
 *
 * Two of those leaked to other tenants the day they were written, because the
 * pages carrying them are pages EVERY tenant renders: the commerce CTA on the
 * home, and the docs link on the 404 page. The other thirty sit on pages only
 * the platform publishes, so `SiteTenant.pages` hides them today — which makes
 * them latent rather than fixed, and the reason to convert them all rather than
 * only the two that showed up on a probe.
 *
 * ABSENCE IS AN ANSWER (D-7)
 * --------------------------
 * These return `null` for a tenant that has no such destination, and the caller
 * renders nothing. Not an empty href, not a disabled button, and above all not
 * the platform's own URL as a "sensible default" — a clinic linking to
 * `app.1platform.pro` is the leak this epic exists to close, wearing the
 * costume of a fallback.
 */

import type { SiteTenant } from './site-api'

type DestinationLocals = { tenant: SiteTenant }

/** Explicit origin-to-origin substitutions for an isolated preview/QA environment.
 * An absent mapping preserves the tenant's destination; it never invents one. */
export function environmentDestination(destination: string): string {
  const original = new URL(destination)
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(original.hostname) || original.hostname.endsWith('.localhost')
  if ((original.protocol !== 'https:' && !(original.protocol === 'http:' && local)) || original.username || original.password) throw new Error('Invalid tenant destination')
  const raw = typeof process !== 'undefined' ? process.env?.SITE_DESTINATION_ORIGINS : undefined
  if (!raw) return destination
  const mappings: unknown = JSON.parse(raw)
  if (!mappings || typeof mappings !== 'object' || Array.isArray(mappings)) throw new Error('Invalid destination origin map')
  const replacement = (mappings as Record<string, unknown>)[original.origin]
  if (replacement === undefined) return destination
  if (typeof replacement !== 'string') throw new Error('Invalid destination origin')
  const target = new URL(replacement)
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) || target.hostname.endsWith('.localhost')
  if ((target.protocol !== 'https:' && !(target.protocol === 'http:' && loopback)) || target.username || target.password || target.pathname !== '/' || target.search || target.hash) throw new Error('Invalid destination origin')
  return `${target.origin}${original.pathname}${original.search}${original.hash}`
}

export function supportUrl(locals: DestinationLocals): string | null {
  const destination = locals.tenant.destinations.support
  return destination ? environmentDestination(destination) : null
}

/**
 * The tenant's product, optionally carrying an intent.
 *
 * The intent survives because it is a real product behaviour — the dashboard
 * reads `?intent=` to open on the right module — and dropping it in the name of
 * tidiness would silently change where a visitor lands.
 */
export function appUrl(locals: DestinationLocals, intent?: string): string | null {
  const base = locals.tenant.destinations.app
  if (!base) return null
  if (!intent) return environmentDestination(base)
  // `new URL` rather than concatenation: a tenant may store an app URL that
  // already carries a query string or lacks a trailing slash, and string
  // arithmetic on either produces a link that 404s at the other end.
  const url = new URL(base)
  url.searchParams.set('intent', intent)
  return environmentDestination(url.toString())
}

/** The tenant's developer documentation, optionally a sub-path of it. */
export function docsUrl(locals: DestinationLocals, path?: string): string | null {
  const base = locals.tenant.destinations.docs
  if (!base) return null
  return environmentDestination(path ? new URL(path, base).toString() : base)
}

/**
 * The ONE way to open an account, as a call-to-action.
 *
 * The header and the footer already sent visitors to the tenant's support
 * channel first and to the panel only when there is none. Pages that said
 * "Start free" pointed at the panel's sign-in instead, which has no sign-up
 * (`/auth/sign-up` does not exist) and promised a price nobody publishes. Every
 * "open an account" button now follows the chrome's rule, so a tenant has a
 * single way in (2026-12-02).
 *
 * The label is the first one the tenant's copy actually carries — the
 * commerce chrome says `cta.scheduleDemo`, the infrastructure chrome
 * `site.cta` — because `t()` throws on a key the copy lacks, and a support
 * channel with no words for it falls back to the panel rather than to a
 * button with no label.
 */
const SUPPORT_CTA_KEYS = ['cta.scheduleDemo', 'site.cta'] as const

export function signUpCta(
  locals: DestinationLocals & { messages?: Record<string, string> },
  t: (key: string) => string,
): { label: string; href: string } | undefined {
  const support = supportUrl(locals)
  const copy = locals.messages ?? {}
  const key = SUPPORT_CTA_KEYS.find((k) => Object.hasOwn(copy, k) && copy[k] !== '')
  if (support && key) return { label: t(key), href: support }
  return ctaTo(t('cta.getStarted'), appUrl(locals))
}

/**
 * A call-to-action, or nothing at all.
 *
 * The chrome components take `primaryCta?: { label, href }` and already render
 * nothing when it is absent. This is the adapter between "the tenant has no
 * such destination" (`null`) and that shape (`undefined`), written once so the
 * fourteen call sites do not each invent a ternary — and so the D-7 rule reads
 * the same way everywhere: no destination, no element.
 */
export function ctaTo(
  label: string,
  href: string | null,
): { label: string; href: string } | undefined {
  return href ? { label, href } : undefined
}

/**
 * Where "order my plates" leads: the tenant's panel sign-in, carrying the
 * in-panel order form as `next` so a visitor lands on it after signing in
 * (epic vertical-placas-nfc, D-11). `/auth/sign-up` does not exist, so it is
 * the login route. `null` when the tenant has no panel; the caller renders no
 * CTA, never a default.
 */
export function plateOrderUrl(locals: DestinationLocals): string | null {
  const base = locals.tenant.destinations.app
  if (!base) return null
  // RELATIVE to the app base, never root-absolute: the base carries the
  // panel's basename (`https://app.1platform.pro/app/`) and the login lives
  // under it. `new URL('/auth/login', base)` would drop `/app/` and land the
  // merchant on a page the panel does not serve. A base without its trailing
  // slash would lose its last segment the same way, so one is added first.
  const root = new URL(base)
  // The base may ALREADY be the sign-in (PROD's `oneplatform` publishes
  // `https://app.1platform.pro/app/auth/login`, the same URL every «Sign in»
  // link uses): then it is the login as is. Appending `auth/login` to it gave
  // `/app/auth/login/auth/login`, a page the panel does not serve.
  const alreadyLogin = /\/auth\/login\/?$/.test(root.pathname)
  if (!root.pathname.endsWith('/')) root.pathname = `${root.pathname}/`
  const url = alreadyLogin ? new URL(root.pathname.replace(/\/$/, ''), root) : new URL('auth/login', root)
  url.search = ''
  url.hash = ''
  url.searchParams.set('next', '/main/plates/orders?new=1')
  return environmentDestination(url.toString())
}

/**
 * Where "set up prospecting" leads: the tenant's panel sign-in, carrying the
 * prospecting section as `next` (epic vertical-prospeccion, PRS-13). `null`
 * when the tenant has no panel; the caller renders no CTA, never a default.
 */
export function prospectingUrl(locals: DestinationLocals): string | null {
  const base = locals.tenant.destinations.app
  if (!base) return null
  const url = new URL('/auth/login', base)
  url.searchParams.set('next', '/main/prospecting')
  return environmentDestination(url.toString())
}

/**
 * The tenant's panel sign-in carrying a panel route as `next`. Relative to the
 * app base, like `plateOrderUrl`, so the panel's basename is kept, and a base
 * that already is the sign-in is used as is. `null` when the tenant has no
 * panel; the caller renders no CTA, never a default.
 */
function panelSignInWithNext(locals: DestinationLocals, next: string): string | null {
  const base = locals.tenant.destinations.app
  if (!base) return null
  const root = new URL(base)
  const alreadyLogin = /\/auth\/login\/?$/.test(root.pathname)
  if (!root.pathname.endsWith('/')) root.pathname = `${root.pathname}/`
  const url = alreadyLogin ? new URL(root.pathname.replace(/\/$/, ''), root) : new URL('auth/login', root)
  url.search = ''
  url.hash = ''
  url.searchParams.set('next', next)
  return environmentDestination(url.toString())
}

/**
 * Where "create my first coupon" leads: the tenant's panel sign-in, carrying the
 * coupons module as `next` (epic cupones-motor-core, MCU-09).
 */
export function couponsUrl(locals: DestinationLocals): string | null {
  return panelSignInWithNext(locals, '/main/coupons')
}

/**
 * Where "set up my knowledge base" leads: the tenant's panel sign-in, carrying the
 * knowledge base as `next` (epic rag-en-agentes, RAG-09).
 */
export function knowledgeBaseUrl(locals: DestinationLocals): string | null {
  return panelSignInWithNext(locals, '/main/knowledge')
}

/**
 * Where "start publishing" leads: the tenant's panel sign-in, carrying the
 * Social media section as `next` (epic redes-sociales-desde-verticales, RDV-08).
 */
export function socialMediaUrl(locals: DestinationLocals): string | null {
  return panelSignInWithNext(locals, '/main/social')
}

/**
 * Where "create your site" leads: the tenant's panel sign-in, carrying the
 * Websites section as `next` (epic sitios-de-contenido-monetizables, SCM-10).
 */
export function contentSitesUrl(locals: DestinationLocals): string | null {
  return panelSignInWithNext(locals, '/main/websites')
}
