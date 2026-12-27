import apps from '../data/apps/apps.json'
import clasilibros from '../data/apps/clasilibros.json'
import obrasClasilibros from '../data/apps/obras-clasilibros.json'
import { PROVEEDORES } from '../data/apps/privacy'
import type { SiteTenant } from './site-api'

/**
 * One Platform Apps: a portal plus one product page and its legal pages per app.
 *
 * The copy is versioned here instead of living in the Core's SitePages because it is
 * long-form and structured (the works, legal sections, a reader sample), it is written
 * once per app release, and it is Spanish only.
 */
export interface Libro { id: string; titulo: string; autor: string; tinta: string; fondo: string }
export interface Obra { titulo: string; autor: string; muerte: string; /** One address per volume; no audio when no complete reading exists. */ texto: string[]; audio: string[] }
export type Par = string[]

export interface PaginaApp {
  nav: string
  titulo: string
  intro: string
  borrador?: string
  resumen?: string[]
  preguntas?: Par[]
  pasos?: Array<{ titulo: string; lista: string[] }>
  obras?: boolean
  secciones: Par[]
}

export interface FichaApp {
  titulo?: string
  intro?: string
  libros?: Libro[]
  muestras?: Record<string, Par>
  demo?: { titulo: string; texto: string; nota: string }
  estante?: { titulo: string; texto: string }
  ventajas?: { titulo: string; letra: Par; audio: Par; lugar: Par; senal: Par }
  gratis?: { titulo: string; texto: string }
  preguntas?: Par[]
  paginas: Record<string, PaginaApp>
}

export type App = (typeof apps)[number]

const FICHAS: Record<string, FichaApp> = {
  clasilibros: JSON.parse(
    JSON.stringify(clasilibros).replace('"{{proveedores}}"', () => JSON.stringify(PROVEEDORES.clasilibros)),
  ) as FichaApp,
}
const OBRAS: Record<string, Obra[]> = { clasilibros: obrasClasilibros }

export const APPS_ROOT = '/render/apps-catalog'
export const isAppsCatalog = (tenant: Pick<SiteTenant, 'home_template'>): boolean => tenant.home_template === 'apps-catalog'

/** The featured app first: the portal opens with it. */
export const catalogo: readonly App[] = [...apps].sort((a, b) => Number(b.destacada) - Number(a.destacada))

export function fichaDe(app: App): FichaApp {
  const ficha = FICHAS[app.slug]
  if (!ficha) throw new Error(`apps: ${app.slug} has no content`)
  return ficha
}

export const obrasDe = (app: App): readonly Obra[] => OBRAS[app.slug] ?? []

/** Every address the catalogue can serve. The tenant's `pages` decides which it does. */
export const rutasDelCatalogo = (): string[] => [
  '/',
  ...catalogo.flatMap((app) => [`/${app.slug}/`, ...Object.keys(fichaDe(app).paginas).map((pagina) => `/${app.slug}/${pagina}/`)]),
]

export type Destino =
  | { tipo: 'portada' }
  | { tipo: 'ficha'; app: App }
  | { tipo: 'pagina'; app: App; slug: string; pagina: PaginaApp }

export function destinoDe(ruta: string): Destino | null {
  const [slug, pagina, sobra] = ruta.split('/').filter(Boolean)
  if (!slug) return { tipo: 'portada' }
  const app = catalogo.find((a) => a.slug === slug)
  if (!app || sobra) return null
  if (!pagina) return { tipo: 'ficha', app }
  const paginas = fichaDe(app).paginas
  return Object.hasOwn(paginas, pagina) ? { tipo: 'pagina', app, slug: pagina, pagina: paginas[pagina]! } : null
}

/** `[[…]]` marks a fact nobody has settled yet. It is shown marked, never dropped in silence. */
const PENDIENTE = /\[\[([^\]]+)\]\]/g
export const conPendientes = (html: string): string => html.replace(PENDIENTE, '<span class="falta">$1</span>')

/** A page with an unsettled fact or a draft notice is never offered to a search engine. */
export const tienePendientes = (pagina: PaginaApp): boolean =>
  Boolean(pagina.borrador) || JSON.stringify(pagina).includes('[[')

export const estiloDeTema = (app: App): string => Object.entries(app.tema).map(([k, v]) => `--${k}:${v}`).join(';')
