import { and, asc, eq, inArray } from 'drizzle-orm'
import { createError } from 'h3'
import { db } from '../db'
import { bookingSlots, bookings, eventParticipants, events, notifications, resources } from '../db/schema'
import { getHoursInRange } from './slots'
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

function assertCreateBookingInput(input: CreateBookingInput): number[] {
  const title = input.title.trim()

  if (title.length === 0 || title.length > 200) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Некорректное название мероприятия',
      data: { code: 'INVALID_TITLE' },
    })
  }

  if (!isoDateSchema.safeParse(input.date).success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Некорректная дата',
      data: { code: 'INVALID_DATE' },
    })
  }

  if (!uuidSchema.safeParse(input.resourceId).success || !uuidSchema.safeParse(input.organizerId).success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Некорректный идентификатор',
      data: { code: 'INVALID_ID' },
    })
  }

  if ((input.comment?.length ?? 0) > 2000) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Комментарий слишком длинный',
      data: { code: 'COMMENT_TOO_LONG' },
    })
  }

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
    throw createError({
      statusCode: 409,
      statusMessage: 'Выбранное время уже занято',
      data: {
        code: 'SLOT_TAKEN',
        conflictingHours: rows.map((row) => row.hour).sort((a, b) => a - b),
      },
    })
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
  const participantIds = [...new Set(input.participantIds ?? [])].filter(
    (id) => id !== input.organizerId,
  )
  const responsibleIds = [...new Set(input.responsibleIds ?? [])].filter(
    (id) => id !== input.organizerId && !participantIds.includes(id),
  )

  try {
    return await db.transaction(async (tx) => {
      const [resource] = await tx
        .select({ id: resources.id, name: resources.name })
        .from(resources)
        .where(and(eq(resources.id, input.resourceId), eq(resources.isActive, true)))
        .limit(1)

      if (!resource) {
        throw createError({
          statusCode: 404,
          statusMessage: 'Ресурс не найден',
          data: { code: 'RESOURCE_NOT_FOUND' },
        })
      }

      const [event] = await tx
        .insert(events)
        .values({
          title: input.title.trim(),
          organizerId: input.organizerId,
          comment: input.comment?.trim() || null,
        })
        .returning()

      if (!event) {
        throw createError({
          statusCode: 500,
          statusMessage: 'Не удалось создать мероприятие',
          data: { code: 'EVENT_CREATE_FAILED' },
        })
      }

      const [booking] = await tx
        .insert(bookings)
        .values({
          eventId: event.id,
          resourceId: input.resourceId,
          createdBy: input.organizerId,
          date: input.date,
          startHour: input.startHour,
          endHour: input.endHour,
          comment: input.comment?.trim() || null,
        })
        .returning()

      if (!booking) {
        throw createError({
          statusCode: 500,
          statusMessage: 'Не удалось создать бронирование',
          data: { code: 'BOOKING_CREATE_FAILED' },
        })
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
        ...responsibleIds.map((userId) => ({
          eventId: event.id,
          userId,
          role: 'responsible' as const,
        })),
        ...participantIds.map((userId) => ({
          eventId: event.id,
          userId,
          role: 'participant' as const,
        })),
      ]

      if (participantRows.length > 0) {
        await tx.insert(eventParticipants).values(participantRows).onConflictDoNothing()
        await tx.insert(notifications).values(
          participantRows.map((participant) => ({
            userId: participant.userId,
            eventId: event.id,
            bookingId: booking.id,
            type: 'invitation' as const,
            title: `Приглашение: ${event.title}`,
            body: `Вас пригласили на мероприятие «${event.title}» в ресурсе «${resource.name}».`,
          })),
        )
      }

      return { event, booking, resource, hours }
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw createError({
        statusCode: 409,
        statusMessage: 'Выбранное время уже занято',
        data: { code: 'SLOT_TAKEN' },
      })
    }

    throw error
  }
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === '23505'
}
