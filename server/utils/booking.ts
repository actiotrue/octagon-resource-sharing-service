import { and, asc, eq, inArray, ne, or } from 'drizzle-orm'
import { createError } from 'h3'
import { APP_TIMEZONE } from '../../shared/constants'
import type {
  AuthUserDto,
  BookingCancelledDto,
  MyBookingDto,
  MyBookingRole,
  MyBookingsResponse,
} from '../../shared/types'
import { db } from '../db'
import {
  bookingSlots,
  bookings,
  eventParticipants,
  events,
  notifications,
  resources,
  users,
} from '../db/schema'
import { buildBookingCalendarLinks } from './ics'
import { formatHour, getHoursInRange, isValidSlotRange } from './slots'
import { isoDateSchema, uuidSchema } from './validation'

export interface CreateBookingInput {
  title: string
  resourceId: string
  organizerId: string
  date: string
  startHour: number
  endHour: number
  comment?: string | null
  participantIds?: string[]
  responsibleIds?: string[]
}

function bookingError(
  statusCode: number,
  code: string,
  message: string,
  extra?: Record<string, unknown>,
): never {
  throw createError({
    statusCode,
    statusMessage: message,
    message,
    data: { code, message, ...extra },
  })
}

function getDatePartsInTimezone(now = new Date()): { date: string; hour: number } {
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

function assertDateBookable(date: string, startHour: number): void {
  const now = getDatePartsInTimezone()

  if (date < now.date) {
    bookingError(400, 'DATE_IN_PAST', 'Нельзя бронировать прошедшую дату')
  }

  if (date === now.date && startHour <= now.hour) {
    bookingError(400, 'TIME_IN_PAST', 'Это время уже прошло')
  }
}

function assertCreateBookingInput(input: CreateBookingInput): number[] {
  const title = input.title.trim()

  if (title.length === 0 || title.length > 200) {
    bookingError(400, 'INVALID_TITLE', 'Некорректное название мероприятия')
  }

  if (!isoDateSchema.safeParse(input.date).success) {
    bookingError(400, 'INVALID_DATE', 'Некорректная дата')
  }

  if (!uuidSchema.safeParse(input.resourceId).success || !uuidSchema.safeParse(input.organizerId).success) {
    bookingError(400, 'INVALID_ID', 'Некорректный идентификатор')
  }

  if (!isValidSlotRange(input.startHour, input.endHour)) {
    bookingError(400, 'INVALID_SLOT_RANGE', 'Выберите корректный непрерывный интервал времени')
  }

  if ((input.comment?.length ?? 0) > 2000) {
    bookingError(400, 'COMMENT_TOO_LONG', 'Комментарий слишком длинный')
  }

  for (const id of [...(input.participantIds ?? []), ...(input.responsibleIds ?? [])]) {
    if (!uuidSchema.safeParse(id).success) {
      bookingError(400, 'INVALID_PARTICIPANT_ID', 'Некорректный идентификатор участника')
    }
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

    bookingError(409, 'SLOT_TAKEN', 'Выбранное время уже занято', { conflictingHours })
  }
}

/**
 * Создаёт мероприятие, бронирование и слоты в одной транзакции.
 *
 * Если параллельный запрос успел занять хотя бы один слот, unique index
 * на booking_slots выбросит ошибку 23505, транзакция откатится целиком.
 */
export async function createBooking(input: CreateBookingInput) {
  const hours = assertCreateBookingInput(input)
  const organizerId = input.organizerId
  const participantIds = new Set(
    (input.participantIds ?? []).filter((id) => id !== organizerId),
  )
  const responsibleIds = new Set(
    (input.responsibleIds ?? []).filter((id) => id !== organizerId),
  )

  for (const id of responsibleIds) {
    participantIds.delete(id)
  }

  await assertSlotsAvailable(input.resourceId, input.date, hours)

  try {
    return await db.transaction(async (tx) => {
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
        bookingError(404, 'RESOURCE_NOT_FOUND', 'Ресурс не найден или недоступен')
      }

      const participantIdList = [...participantIds]
      const responsibleIdList = [...responsibleIds]
      const allUserIds = [...responsibleIdList, ...participantIdList]

      if (allUserIds.length > 0) {
        const existingUsers = await tx
          .select({ id: users.id })
          .from(users)
          .where(inArray(users.id, allUserIds))
        const existingSet = new Set(existingUsers.map((row) => row.id))
        const missingUserIds = allUserIds.filter((id) => !existingSet.has(id))

        if (missingUserIds.length > 0) {
          bookingError(400, 'PARTICIPANT_NOT_FOUND', 'Некоторые участники не найдены', {
            missingUserIds,
          })
        }
      }

      const [event] = await tx
        .insert(events)
        .values({
          title: input.title.trim(),
          organizerId,
          comment: input.comment?.trim() || null,
        })
        .returning()

      if (!event) {
        bookingError(500, 'EVENT_CREATE_FAILED', 'Не удалось создать мероприятие')
      }

      const [booking] = await tx
        .insert(bookings)
        .values({
          eventId: event.id,
          resourceId: input.resourceId,
          createdBy: organizerId,
          date: input.date,
          startHour: input.startHour,
          endHour: input.endHour,
          comment: input.comment?.trim() || null,
        })
        .returning()

      if (!booking) {
        bookingError(500, 'BOOKING_CREATE_FAILED', 'Не удалось создать бронирование')
      }

      await tx.insert(bookingSlots).values(
        hours.map((hour) => ({
          bookingId: booking.id,
          resourceId: input.resourceId,
          date: input.date,
          hour,
        })),
      )

      const participantRows = [
        ...responsibleIdList.map((userId) => ({
          eventId: event.id,
          userId,
          role: 'responsible' as const,
        })),
        ...participantIdList.map((userId) => ({
          eventId: event.id,
          userId,
          role: 'participant' as const,
        })),
      ]

      if (participantRows.length > 0) {
        await tx.insert(eventParticipants).values(participantRows).onConflictDoNothing()
      }

      const timeLabel = `${formatHour(input.startHour)}:00–${formatHour(input.endHour)}:00`
      const notificationRows = [
        {
          userId: organizerId,
          eventId: event.id,
          bookingId: booking.id,
          type: 'booking_created' as const,
          title: `Бронирование создано: ${event.title}`,
          body: `Вы забронировали «${resource.name}» на ${input.date}, ${timeLabel}.`,
        },
        ...participantRows.map((participant) => ({
          userId: participant.userId,
          eventId: event.id,
          bookingId: booking.id,
          type: 'invitation' as const,
          title: `Приглашение: ${event.title}`,
          body: `Вас пригласили на мероприятие «${event.title}» в ресурсе «${resource.name}» на ${input.date}, ${timeLabel}.`,
        })),
      ]

      await tx.insert(notifications).values(notificationRows)

      return { event, booking, resource, hours }
    })
  } catch (error) {
    if (isSlotConflict(error)) {
      bookingError(409, 'SLOT_TAKEN', 'Выбранное время уже занято')
    }

    throw error
  }
}

