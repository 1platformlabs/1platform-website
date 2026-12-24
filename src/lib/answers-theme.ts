/** The colours and faces of the `answers` structure, from values the Core validated and
 * re-checked here. Only faces the device already has: a web font would be the heaviest
 * file of the page. */
import type { Editorial } from './site-blog'

const HEX = /^#[0-9a-fA-F]{6}$/
const hex = (value: string | undefined, fallback: string) => (value && HEX.test(value) ? value : fallback)
const SANS = 'system-ui,-apple-system,Segoe UI,Roboto,sans-serif'
const SERIF = 'Georgia,Times New Roman,serif'

export function answersTokens(tenant: { theme: { accent: string; accent_contrast?: string; display_font: string } }, editorial: Editorial | null): string {
  return [
    `--accent:${hex(tenant.theme.accent, '#0b4f8a')}`,
    `--on:${hex(tenant.theme.accent_contrast, '#ffffff')}`,
    `--bg:${hex(editorial?.palette.canvas, '#ffffff')}`,
    `--fg:${hex(editorial?.palette.ink, '#15181c')}`,
    `--head:${tenant.theme.display_font.includes('serif') ? SERIF : SANS}`,
    `--read:${editorial?.reading_font === 'system-serif' ? SERIF : SANS}`,
  ].join(';')
}
