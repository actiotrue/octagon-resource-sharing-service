import { APP_TIMEZONE } from '../../shared/constants'

export function getDatePartsInTimezone(now = new Date()): { date: string; hour: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))

  return {
    date: `${values.year}-${values.month}-${values.day}`,
    hour: Number(values.hour),
  }
}

export function isPastBooking(
  date: string,
  endHour: number,
  now = getDatePartsInTimezone(),
): boolean {
  return date < now.date || (date === now.date && endHour <= now.hour)
}

export function isSlotInPast(
  date: string,
  hour: number,
  now = getDatePartsInTimezone(),
): boolean {
  return date < now.date || (date === now.date && hour <= now.hour)
}