function getPostgresError(error: unknown): { code?: string; constraint?: string } | null {
  if (typeof error !== 'object' || error === null) {
    return null
  }

  const candidate = error as {
    code?: string
    constraint?: string
    cause?: { code?: string; constraint?: string }
  }

  if (typeof candidate.code === 'string') {
    return candidate
  }

  if (typeof candidate.cause?.code === 'string') {
    return candidate.cause
  }

  return null
}

function isSlotConflict(error: unknown): boolean {
  const pgError = getPostgresError(error)

  return (
    pgError?.code === '23505' &&
    (pgError.constraint === 'booking_slots_resource_date_hour_uq' || !pgError.constraint)
  )
}

function isPastBooking(
  date: string,
  endHour: number,
  now = getDatePartsInTimezone(),
): boolean {
  return date < now.date || (date === now.date && endHour <= now.hour)
}

export async function listUserBookings(user: AuthUserDto): Promise<MyBookingsResponse> {
  const memberships = await db
    .select({
      eventId: eventParticipants.eventId,
      role: eventParticipants.role,
    })
    .from(eventParticipants)
    .where(
      and(
        eq(eventParticipants.userId, user.id),
        ne(eventParticipants.status, 'declined'),
      ),
    )

  const membershipByEvent = new Map(
    memberships.map((membership) => [membership.eventId, membership.role]),
  )
  const participantEventIds = memberships.map((membership) => membership.eventId)
  const accessConditions = [
    eq(bookings.createdBy, user.id),
    eq(events.organizerId, user.id),
  ]

  if (participantEventIds.length > 0) {
    accessConditions.push(inArray(bookings.eventId, participantEventIds))
  }

  const rows = await db
    .select({
      id: bookings.id,
      eventId: bookings.eventId,
      eventTitle: events.title,
      organizerId: events.organizerId,
      organizerName: users.name,
      resourceId: bookings.resourceId,
      resourceName: resources.name,
      resourceType: resources.type,
      resourceLocation: resources.location,
      date: bookings.date,
      startHour: bookings.startHour,
      endHour: bookings.endHour,
      status: bookings.status,
      comment: bookings.comment,
      createdBy: bookings.createdBy,
      createdAt: bookings.createdAt,
    })
    .from(bookings)
    .innerJoin(events, eq(events.id, bookings.eventId))
    .innerJoin(resources, eq(resources.id, bookings.resourceId))
    .innerJoin(users, eq(users.id, events.organizerId))
    .where(and(eq(bookings.status, 'confirmed'), or(...accessConditions)!))

  const now = getDatePartsInTimezone()
  const upcoming: MyBookingDto[] = []
  const past: MyBookingDto[] = []

  for (const row of rows) {
    let role: MyBookingRole = 'participant'

    if (row.createdBy === user.id || row.organizerId === user.id) {
      role = 'organizer'
    } else if (membershipByEvent.get(row.eventId) === 'responsible') {
      role = 'responsible'
    }

    const pastBooking = isPastBooking(row.date, row.endHour, now)
    const calendar = buildBookingCalendarLinks({
      bookingId: row.id,
      title: row.eventTitle,
      resourceName: row.resourceName,
      location: row.resourceLocation,
      comment: row.comment,
      date: row.date,
      startHour: row.startHour,
      endHour: row.endHour,
    })
    const dto: MyBookingDto = {
      id: row.id,
      eventId: row.eventId,
      eventTitle: row.eventTitle,
      organizerName: row.organizerName,
      resourceId: row.resourceId,
      resourceName: row.resourceName,
      resourceType: row.resourceType,
      resourceLocation: row.resourceLocation,
      date: row.date,
      startHour: row.startHour,
      endHour: row.endHour,
      status: row.status,
      comment: row.comment,
      role,
      canCancel: !pastBooking && (role === 'organizer' || user.role === 'admin'),
      createdAt: row.createdAt.toISOString(),
      ...calendar,
    }

    if (pastBooking) {
      past.push(dto)
    } else {
      upcoming.push(dto)
    }
  }

  upcoming.sort(
    (a, b) => a.date.localeCompare(b.date) || a.startHour - b.startHour,
  )
  past.sort(
    (a, b) => b.date.localeCompare(a.date) || b.startHour - a.startHour,
  )

  return { upcoming, past }
}

