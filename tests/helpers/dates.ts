import { APP_TIMEZONE } from '../../shared/constants'

export function irkutskToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

export function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  const date = new Date(Date.UTC(year!, month! - 1, day! + days))

  return date.toISOString().slice(0, 10)
}

export function futureDate(offsetDays = 3): string {
  return addDays(irkutskToday(), offsetDays)
}

export function pastDate(offsetDays = 2): string {
  return addDays(irkutskToday(), -offsetDays)
}

export function compactDate(isoDate: string): string {
  return isoDate.replaceAll('-', '')
}
