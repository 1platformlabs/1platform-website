import type { APIRoute } from 'astro'

import { directorySitemapFiles } from '@lib/directory-sitemap'

/**
 * The index the `<link rel="sitemap">` in the head points at.
 *
 * Kept as its own route with the same name the integration used, because that
 * name is already in `robots.txt`, in the head of every page, and in whatever
 * Search Console has learned. Renaming it would be a migration nobody asked for.
 */
export const prerender = false

export const GET: APIRoute = async ({ locals }) => {
  const tenant = locals.tenant
  if (!tenant.indexable) {
    return new Response('', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } })
  }
  // A directory's addresses go in files of their own, 1,000 each (SCM-07 CA-6). When
  // nobody can say how many there are, 503: an index that quietly lost them would not do.
  const files = await directorySitemapFiles(tenant)
  if (files === null) {
    return new Response('', { status: 503, headers: { 'retry-after': '30', 'cache-control': 'no-store' } })
  }
  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    `<sitemap><loc>https://${tenant.domain}/sitemap-0.xml</loc></sitemap>`,
    ...Array.from({ length: files }, (_, i) => `<sitemap><loc>https://${tenant.domain}/sitemap-d-${i + 1}.xml</loc></sitemap>`),
    '</sitemapindex>',
  ].join('\n')
  return new Response(body, {
    status: 200,
    headers: { 'content-type': 'application/xml; charset=utf-8' },
  })
}
