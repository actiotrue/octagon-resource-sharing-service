import { and, asc, eq, inArray, ne } from 'drizzle-orm'
import type { BookingCancelledDto, BookingCreatedDto } from '../../shared/types'
import { db } from '../db'
import {
  bookingSlots,
  bookings,
  eventParticipants,
  events,
  notifications,
  resources,
} from '../db/schema'
import { apiError, isSlotConflict } from './appError'
import { getEventAccess } from './events'
import { buildBookingCalendarLinks } from './ics'
import { formatHour, getHoursInRange, isValidSlotRange } from './slots'
import { getDatePartsInTimezone, isPastBooking } from './time'
import { isoDateSchema, uuidSchema } from './validation'

export interface AddResourceToEventInput {
  eventId: string
  actorId: string
  resourceId: string
  date: string
  startHour: number
  endHour: number
  comment?: string | null
}

function assertDateBookable(date: string, startHour: number): void {
  const now = getDatePartsInTimezone()

  if (date < now.date) {
    apiError(400, 'DATE_IN_PAST', 'Нельзя бронировать прошедшую дату')
  }

  if (date === now.date && startHour <= now.hour) {
    apiError(400, 'TIME_IN_PAST', 'Это время уже прошло')
  }
}

function assertBookingInput(input: AddResourceToEventInput): number[] {
  if (!uuidSchema.safeParse(input.eventId).success || !uuidSchema.safeParse(input.resourceId).success) {
    apiError(400, 'INVALID_ID', 'Некорректный идентификатор')
  }

  if (!uuidSchema.safeParse(input.actorId).success) {
    apiError(400, 'INVALID_ID', 'Некорректный идентификатор пользователя')
  }

  if (!isoDateSchema.safeParse(input.date).success) {
    apiError(400, 'INVALID_DATE', 'Некорректная дата')
  }

  if (!isValidSlotRange(input.startHour, input.endHour)) {
    apiError(400, 'INVALID_SLOT_RANGE', 'Выберите корректный непрерывный интервал времени')
  }

  if ((input.comment?.length ?? 0) > 2000) {
    apiError(400, 'COMMENT_TOO_LONG', 'Комментарий слишком длинный')
  }

  assertDateBookable(input.date, input.startHour)

  return getHoursInRange(input.startHour, input.endHour)
}

export async function getBookedHours(resourceId: string, date: string): Promise<number[]> {
  const rows = await db
    .select({ hour: bookingSlots.hour })
    .from(bookingSlots)
    .innerJoin(bookings, eq(bookings.id, bookingSlots.bookingId))
    .where(
      and(
        eq(bookingSlots.resourceId, resourceId),
        eq(bookingSlots.date, date),
        eq(bookings.status, 'confirmed'),
      ),
    )
    .orderBy(asc(bookingSlots.hour))

  return rows.map((row) => row.hour)
}

export async function assertSlotsAvailable(
  resourceId: string,
  date: string,
  hours: number[],
): Promise<void> {
  if (hours.length === 0) {
    return
  }

  const rows = await db
    .select({ hour: bookingSlots.hour })
    .from(bookingSlots)
    .innerJoin(bookings, eq(bookings.id, bookingSlots.bookingId))
    .where(
      and(
        eq(bookingSlots.resourceId, resourceId),
        eq(bookingSlots.date, date),
        inArray(bookingSlots.hour, hours),
        eq(bookings.status, 'confirmed'),
      ),
    )

  if (rows.length > 0) {
    const conflictingHours = rows.map((row) => row.hour).sort((a, b) => a - b)

    apiError(409, 'SLOT_TAKEN', 'Выбранное время уже занято', { conflictingHours })
  }
}

/**
 * Добавляет ресурс к существующему активному мероприятию: создаёт бронь и
 * занимает слоты в одной транзакции. Управлять могут организатор и принявшие
 * приглашение ответственные.
 *
 * Если параллельный запрос успел занять хотя бы один слот, unique index
 * на booking_slots выбросит ошибку 23505, транзакция откатится целиком.
 */
