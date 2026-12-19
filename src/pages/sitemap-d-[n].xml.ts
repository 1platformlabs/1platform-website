import type { APIRoute } from 'astro'

import { directorySitemapFile } from '@lib/directory-sitemap'

/** One file of the directory's sitemap. The middleware lets only `sitemap-d-<n>.xml` of an
 * editorial site through, before its copy is asked for (D-21). */
export const prerender = false

const plain = (status: number, headers: Record<string, string> = {}) =>
  new Response('', { status, headers: { 'content-type': 'text/plain; charset=utf-8', ...headers } })

export const GET: APIRoute = async ({ locals, params }) => {
  const { tenant } = locals
  if (!tenant.indexable) return plain(404)
  const entries = await directorySitemapFile(tenant, Number(params.n))
  if (entries === null) return plain(503, { 'retry-after': '30', 'cache-control': 'no-store' })
  if (entries.length === 0) return plain(404)
  // Every path is made of checked slugs, so nothing here needs escaping.
  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries.map((e) => `<url><loc>https://${tenant.domain}${e.path}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ''}</url>`),
    '</urlset>',
  ].join('\n')
  return new Response(body, { status: 200, headers: { 'content-type': 'application/xml; charset=utf-8' } })
}
