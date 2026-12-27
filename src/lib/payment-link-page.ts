import type { SiteTenant } from './site-api'
import { i18nKey } from '../i18n/key'
import { calculateCollectionAmount } from './landing-calculator'

export const PAYMENT_LINK_ROUTE = '/payment-link/'
const EXAMPLE_AMOUNTS = ['100.00', '250.00', '500.00', '1000.00']

/**
 * The home's link to this page. Route and copy are cached apart (60 s each), so
 * a missing label omits the link instead of taking the home down.
 */
export function paymentLinkEntry(tenant: SiteTenant, messages: Record<string, string>): string | null {
  return tenant.pages.includes(PAYMENT_LINK_ROUTE) ? messages['payment-link.entry']?.trim() || null : null
}

function wholeNumber(value: string | undefined): number | null {
  return value !== undefined && /^\d{1,5}$/.test(value) && Number(value) <= 10_000 ? Number(value) : null
}

/**
 * The rate is the one the tenant's own home calculator already publishes. With
 * no published rate in quetzales there is no fee section: nothing is assumed.
 */
function feeExamples(messages: Record<string, string>, formatLocale: string) {
  const mode = messages['photographic.calculator.mode'] ?? 'calculate'
  const basisPoints = wholeNumber(messages['photographic.calculator.commissionBasisPoints'])
  const fixedCents = wholeNumber(messages['photographic.calculator.fixed.cents'])
  if (mode !== 'calculate' || messages['photographic.calculator.currency'] !== 'GTQ' || basisPoints === null || fixedCents === null) return null
  const money = (cents: number) => new Intl.NumberFormat(formatLocale, { style: 'currency', currency: 'GTQ', currencyDisplay: 'narrowSymbol' }).format(cents / 100)
  const percent = new Intl.NumberFormat(formatLocale, { style: 'percent', maximumFractionDigits: 2 }).format(basisPoints / 10_000)
  const rows = EXAMPLE_AMOUNTS.flatMap((amount) => {
    const result = calculateCollectionAmount(amount, basisPoints, fixedCents)
    return result.ok ? [{ amount: money(result.amount), fee: money(result.fee), net: money(result.net) }] : []
  })
  return { rate: fixedCents > 0 ? `${percent} + ${money(fixedCents)}` : percent, rows }
}

/**
 * Copy and support link of a one-service page of a brand site. Throws on any
 * missing text: a published page never renders with holes.
 */
export function serviceCopy(tenant: SiteTenant, messages: Record<string, string>, prefix: string, page: string, placeholders: Record<string, string> = {}) {
  const copy = (key: string): string => {
    const value = messages[`${prefix}${key}`]
    if (typeof value !== 'string' || !value.trim()) throw new Error(`Missing ${page} content: ${key}`)
    return Object.entries(placeholders).reduce((text, [marker, filled]) => text.replaceAll(marker, filled), value.replaceAll('{brand}', tenant.brand_name))
  }
  const items = (group: string, count: number, first: string, second: string) =>
    Array.from({ length: count }, (_, index) => ({ title: copy(`${group}.${index}.${first}`), text: copy(`${group}.${index}.${second}`) }))
  const contact = new URL(tenant.destinations.support ?? '')
  if (contact.protocol !== 'https:' || contact.username || contact.password) throw new Error(`The ${page} page requires an HTTPS support destination`)
  if (contact.hostname === 'wa.me' || contact.hostname === 'api.whatsapp.com') contact.searchParams.set('text', copy('contactMessage'))
  return { copy, items, contactHref: contact.toString() }
}

export function paymentLinkPage(tenant: SiteTenant, messages: Record<string, string>, formatLocale: string) {
  const fees = feeExamples(messages, formatLocale)
  const { copy, items, contactHref } = serviceCopy(tenant, messages, i18nKey('payment-link.'), 'payment link', { '{rate}': fees?.rate ?? '' })
  return {
    copy, fees, contactHref,
    steps: items('how.steps', 4, 'title', 'text'),
    uses: items('uses', 3, 'title', 'text'),
    faqs: items('faq', 5, 'question', 'answer'),
  }
}
