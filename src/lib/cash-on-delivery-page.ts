import type { SiteTenant } from './site-api'
import { i18nKey } from '../i18n/key'
import { serviceCopy } from './payment-link-page'

export const CASH_ON_DELIVERY_ROUTE = '/cash-on-delivery/'

/** Same rule as the payment link entry: without its label the home omits the link. */
export function cashOnDeliveryEntry(tenant: SiteTenant, messages: Record<string, string>): string | null {
  return tenant.pages.includes(CASH_ON_DELIVERY_ROUTE) ? messages['cash-on-delivery.entry']?.trim() || null : null
}

export function cashOnDeliveryPage(tenant: SiteTenant, messages: Record<string, string>) {
  const { copy, items, contactHref } = serviceCopy(tenant, messages, i18nKey('cash-on-delivery.'), 'cash on delivery')
  return {
    copy, contactHref,
    steps: items('how.steps', 4, 'title', 'text'),
    comparison: Array.from({ length: 4 }, (_, index) => ({
      label: copy(`compare.rows.${index}.label`), cod: copy(`compare.rows.${index}.cod`), link: copy(`compare.rows.${index}.link`),
    })),
    habits: items('avoid', 3, 'title', 'text'),
    faqs: items('faq', 6, 'question', 'answer'),
  }
}
