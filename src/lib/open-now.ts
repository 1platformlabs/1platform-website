/**
 * Whether a place is open at a given moment, by its published hours and ITS time zone.
 * Pure, and imported by the browser: the page is a cached copy, so only the reader's clock
 * knows what «now» is. `null` = it cannot be known, and then the page says nothing.
 */
import type { Day, Hours } from './site-directory'

const WEEK: readonly Day[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

function clockIn(zone: string, now: Date): { day: number; time: string } | null {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now)
    const of = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
    const day = WEEK.indexOf(of('weekday').toLowerCase() as Day)
    return day < 0 ? null : { day, time: `${of('hour')}:${of('minute')}` }
  } catch {
    return null // a zone this browser does not know
  }
}

export function openState(hours: readonly Hours[], zone: string | null, now: Date): 'open' | 'closed' | null {
  const clock = zone ? clockIn(zone, now) : null
  if (!clock) return null
  // A named schedule (emergencies) does not say the place itself is open.
  const spans = (day: number) => hours.filter((h) => h.label === null && h.days.includes(WEEK[(day + 7) % 7]))
  const today = spans(clock.day)
  const { time } = clock
  const pastMidnight = (h: Hours) => h.opens !== null && h.closes !== null && h.closes <= h.opens
  const open =
    today.some((h) => h.allDay || (h.opens !== null && h.closes !== null && h.opens <= time && (pastMidnight(h) || time < h.closes))) ||
    spans(clock.day - 1).some((h) => !h.allDay && pastMidnight(h) && time < (h.closes ?? ''))
  // A day without hours is a day nothing is known about, which is not the same as closed.
  return open ? 'open' : today.length > 0 ? 'closed' : null
}
