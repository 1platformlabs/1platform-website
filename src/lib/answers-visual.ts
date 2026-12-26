/** What the `answers` structure draws: which picture stands for a topic, a short form of the
 * opening hours, and a map of the country with the site's states. Pure, no I/O. */
import { hoursTables, type HoursTable } from './directory-view'
import type { Listing, ListingCard, State } from './site-directory'
import type { DirectoryModule } from './site-modules'

export type DrawingName = 'tooth' | 'child' | 'eye' | 'heart' | 'stethoscope' | 'guide' | 'building' | 'chat' | 'shield' | 'coin' | 'page'

/** Words of a category, in either language, and the drawing that says it. First match wins. */
const WORDS: [RegExp, DrawingName][] = [
  [/dent|odont/, 'tooth'], [/pediatr|infan|nin[oa]s|child/, 'child'], [/oftalm|optic|vision|ojos|eye/, 'eye'], [/cardi|corazon|heart/, 'heart'],
  [/segur|insur/, 'shield'], [/preci|cost|tarifa|price/, 'coin'], [/guia|guide|como/, 'guide'], [/consej|pregunt|duda|tip|question/, 'chat'],
  [/sistema|hospital|instituc|system/, 'building'], [/medic|general|clinic|salud|health/, 'stethoscope'],
]
const plain = (words: string) => words.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
export const drawingFor = (words: string, otherwise: DrawingName = 'page'): DrawingName => WORDS.find(([re]) => re.test(plain(words)))?.[1] ?? otherwise

// Version each WebP by its own SHA-256 prefix so a cached miss cannot hide the photo.
const CONSULTATION = {
  small: '/editorial/consulta-640.webp?v=62125570cfaf',
  large: '/editorial/consulta-1120.webp?v=c5cb795a2834',
  social: '/editorial/consulta-social.jpg',
} as const

/** A clinic can still use the generic business schema. Its label informs the artwork only. */
export function openingPicture(directory: DirectoryModule | null): typeof CONSULTATION | null {
  if (!directory) return null
  const { schemaType, singular } = directory
  const clinic = schemaType === 'LocalBusiness' && /^clinica?$/.test(plain(singular))
  return clinic || /Medical|Dentist|Physician|Hospital|Clinic|Optician|Pharmacy/.test(schemaType) ? CONSULTATION : null
}

/** The same photograph as a JPEG of 1200 × 630, which every network shows when a link is shared. */
export const sharePicture = (directory: DirectoryModule | null): string | null =>
  openingPicture(directory)?.social ?? null

/** The general hours of a listing, only the days something is known about. */
export const generalHours = (hours: ListingCard['hours']): HoursTable['rows'] =>
  (hoursTables(hours).find((t) => t.label === null)?.rows ?? []).filter((r) => r.spans.length > 0)

/** An embeddable map of one place. It is only asked for when the reader opens it. */
export function mapEmbedUrl(l: Pick<Listing, 'name' | 'address' | 'city' | 'state' | 'lat' | 'lng'>): string | null {
  const q = l.lat !== null && l.lng !== null ? `${l.lat},${l.lng}` : l.address ? [l.name, l.address, l.city.name, l.state.name].join(', ') : null
  return q && `https://www.google.com/maps?${new URLSearchParams({ q, z: '16', output: 'embed' })}`
}

