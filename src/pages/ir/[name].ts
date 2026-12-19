import type { APIRoute } from 'astro'

import { resolveModules } from '@lib/module-routes'
import { countsAsClick, reportHit } from '@lib/referrals'

/**
 * `/ir/<name>/` → 302 to the owner's current destination (SCM-02). The middleware only
 * lets a name through that is active on THIS site; the lookup is repeated here because
 * the destination comes from it. `no-store`: a changed destination must reach everyone.
 */
export const prerender = false

function asciiAddress(url: string): string | null {
  try {
    return new URL(url).href
  } catch {
    return null
  }
}

export const GET: APIRoute = async ({ locals, params, request }) => {
  const found = await resolveModules(locals.tenant)
  const referral = found.outcome === 'resolved' ? found.modules.referrals.find((r) => r.name === params.name) : undefined
  // A header only takes ASCII: `href` is the same address with its host and path encoded.
  // As stored, an accent in it threw and the reader got a 500.
  const destination = referral ? asciiAddress(referral.url) : null
  if (!referral || !destination) return new Response('Not Found\n', { status: 404, headers: { 'cache-control': 'no-store' } })
  if (countsAsClick(request)) reportHit(locals.tenant.slug, referral.name)
  return new Response(null, {
    status: 302,
    headers: { location: destination, 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' },
  })
}
