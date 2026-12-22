/**
 * The report form of a listing (SCM-08): a wrong value, or «this business is mine».
 *
 * Same mould as the newsletter: posted to the listing's own address, forwarded to the Core
 * with the site the middleware resolved, and «received» is said only after the Core's 202.
 * The answer never reveals whether somebody reported before. The e-mail is not logged.
 */
import type { AstroGlobal } from 'astro'
import { sameOrigin } from './editorial-page'
import { API_TIMEOUT_MS, apiBaseUrl } from './site-api'
import { SiteBudgets } from './tenant-cache'

const REPORT_COOKIE = 'ed_report'
/** The Core takes 60 an hour per site; a flood is refused here, without a call for each one. */
const budgets = new SiteBudgets(30)
export type ReportOutcome = 'ok' | 'limit' | 'error'

async function send(site: string, report: Record<string, string>): Promise<number> {
  if (!budgets.allow(site)) return 429
  try {
    const response = await fetch(`${apiBaseUrl()}/api/v1/sites/${encodeURIComponent(site)}/directory/reports`, {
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
 * form content type, so the framework's own cross-site check (which reads `request.url`, built on
 * `localhost` behind the proxy) does not refuse a reader whose browser sends no `Sec-Fetch-Site`;
 * a cross-site page cannot send it either without a CORS preflight, and `sameOrigin` still runs.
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
    status = message.length < 3 ? 422 : await send(astro.locals.tenant.slug, { listing, kind, message, ...(email && { email }) })
  }
  const outcome: ReportOutcome = status === 202 ? 'ok' : status === 429 ? 'limit' : 'error'
  if ((request.headers.get('accept') ?? '').includes('application/json')) {
    return new Response(JSON.stringify({ ok: status === 202, outcome }), {
      status,
      headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
    })
  }
  astro.cookies.set(REPORT_COOKIE, outcome, { path: '/', httpOnly: true, sameSite: 'lax', maxAge: 60 })
  return new Response(null, { status: 303, headers: { location: `${backTo}#reportar`, 'cache-control': 'no-store' } })
}

/** Outcome of a report sent without JavaScript, read once. */
export function takeReportOutcome(astro: AstroGlobal): ReportOutcome | null {
  const value = astro.cookies.get(REPORT_COOKIE)?.value
  if (value) astro.cookies.delete(REPORT_COOKIE, { path: '/' })
  return value === 'ok' || value === 'limit' || value === 'error' ? value : null
}

export const __testing = { reset: () => budgets.reset() }
