/**
 * The report form of a listing (SCM-08): a wrong value, or «this business is mine».
 *
 * Same mould as the newsletter: posted to the listing's own address, forwarded to the Core
 * with the site the middleware resolved, and «received» is said only after the Core's 202.
 * The answer never reveals whether somebody reported before. The e-mail is not logged.
 */
import type { AstroGlobal } from 'astro'
import { sameOrigin } from './same-origin'
import { API_TIMEOUT_MS, apiBaseUrl } from './site-api'
import { SiteBudgets } from './tenant-cache'

const REPORT_COOKIE = 'ed_report'
const REQUEST_COOKIE = 'ed_listing_request'
/** A field no person sees; whoever fills it is a program. */
export const TRAP_FIELD = 'company_fax'
/** What a request can carry, with the longest the Core takes of each. */
const REQUEST_FIELDS = { name: 160, state: 80, city: 80, category: 40, address: 300, phone: 40, website: 300, email: 254, message: 1_000 } as const
/** The Core takes 60 an hour per site; a flood is refused here, without a call for each one. */
const budgets = new SiteBudgets(30)
export type ReportOutcome = 'ok' | 'limit' | 'error'

async function send(site: string, path: 'reports' | 'requests', report: Record<string, string>): Promise<number> {
  if (!budgets.allow(site)) return 429
  try {
    const response = await fetch(`${apiBaseUrl()}/api/v1/sites/${encodeURIComponent(site)}/directory/${path}`, {
      method: 'POST',
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(report),
    })
    if ([202, 404, 429].includes(response.status)) return response.status
    return response.status >= 500 ? 503 : 422
  } catch {
    return 503
  }
}

/**
 * The form posted without JavaScript, or the same fields as JSON from the script. JSON is not a
 * form content type, so the site-wide gate (`isCrossSiteForm`) does not look at it; a cross-site
 * page cannot send it either without a CORS preflight, and `sameOrigin` still runs.
 */
async function readReport(request: Request): Promise<{ get(key: string): unknown } | null> {
  if ((request.headers.get('content-type') ?? '').includes('application/json')) {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    return body && typeof body === 'object' ? { get: (key: string) => body[key] } : null
  }
  return request.formData().catch(() => null)
}

export async function handleReportPost(astro: AstroGlobal, listing: string, backTo: string): Promise<Response> {
  const { request } = astro
  let status = 400
  if (sameOrigin(request)) {
    const form = await readReport(request)
    const message = String(form?.get('message') ?? '').trim().slice(0, 1_000)
    const email = String(form?.get('email') ?? '').trim().slice(0, 254)
    const kind = form?.get('kind') === 'claim' ? 'claim' : 'data'
    status = message.length < 3 ? 422 : await send(astro.locals.tenant.slug, 'reports', { listing, kind, message, ...(email && { email }) })
  }
  return answer(astro, status, REPORT_COOKIE, `${backTo}#reportar`)
}

/** A business that is missing asks to be listed. The owner of the site decides; nothing is published here. */
export async function handleRequestPost(astro: AstroGlobal, backTo: string): Promise<Response> {
  let status = 400
  if (sameOrigin(astro.request)) {
    const form = await readReport(astro.request)
    const read = (key: string, max: number) => String(form?.get(key) ?? '').trim().slice(0, max)
    const values = Object.fromEntries(Object.entries(REQUEST_FIELDS).map(([key, max]) => [key, read(key, max)] as const).filter(([, value]) => value !== ''))
    if (read(TRAP_FIELD, 10)) status = 202
    else status = values.name && values.state && values.city && values.email ? await send(astro.locals.tenant.slug, 'requests', values) : 422
  }
  return answer(astro, status, REQUEST_COOKIE, `${backTo}#solicitud`)
}

function answer(astro: AstroGlobal, status: number, cookie: string, location: string): Response {
  const { request } = astro
  const outcome: ReportOutcome = status === 202 ? 'ok' : status === 429 ? 'limit' : 'error'
  if ((request.headers.get('accept') ?? '').includes('application/json')) {
    return new Response(JSON.stringify({ ok: status === 202, outcome }), {
      status,
      headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
    })
  }
  astro.cookies.set(cookie, outcome, { path: '/', httpOnly: true, sameSite: 'lax', maxAge: 60 })
  return new Response(null, { status: 303, headers: { location, 'cache-control': 'no-store' } })
}

/** Outcome of a report sent without JavaScript, read once. */
export const takeReportOutcome = (astro: AstroGlobal): ReportOutcome | null => take(astro, REPORT_COOKIE)
export const takeRequestOutcome = (astro: AstroGlobal): ReportOutcome | null => take(astro, REQUEST_COOKIE)

function take(astro: AstroGlobal, cookie: string): ReportOutcome | null {
  const value = astro.cookies.get(cookie)?.value
  if (value) astro.cookies.delete(cookie, { path: '/' })
  return value === 'ok' || value === 'limit' || value === 'error' ? value : null
}

export const __testing = { reset: () => budgets.reset() }
