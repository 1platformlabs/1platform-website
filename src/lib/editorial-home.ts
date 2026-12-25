/**
 * The home's sections, in the order the owner chose (SCM-05). The catalogue is closed
 * (`HOME_SECTIONS`) and an unusable list is today's order (`readSections`).
 */
import type { HomeSection } from './site-modules'

/** The closing blocks share ONE page-width wrapper when they are next to each other, as they always did. */
const WRAPPED: readonly HomeSection[] = ['cta', 'newsletter']

export interface SectionGroup {
  wrapped: boolean
  sections: HomeSection[]
}

export function groupSections(sections: readonly HomeSection[]): SectionGroup[] {
  const groups: SectionGroup[] = []
  for (const section of sections) {
    const wrapped = WRAPPED.includes(section)
    const last = groups.at(-1)
    if (wrapped && last?.wrapped) last.sections.push(section)
    else groups.push({ wrapped, sections: [section] })
  }
  return groups
}
