import { APP_TIMEZONE } from '../../shared/constants'

export interface BookingCalendarInput {
  bookingId: string
  title: string
  resourceName: string
  location?: string | null
  comment?: string | null
  date: string
  startHour: number
  endHour: number
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function getTimeZoneOffsetMinutes(utcCandidate: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(utcCandidate)
  const values: Record<string, string> = {}

  for (const part of parts) {
    if (part.type !== 'literal') {
      values[part.type] = part.value
    }
  }

  const asUtc = Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day),
    Number(values.hour),
    Number(values.minute),
    Number(values.second),
  )

  return (asUtc - utcCandidate.getTime()) / 60_000
}

/**
 * Переводит локальное время в часовом поясе организации (например, Asia/Irkutsk)
 * в UTC. Для Asia/Irkutsk смещение постоянное (+08:00), без перехода на летнее время.
 */
export function zonedDateTimeToUtc(
  date: string,
  hour: number,
  timeZone = APP_TIMEZONE,
): Date {
  const [year, month, day] = date.split('-').map(Number)
  const wallClockUtc = new Date(Date.UTC(year!, month! - 1, day!, hour, 0, 0))
  const offsetMinutes = getTimeZoneOffsetMinutes(wallClockUtc, timeZone)

  return new Date(wallClockUtc.getTime() - offsetMinutes * 60_000)
}

function formatUtcCompact(date: Date): string {
  return [
    date.getUTCFullYear(),
    pad(date.getUTCMonth() + 1),
    pad(date.getUTCDate()),
    'T',
    pad(date.getUTCHours()),
    pad(date.getUTCMinutes()),
    pad(date.getUTCSeconds()),
    'Z',
  ].join('')
}

function escapeIcsText(value: string): string {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll('\r\n', '\n')
    .replaceAll('\r', '\n')
    .replaceAll('\n', '\\n')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,')
}

function foldLine(line: string): string {
  const encoder = new TextEncoder()
  const chunks: string[] = []
  let current = ''
  let currentBytes = 0

  for (const char of line) {
    const charBytes = encoder.encode(char).length
    const limit = chunks.length === 0 ? 75 : 74

    if (currentBytes + charBytes > limit && current.length > 0) {
      chunks.push(current)
      current = char
      currentBytes = charBytes
    } else {
      current += char
      currentBytes += charBytes
    }
  }

  chunks.push(current)

  return chunks.join('\r\n ')
}

function buildDescription(input: BookingCalendarInput): string {
  const lines = [`Ресурс: ${input.resourceName}`]

  if (input.title) {
    lines.unshift(`Мероприятие: ${input.title}`)
  }

  if (input.comment?.trim()) {
    lines.push(`Комментарий: ${input.comment.trim()}`)
  }

  return lines.join('\n')
}

const CALENDAR_HEADER = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'PRODID:-//SBR//Resource Booking//RU',
  'CALSCALE:GREGORIAN',
  'METHOD:PUBLISH',
  `X-WR-TIMEZONE:${APP_TIMEZONE}`,
]

function buildVeventLines(input: BookingCalendarInput): string[] {
  const start = zonedDateTimeToUtc(input.date, input.startHour)
  const end = zonedDateTimeToUtc(input.date, input.endHour)
  const stamp = formatUtcCompact(new Date())

  return [
    'BEGIN:VEVENT',
    `UID:booking-${input.bookingId}@sbr.local`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${formatUtcCompact(start)}`,
    `DTEND:${formatUtcCompact(end)}`,
    `SUMMARY:${escapeIcsText(input.title || input.resourceName)}`,
    `DESCRIPTION:${escapeIcsText(buildDescription(input))}`,
    ...(input.location ? [`LOCATION:${escapeIcsText(input.location)}`] : []),
    'STATUS:CONFIRMED',
    'END:VEVENT',
  ]
}

function renderCalendar(lines: string[], extraHeaderLines: string[] = []): string {
  const allLines = [
    ...CALENDAR_HEADER,
    ...extraHeaderLines,
    ...lines,
    'END:VCALENDAR',
  ]

  return `${allLines.map(foldLine).join('\r\n')}\r\n`
}

export function buildBookingIcs(input: BookingCalendarInput): string {
  return renderCalendar(buildVeventLines(input))
}

export function buildCalendarFeedIcs(bookings: BookingCalendarInput[]): string {
  return renderCalendar(
    bookings.flatMap((booking) => buildVeventLines(booking)),
    ['X-WR-CALNAME:СБР — мои бронирования'],
  )
}

export function buildGoogleCalendarUrl(input: BookingCalendarInput): string {
  const start = zonedDateTimeToUtc(input.date, input.startHour)
  const end = zonedDateTimeToUtc(input.date, input.endHour)
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: input.title || input.resourceName,
    dates: `${formatUtcCompact(start)}/${formatUtcCompact(end)}`,
    details: buildDescription(input),
  })

  if (input.location) {
    params.set('location', input.location)
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

export function buildBookingCalendarLinks(input: BookingCalendarInput): {
  calendarUrl: string
  googleCalendarUrl: string
} {
  return {
    calendarUrl: `/api/calendar/booking/${input.bookingId}`,
    googleCalendarUrl: buildGoogleCalendarUrl(input),
  }
}
