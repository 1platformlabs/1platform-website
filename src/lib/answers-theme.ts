/** The colours and faces of the `answers` structure, from values the Core validated and
 * re-checked here. Only faces the device already has: a web font would be the heaviest
 * file of the page. */
import type { Editorial } from './site-blog'

const HEX = /^#[0-9a-fA-F]{6}$/
const colour = (token: string, value?: string) => (value && HEX.test(value) ? `--${token}:${value}` : '')
const SANS = 'system-ui,-apple-system,Segoe UI,Roboto,sans-serif'
const SERIF = 'Georgia,Times New Roman,serif'

export function answersTokens(tenant: { theme: { accent: string; accent_contrast?: string; display_font: string } }, editorial: Editorial | null): string {
  return [
    colour('accent', tenant.theme.accent),
    colour('on', tenant.theme.accent_contrast),
    colour('bg', editorial?.palette.canvas),
    colour('fg', editorial?.palette.ink),
    `--head:${tenant.theme.display_font.includes('serif') ? SERIF : SANS}`,
    `--read:${editorial?.reading_font === 'system-serif' ? SERIF : SANS}`,
  ].filter(Boolean).join(';')
}
