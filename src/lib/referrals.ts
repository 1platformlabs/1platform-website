/**
 * Referral links: `/ir/<name>/` (D-10).
 *
 * The active ones travel in the editorial block, so a click is resolved from memory and
 * an invented name never reaches the Core. The count is a courtesy: the reader is
 * redirected first, and a count that fails, hangs or is over budget is lost, never the
 * redirect.
 */
import { API_TIMEOUT_MS, apiBaseUrl } from './site-api'
import { SiteBudgets } from './tenant-cache'

/** Same ceiling the Core applies per site; past it a call would only collect a 429. */
const budgets = new SiteBudgets(600)

/** `cubot` is a phone maker, not a robot. */
const ROBOT = /(?<!cu)bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|monitor|curl|wget|python|httpclient|headless|lighthouse/i

/** A person following the link: not a HEAD, not a prefetch, not a known robot. */
export function countsAsClick(request: Request): boolean {
  if (request.method !== 'GET') return false
  const purpose = ['sec-purpose', 'purpose', 'x-purpose', 'x-moz'].map((h) => request.headers.get(h) ?? '').join(' ')
  if (/prefetch|prerender|preview/i.test(purpose)) return false
  const agent = request.headers.get('user-agent') ?? ''
  return agent !== '' && !ROBOT.test(agent)
}

/**
 * Tells the Core about one click without making anyone wait. Every path ends in a handled
 * promise: a rejected floating one takes a Node process down, and the only thing that
 * prevents it here is a listener of the adapter this module should not depend on.
 */
export function reportHit(siteSlug: string, name: string, now = Date.now()): void {
  if (!budgets.allow(siteSlug, now)) return
  fetch(`${apiBaseUrl()}/api/v1/sites/${encodeURIComponent(siteSlug)}/referrals/${encodeURIComponent(name)}/hit`, {
    method: 'POST',
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    headers: { accept: 'application/json' },
  })
    .then((response) => {
      if (!response.ok) console.warn('[referral] not counted slug=%s name=%s status=%d', siteSlug, name, response.status)
      return response.body?.cancel()
    })
    .catch((err: unknown) => {
      console.warn('[referral] not counted slug=%s name=%s reason=%s', siteSlug, name, String(err))
    })
}

/**
 * Marks every link to `/ir/…` of a body ALREADY accepted by `renderedBodyIsSafe` — never
 * before: that check refuses any attribute but `href`, and must keep doing so. The full
 * address of the same site counts too, with or without `www.` (the server redirects it).
 */
export function decorateReferrals(html: string, domain: string): { html: string; found: boolean } {
  let found = false
  const bare = domain.toLowerCase().replace(/^www\./, '')
  const own = [`https://${bare}/ir/`, `https://www.${bare}/ir/`]
  const out = html.replace(/<a href=(["'])([^"'<>]*)\1>/g, (whole, quote: string, href: string) => {
    const target = href.trim()
    if (!target.startsWith('/ir/') && !own.some((address) => target.toLowerCase().startsWith(address))) return whole
    found = true
    return `<a href=${quote}${href}${quote} rel="sponsored nofollow">`
  })
  return { html: out, found }
}
