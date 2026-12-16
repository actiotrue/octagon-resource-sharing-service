import { and, asc, eq, inArray } from 'drizzle-orm'
import { createError } from 'h3'
import { APP_TIMEZONE } from '../../shared/constants'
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
