import { and, asc, eq, ne, or } from 'drizzle-orm'
import { createError, getRouterParam, setHeader } from 'h3'
import { db } from '../../db'
import { bookings, eventParticipants, events, resources, users } from '../../db/schema'
import { buildCalendarFeedIcs } from '../../utils/ics'

const ICS_EXTENSION_PATTERN = /\.ics$/i
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,64}$/

function calendarNotFound(): never {
  throw createError({
    statusCode: 404,
    statusMessage: 'Календарь не найден',
    data: { code: 'CALENDAR_NOT_FOUND', message: 'Календарь не найден' },
  })
}

/**
 * Персональный ICS-фид для подписки из календаря. Доступен без сессии по
 * секретному токену пользователя и содержит подтверждённые брони, где
 * пользователь — организатор или не отклонивший приглашение участник.
 */
export default defineEventHandler(async (event): Promise<string> => {
  const rawToken = getRouterParam(event, 'token') ?? ''
  const token = rawToken.replace(ICS_EXTENSION_PATTERN, '')

  if (!TOKEN_PATTERN.test(token)) {
    calendarNotFound()
  }

  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.calendarToken, token))
    .limit(1)

  if (!user) {
    calendarNotFound()
  }

  const rows = await db
    .select({
      eventId: events.id,
      bookingId: bookings.id,
      title: events.title,
      resourceName: resources.name,
      location: resources.location,
      comment: bookings.comment,
      date: bookings.date,
      startHour: bookings.startHour,
      endHour: bookings.endHour,
    })
    .from(bookings)
    .innerJoin(events, eq(events.id, bookings.eventId))
    .innerJoin(resources, eq(resources.id, bookings.resourceId))
    .leftJoin(
      eventParticipants,
      and(
        eq(eventParticipants.eventId, events.id),
        eq(eventParticipants.userId, user.id),
        ne(eventParticipants.status, 'declined'),
      ),
    )
    .where(
      and(
        eq(bookings.status, 'confirmed'),
        or(eq(events.organizerId, user.id), eq(eventParticipants.userId, user.id)),
      ),
    )
    .orderBy(asc(bookings.date), asc(bookings.startHour), asc(events.id), asc(bookings.id))

  const ics = buildCalendarFeedIcs(
    rows.map((row) => ({
      bookingId: row.bookingId,
      title: row.title,
      resourceName: row.resourceName,
      location: row.location,
      comment: row.comment,
      date: row.date,
      startHour: row.startHour,
      endHour: row.endHour,
    })),
  )

  setHeader(event, 'Content-Type', 'text/calendar; charset=utf-8')
  setHeader(event, 'Content-Disposition', 'inline; filename="sbr-calendar.ics"')
  setHeader(event, 'Cache-Control', 'private, no-store')

  return ics
})