export async function addResourceToEvent(
  input: AddResourceToEventInput,
): Promise<BookingCreatedDto> {
  const hours = assertBookingInput(input)

  await assertSlotsAvailable(input.resourceId, input.date, hours)

  try {
    return await db.transaction(async (tx) => {
      // Блокируем строку мероприятия: отмена мероприятия и добавление ресурса
      // сериализуются, поэтому подтверждённая бронь не появится на отменённом
      // мероприятии.
      const [eventRow] = await tx
        .select({
          id: events.id,
          title: events.title,
          organizerId: events.organizerId,
          status: events.status,
        })
        .from(events)
        .where(eq(events.id, input.eventId))
        .for('update')
        .limit(1)

      if (!eventRow) {
        apiError(404, 'EVENT_NOT_FOUND', 'Мероприятие не найдено')
      }

      let canManage = false

      if (eventRow.organizerId === input.actorId) {
        canManage = eventRow.status === 'active'
      } else {
        const [participant] = await tx
          .select({
            role: eventParticipants.role,
            status: eventParticipants.status,
          })
          .from(eventParticipants)
          .where(
            and(
              eq(eventParticipants.eventId, input.eventId),
              eq(eventParticipants.userId, input.actorId),
            ),
          )
          .limit(1)

        if (!participant || participant.status === 'declined') {
          apiError(403, 'FORBIDDEN', 'Нет доступа к этому мероприятию')
        }

        canManage =
          participant.role === 'responsible' &&
          participant.status === 'accepted' &&
          eventRow.status === 'active'
      }

      if (!canManage) {
        if (eventRow.status !== 'active') {
          apiError(409, 'EVENT_CANCELLED', 'Мероприятие отменено')
        }

        apiError(
          403,
          'FORBIDDEN',
          'Управлять мероприятием могут только организатор и ответственные',
        )
      }

      const [resource] = await tx
        .select({
          id: resources.id,
          name: resources.name,
          type: resources.type,
          location: resources.location,
        })
        .from(resources)
        .where(and(eq(resources.id, input.resourceId), eq(resources.isActive, true)))
        .limit(1)

      if (!resource) {
        apiError(404, 'RESOURCE_NOT_FOUND', 'Ресурс не найден или недоступен')
      }

      const [booking] = await tx
        .insert(bookings)
        .values({
          eventId: input.eventId,
          resourceId: input.resourceId,
          createdBy: input.actorId,
          date: input.date,
          startHour: input.startHour,
          endHour: input.endHour,
          comment: input.comment?.trim() || null,
        })
        .returning()

      if (!booking) {
        apiError(500, 'BOOKING_CREATE_FAILED', 'Не удалось создать бронирование')
      }

      await tx.insert(bookingSlots).values(
        hours.map((hour) => ({
          bookingId: booking.id,
          resourceId: input.resourceId,
          date: input.date,
          hour,
        })),
      )

      const participants = await tx
        .select({ userId: eventParticipants.userId })
        .from(eventParticipants)
        .where(
          and(
            eq(eventParticipants.eventId, input.eventId),
            ne(eventParticipants.status, 'declined'),
          ),
        )

      const recipientIds = new Set<string>(participants.map((item) => item.userId))
      recipientIds.add(eventRow.organizerId)
      recipientIds.delete(input.actorId)

      if (recipientIds.size > 0) {
        const timeLabel = `${formatHour(input.startHour)}:00–${formatHour(input.endHour)}:00`

        await tx.insert(notifications).values(
          [...recipientIds].map((userId) => ({
            userId,
            eventId: input.eventId,
            bookingId: booking.id,
            type: 'booking_created' as const,
            title: `Ресурс добавлен: ${eventRow.title}`,
            body: `К мероприятию «${eventRow.title}» добавлен ресурс «${resource.name}» на ${input.date}, ${timeLabel}.`,
          })),
        )
      }

      const bookingDto = {
        id: booking.id,
        eventId: booking.eventId,
        resourceId: booking.resourceId,
        createdBy: booking.createdBy,
        date: booking.date,
        startHour: booking.startHour,
        endHour: booking.endHour,
        status: booking.status,
        comment: booking.comment,
        createdAt: booking.createdAt.toISOString(),
        updatedAt: booking.updatedAt.toISOString(),
      }

      const calendar = buildBookingCalendarLinks({
        bookingId: booking.id,
        title: eventRow.title,
        resourceName: resource.name,
        location: resource.location,
        comment: booking.comment,
        date: booking.date,
        startHour: booking.startHour,
        endHour: booking.endHour,
      })

      return {
        booking: bookingDto,
        event: { id: eventRow.id, title: eventRow.title },
        resource: { id: resource.id, name: resource.name, type: resource.type },
        hours,
        ...calendar,
      }
    })
  } catch (error) {
    if (isSlotConflict(error)) {
      const bookedHours = await getBookedHours(input.resourceId, input.date)
      const conflictingHours = hours.filter((hour) => bookedHours.includes(hour))

      apiError(409, 'SLOT_TAKEN', 'Выбранное время уже занято', { conflictingHours })
    }

    throw error
  }
}

