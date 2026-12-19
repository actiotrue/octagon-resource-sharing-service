import { and, eq, ne } from 'drizzle-orm'
import { createError, getRouterParam, setHeader } from 'h3'
import { db } from '../../../db'
import { bookings, eventParticipants, events, resources } from '../../../db/schema'
import { requireUser } from '../../../utils/auth'
import { buildBookingIcs } from '../../../utils/ics'
import { uuidSchema } from '../../../utils/validation'

export default defineEventHandler(async (event): Promise<string> => {
  const user = await requireUser(event)
  const id = getRouterParam(event, 'id')

  if (!id || !uuidSchema.safeParse(id).success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Некорректный идентификатор бронирования',
      data: { code: 'INVALID_BOOKING_ID', message: 'Некорректный идентификатор бронирования' },
    })
  }

  const [row] = await db
    .select({
      id: bookings.id,
      status: bookings.status,
      createdBy: bookings.createdBy,
      date: bookings.date,
      startHour: bookings.startHour,
      endHour: bookings.endHour,
      comment: bookings.comment,
      eventId: events.id,
      title: events.title,
      organizerId: events.organizerId,
      resourceName: resources.name,
      location: resources.location,
    })
    .from(bookings)
    .innerJoin(events, eq(events.id, bookings.eventId))
    .innerJoin(resources, eq(resources.id, bookings.resourceId))
    .where(eq(bookings.id, id))
    .limit(1)

  if (!row || row.status !== 'confirmed') {
    throw createError({
      statusCode: 404,
      statusMessage: 'Бронирование не найдено',
      data: { code: 'BOOKING_NOT_FOUND', message: 'Бронирование не найдено' },
    })
  }

  let canAccess =
    user.role === 'admin' || user.id === row.createdBy || user.id === row.organizerId

  if (!canAccess) {
    const [participant] = await db
      .select({ userId: eventParticipants.userId })
      .from(eventParticipants)
      .where(
        and(
          eq(eventParticipants.eventId, row.eventId),
          eq(eventParticipants.userId, user.id),
          ne(eventParticipants.status, 'declined'),
        ),
      )
      .limit(1)

    canAccess = Boolean(participant)
  }

  if (!canAccess) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Нет доступа к этому бронированию',
      data: { code: 'FORBIDDEN', message: 'Нет доступа к этому бронированию' },
    })
  }

  const ics = buildBookingIcs({
    bookingId: row.id,
    title: row.title,
    resourceName: row.resourceName,
    location: row.location,
    comment: row.comment,
    date: row.date,
    startHour: row.startHour,
    endHour: row.endHour,
  })

  setHeader(event, 'Content-Type', 'text/calendar; charset=utf-8')
  setHeader(event, 'Content-Disposition', `attachment; filename="booking-${row.id}.ics"`)
  setHeader(event, 'Cache-Control', 'private, no-store')

  return ics
})