// ── the country ─────────────────────────────────────────────────────────────
type Point = readonly [lng: number, lat: number]
interface Country { outline: Point[]; states: Record<string, Point> }
/** A simplified outline, enough to recognise the country; not a cartographic source. */
const COUNTRIES: Record<string, Country> = {
  MX: {
    outline: [
      [-117.12, 32.53], [-114.72, 32.72], [-114.81, 32.49], [-111.07, 31.33], [-108.21, 31.33], [-108.21, 31.78], [-106.53, 31.78], [-105.9, 31.3], [-105, 30.68], [-104.5, 29.65], [-103.15, 28.98], [-102.4, 29.77], [-101.4, 29.77], [-100.3, 28.28], [-99.5, 27.5], [-99.1, 26.4], [-97.15, 25.95],
      [-97.5, 25], [-97.75, 23.9], [-97.8, 22.5], [-97.35, 21.3], [-96.5, 19.9], [-96.1, 19.15], [-95.2, 18.7], [-94.4, 18.15], [-92.9, 18.45], [-91.9, 18.6], [-91, 19], [-90.6, 19.8], [-90.4, 20.9], [-89.6, 21.3], [-88.1, 21.6], [-86.8, 21.4], [-87.4, 20.2], [-87.6, 19.4], [-87.85, 18.2], [-88.3, 18.5], [-89.15, 17.8], [-91, 17.8], [-91, 17.25], [-91.45, 17.25], [-90.4, 16.1], [-91.75, 16.07], [-92.2, 14.55],
      [-93.9, 15.95], [-94.7, 16.2], [-95.2, 16.2], [-96.5, 15.7], [-97.8, 15.97], [-99.7, 16.7], [-101.6, 17.65], [-102.2, 17.92], [-103.5, 18.3], [-104.4, 19.1], [-105.5, 19.95], [-105.7, 20.4], [-105.25, 20.7], [-105.2, 21.5], [-105.7, 22.5], [-106.5, 23.3], [-107.9, 24.6], [-109.4, 25.7], [-109.4, 26.6], [-110.6, 27.9], [-111.1, 28], [-112.2, 29], [-113.1, 31.2], [-114.1, 31.5], [-114.8, 31.8],
      [-114.7, 30.9], [-114.4, 30], [-113.3, 28.9], [-112.8, 28.4], [-112.3, 27.3], [-111.3, 26], [-110.7, 24.6], [-110.3, 24.2], [-109.4, 23.2], [-109.9, 22.9], [-110.3, 23.5], [-112.1, 24.7], [-112.2, 26], [-113.6, 26.7], [-115, 27.8], [-114.1, 28.1], [-114.1, 28.6], [-115.7, 29.8], [-116, 30.5], [-116.7, 31.7],
    ],
    states: {
      aguascalientes: [-102.3, 22], 'baja-california': [-115.3, 30.9], 'baja-california-sur': [-111.8, 25.6], campeche: [-90.4, 18.9], chiapas: [-92.5, 16.4], chihuahua: [-106.3, 28.7], 'ciudad-de-mexico': [-99.1, 19.35], coahuila: [-102, 27.3], colima: [-103.9, 19.1], durango: [-104.8, 24.8], guanajuato: [-101.2, 20.9], guerrero: [-99.9, 17.6], hidalgo: [-98.9, 20.5], jalisco: [-103.4, 20.6], 'estado-de-mexico': [-99.7, 19.4], mexico: [-99.7, 19.4], michoacan: [-101.8, 19.2], morelos: [-99.1, 18.7], nayarit: [-104.9, 21.8], 'nuevo-leon': [-100, 25.6], oaxaca: [-96.6, 17], puebla: [-98, 19], queretaro: [-99.9, 20.8], 'quintana-roo': [-88.1, 19.8], 'san-luis-potosi': [-100.5, 22.6], sinaloa: [-107.4, 25], sonora: [-110.6, 29.6], tabasco: [-92.6, 17.9], tamaulipas: [-98.7, 24.2], tlaxcala: [-98.2, 19.4], veracruz: [-96.5, 19.4], yucatan: [-89, 20.8], zacatecas: [-102.8, 23.3],
    },
  },
}
const at = ([lng, lat]: Point) => [Math.round((lng + 118) * 18.34), Math.round((33.2 - lat) * 20)] as const
export const MAP_SIZE = [580, 380] as const

export interface MapPin { state: State; x: number; y: number; r: number }
/** The country's outline and one pin per state with listings, or `null` for a country not drawn. */
export function countryMap(region: string | null | undefined, states: readonly State[]): { path: string; pins: MapPin[] } | null {
  const country = region ? COUNTRIES[region] : undefined
  if (!country) return null
  const most = Math.max(1, ...states.map((s) => s.count))
  const pins = states.flatMap((state) => {
    const point = country.states[state.slug]
    if (!point || state.count === 0) return []
    const [x, y] = at(point)
    return [{ state, x, y, r: Math.round(15 + 11 * Math.sqrt(state.count / most)) }]
  }).sort((a, b) => b.r - a.r)
  return pins.length > 0 ? { path: `M${country.outline.map((p) => at(p).join(' ')).join('L')}Z`, pins } : null
}