/**
 * Убирает ресурс из мероприятия: отменяет бронь, освобождает слоты и
 * уведомляет остальных участников. Управлять могут организатор и принявшие
 * приглашение ответственные; администратор получит права позже.
 */
export async function cancelBooking(
  bookingId: string,
  actorId: string,
): Promise<BookingCancelledDto> {
  if (!uuidSchema.safeParse(bookingId).success) {
    apiError(400, 'INVALID_BOOKING_ID', 'Некорректный идентификатор бронирования')
  }

  const [row] = await db
    .select({
      id: bookings.id,
      status: bookings.status,
      eventId: bookings.eventId,
      createdBy: bookings.createdBy,
      date: bookings.date,
      startHour: bookings.startHour,
      endHour: bookings.endHour,
      resourceName: resources.name,
    })
    .from(bookings)
    .innerJoin(resources, eq(resources.id, bookings.resourceId))
    .where(eq(bookings.id, bookingId))
    .limit(1)

  if (!row) {
    apiError(404, 'BOOKING_NOT_FOUND', 'Бронирование не найдено')
  }

  const access = await getEventAccess(row.eventId, actorId)

  if (!access.canManage) {
    if (access.event.status !== 'active') {
      apiError(409, 'EVENT_CANCELLED', 'Мероприятие отменено')
    }

    apiError(
      403,
      'FORBIDDEN',
      'Убирать ресурсы могут только организатор и ответственные',
    )
  }

  if (row.status !== 'confirmed') {
    apiError(409, 'BOOKING_ALREADY_CANCELLED', 'Ресурс уже убран из мероприятия')
  }

  if (isPastBooking(row.date, row.endHour)) {
    apiError(400, 'BOOKING_IN_PAST', 'Нельзя убрать прошедший ресурс')
  }

  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(bookings)
      .set({ status: 'cancelled' })
      .where(and(eq(bookings.id, row.id), eq(bookings.status, 'confirmed')))
      .returning({ id: bookings.id })

    if (!updated) {
      apiError(409, 'BOOKING_ALREADY_CANCELLED', 'Ресурс уже убран из мероприятия')
    }

    await tx.delete(bookingSlots).where(eq(bookingSlots.bookingId, row.id))

    const participants = await tx
      .select({ userId: eventParticipants.userId })
      .from(eventParticipants)
      .where(
        and(
          eq(eventParticipants.eventId, row.eventId),
          ne(eventParticipants.status, 'declined'),
        ),
      )

    const recipientIds = new Set<string>(participants.map((item) => item.userId))
    recipientIds.add(access.event.organizerId)
    recipientIds.add(row.createdBy)
    recipientIds.delete(actorId)

    if (recipientIds.size > 0) {
      const timeLabel = `${formatHour(row.startHour)}:00–${formatHour(row.endHour)}:00`

      await tx.insert(notifications).values(
        [...recipientIds].map((userId) => ({
          userId,
          eventId: row.eventId,
          bookingId: row.id,
          type: 'booking_cancelled' as const,
          title: `Ресурс убран: ${access.event.title}`,
          body: `Ресурс «${row.resourceName}» убран из мероприятия «${access.event.title}» (${row.date}, ${timeLabel}).`,
        })),
      )
    }

    return { bookingId: row.id, status: 'cancelled' }
  })
}
