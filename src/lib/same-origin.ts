/**
 * Whether a submission comes from the site it is posted to.
 *
 * The site's address is the `Host` the reader asked for: it is what picks the tenant,
 * nginx forwards it untouched, and a page on another site cannot change it from a
 * browser. It is never `request.url` (without `allowedDomains` the adapter builds that one
 * on `localhost`, and one build serves domains nobody knows at build time) and never
 * `x-forwarded-host`, which any client can write. The scheme is not compared: the edge
 * speaks plain http to the origin, so the server does not know the reader's.
 */

/** The content types an HTML form can send without a CORS preflight (Astro's own list). */
const FORM_CONTENT_TYPES = ['application/x-www-form-urlencoded', 'multipart/form-data', 'text/plain']
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

function originIsHost(origin: string, request: Request): boolean {
  const host = request.headers.get('host')?.toLowerCase()
  if (!host) return false
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}

/** For the handlers: the request must SAY it comes from this site. */
export function sameOrigin(request: Request): boolean {
  const site = request.headers.get('sec-fetch-site')
  if (site) return site === 'same-origin'
  const origin = request.headers.get('origin')
  return origin !== null && originIsHost(origin, request)
}

/**
 * The site-wide gate, in place of Astro's `checkOrigin`: same requests examined and same
 * verdicts, except that `Origin` is compared with `Host` instead of `request.url`.
 * A browser that sends neither header is let through, as the framework did.
 */
export function isCrossSiteForm(request: Request): boolean {
  if (SAFE_METHODS.has(request.method)) return false
  const type = request.headers.get('content-type')?.toLowerCase()
  if (type && !FORM_CONTENT_TYPES.some((form) => type.includes(form))) return false
  const site = request.headers.get('sec-fetch-site')
  if (site) return site !== 'same-origin' && site !== 'none'
  const origin = request.headers.get('origin')
  return origin !== null && !originIsHost(origin, request)
}
