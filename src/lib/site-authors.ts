/** Who signs the articles of a content site. Pure: the Core's block in, usable profiles out.
 * A profile the Core does not send does not exist: a name alone gets no page and no claim. */
import type { Editorial } from './site-blog'
import { text } from './site-modules'

export interface Author {
  slug: string
  name: string
  role: string | null
  bio: string
  photo: { url: string; alt: string } | null
  links: { name: string; url: string }[]
}

type Raw = Record<string, unknown>
const record = (v: unknown): Raw => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {})
const list = (v: unknown): Raw[] => (Array.isArray(v) ? v.map(record) : [])
const https = (v: unknown): string | null => (text(v) && /^https:\/\/[^/\s]/.test(v as string) ? (v as string) : null)

export const authorSlug = (name: string): string =>
  name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export function authorsOf(editorial: Pick<Editorial, 'modules'> | null): Author[] {
  const seen = new Set<string>()
  return list(record(editorial?.modules).authors).flatMap((raw) => {
    const name = text(raw.name)?.trim()
    const bio = text(raw.bio)?.trim()
    const slug = name ? authorSlug(name) : ''
    if (!name || !bio || !slug || seen.has(slug)) return []
    seen.add(slug)
    const photo = https(record(raw.photo).url)
    const links = list(raw.links).flatMap((l) => (text(l.name) && https(l.url) ? [{ name: l.name as string, url: l.url as string }] : []))
    return [{ slug, name, role: text(raw.role), bio, photo: photo ? { url: photo, alt: text(record(raw.photo).alt) ?? '' } : null, links }]
  })
}

export const authorHref = (library: string, slug: string, page = 1): string => `${library}?author=${slug}${page > 1 ? `&page=${page}` : ''}`

export const personJsonLd = (author: Author, url: string): Raw => ({
  '@type': 'Person', name: author.name, url, description: author.bio,
  ...(author.role && { jobTitle: author.role }), ...(author.photo && { image: author.photo.url }),
  ...(author.links.length > 0 && { sameAs: author.links.map((l) => l.url) }),
})
