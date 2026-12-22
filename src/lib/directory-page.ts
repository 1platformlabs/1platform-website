/** What the three directory pages share: the site's block, the category names, a refusal. */
import type { AstroGlobal } from 'astro'
import { resolveEditorial, type Editorial } from './site-blog'
import { modulesOf, type DirectoryModule } from './site-modules'

export interface DirectoryPage {
  editorial: Editorial | null
  module: DirectoryModule | null
  base: string
  names: (id: string) => string | undefined
}

export async function loadDirectoryPage(astro: AstroGlobal): Promise<DirectoryPage> {
  const { tenant, locale } = astro.locals
  const found = await resolveEditorial(tenant.slug, locale)
  const editorial = found.outcome === 'resolved' ? found.value : null
  const module = modulesOf(editorial).directory
  const names = new Map(module?.categories.map((c) => [c.id, c.name]))
  return { editorial, module, base: module?.base ?? '', names: (id) => names.get(id) }
}

/** Sets a refusal no cache may remember; a 503 says when to come back. */
export function refuse(astro: AstroGlobal, outcome: 'absent' | 'unavailable'): 404 | 503 {
  const status = outcome === 'absent' ? 404 : 503
  astro.response.status = status
  astro.response.headers.set('cache-control', 'no-store')
  if (status === 503) astro.response.headers.set('retry-after', '30')
  return status
}
