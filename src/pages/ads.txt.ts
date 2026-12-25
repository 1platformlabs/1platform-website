import type { APIRoute } from 'astro'

import { adsTxtLine } from '@lib/ads'
import { resolveModules } from '@lib/module-routes'

/**
 * `/ads.txt` of the site being asked for, and only of it (SCM-01 CA-2). The middleware
 * lets an editorial site through BEFORE its copy is fetched, so this answer does not
 * depend on the site's texts (T-27). Ads off is a plain 404.
 */
export const prerender = false

const HEADERS = { 'content-type': 'text/plain; charset=utf-8', 'x-content-type-options': 'nosniff' }

export const GET: APIRoute = async ({ locals }) => {
  const found = await resolveModules(locals.tenant)
  if (found.outcome === 'unavailable') {
    return new Response('Service Unavailable\n', { status: 503, headers: { ...HEADERS, 'retry-after': '30', 'cache-control': 'no-store' } })
  }
  const ads = found.modules.ads
  if (!ads) return new Response('Not Found\n', { status: 404, headers: HEADERS })
  return new Response(`${adsTxtLine(ads.publisherId)}\n`, {
    status: 200,
    headers: { ...HEADERS, 'cache-control': 'public, max-age=0, must-revalidate' },
  })
}