/**
 * Отменяет подтверждённое бронирование: освобождает слоты и уведомляет
 * участников мероприятия. Отменить может организатор или администратор.
 */
export async function cancelBooking(
  bookingId: string,
  actor: Pick<AuthUserDto, 'id' | 'role'>,
): Promise<BookingCancelledDto> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({
        id: bookings.id,
        status: bookings.status,
        eventId: bookings.eventId,
        createdBy: bookings.createdBy,
        date: bookings.date,
        startHour: bookings.startHour,
        endHour: bookings.endHour,
        eventTitle: events.title,
        organizerId: events.organizerId,
        resourceName: resources.name,
      })
      .from(bookings)
      .innerJoin(events, eq(events.id, bookings.eventId))
      .innerJoin(resources, eq(resources.id, bookings.resourceId))
      .where(eq(bookings.id, bookingId))
      .limit(1)

    if (!row) {
      bookingError(404, 'BOOKING_NOT_FOUND', 'Бронирование не найдено')
    }

    const canCancel =
      actor.role === 'admin' || actor.id === row.createdBy || actor.id === row.organizerId

    if (!canCancel) {
      bookingError(403, 'FORBIDDEN', 'Нет прав на отмену этого бронирования')
    }

    if (row.status !== 'confirmed') {
      bookingError(409, 'BOOKING_ALREADY_CANCELLED', 'Бронирование уже отменено')
    }

    if (isPastBooking(row.date, row.endHour)) {
      bookingError(400, 'BOOKING_IN_PAST', 'Нельзя отменить прошедшее бронирование')
    }

    const [updated] = await tx
      .update(bookings)
      .set({ status: 'cancelled' })
      .where(and(eq(bookings.id, row.id), eq(bookings.status, 'confirmed')))
      .returning({ id: bookings.id })

    if (!updated) {
      bookingError(409, 'BOOKING_ALREADY_CANCELLED', 'Бронирование уже отменено')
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
    recipientIds.add(row.organizerId)
    recipientIds.add(row.createdBy)
    recipientIds.delete(actor.id)

    if (recipientIds.size > 0) {
      const timeLabel = `${formatHour(row.startHour)}:00–${formatHour(row.endHour)}:00`

      await tx.insert(notifications).values(
        [...recipientIds].map((userId) => ({
          userId,
          eventId: row.eventId,
          bookingId: row.id,
          type: 'booking_cancelled' as const,
          title: `Бронирование отменено: ${row.eventTitle}`,
          body: `Бронирование ресурса «${row.resourceName}» на ${row.date}, ${timeLabel} отменено.`,
        })),
      )
    }

    return { bookingId: row.id, status: 'cancelled' }
  })
}
