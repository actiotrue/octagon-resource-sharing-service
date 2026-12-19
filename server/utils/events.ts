import { and, asc, eq, inArray, ne, or } from 'drizzle-orm'
import type {
  AuthUserDto,
  EventCancelledDto,
  EventDto,
  MyEventBookingDto,
  MyEventDto,
  MyEventsResponse,
  MyEventRole,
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
import { apiError } from './appError'
import { buildBookingCalendarLinks } from './ics'
import { getDatePartsInTimezone, isPastBooking } from './time'
import { uuidSchema } from './validation'

export interface CreateEventInput {
  organizerId: string
  title: string
  comment?: string | null
  participantIds?: string[]
  responsibleIds?: string[]
}

export interface EventAccess {
  event: {
    id: string
    title: string
    organizerId: string
    comment: string | null
    status: 'active' | 'cancelled'
    createdAt: Date
    updatedAt: Date
  }
  role: MyEventRole
  canManage: boolean
}

function toEventDto(event: {
  id: string
  title: string
  organizerId: string
  comment: string | null
  status: 'active' | 'cancelled'
  createdAt: Date
  updatedAt: Date
}): EventDto {
  return {
    id: event.id,
    title: event.title,
    organizerId: event.organizerId,
    comment: event.comment,
    status: event.status,
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
  }
}

/**
 * Возвращает доступ пользователя к мероприятию.
 *
 * Организатор всегда считается ответственным по умолчанию. Приглашённый
 * ответственный получает права управления только после принятия приглашения.
 */
export async function getEventAccess(eventId: string, userId: string): Promise<EventAccess> {
  if (!uuidSchema.safeParse(eventId).success) {
    apiError(400, 'INVALID_EVENT_ID', 'Некорректный идентификатор мероприятия')
  }

  const [event] = await db
    .select({
      id: events.id,
      title: events.title,
      organizerId: events.organizerId,
      comment: events.comment,
      status: events.status,
      createdAt: events.createdAt,
      updatedAt: events.updatedAt,
    })
    .from(events)
    .where(eq(events.id, eventId))
    .limit(1)

  if (!event) {
    apiError(404, 'EVENT_NOT_FOUND', 'Мероприятие не найдено')
  }

  if (event.organizerId === userId) {
    return {
      event,
      role: 'organizer',
      canManage: event.status === 'active',
    }
  }

  const [participant] = await db
    .select({
      role: eventParticipants.role,
      status: eventParticipants.status,
    })
    .from(eventParticipants)
    .where(
      and(
        eq(eventParticipants.eventId, eventId),
        eq(eventParticipants.userId, userId),
      ),
    )
    .limit(1)

  if (!participant || participant.status === 'declined') {
    apiError(403, 'FORBIDDEN', 'Нет доступа к этому мероприятию')
  }

  return {
    event,
    role: participant.role,
    canManage:
      participant.role === 'responsible' &&
      participant.status === 'accepted' &&
      event.status === 'active',
  }
}

export async function assertCanManageEvent(eventId: string, userId: string): Promise<EventAccess> {
  const access = await getEventAccess(eventId, userId)

  if (!access.canManage) {
    if (access.event.status !== 'active') {
      apiError(409, 'EVENT_CANCELLED', 'Мероприятие отменено')
    }

    apiError(
      403,
      'FORBIDDEN',
      'Управлять мероприятием могут только организатор и ответственные',
    )
  }

  return access
}

export async function createUserEvent(input: CreateEventInput): Promise<EventDto> {
  const title = input.title.trim()

  if (title.length === 0 || title.length > 200) {
    apiError(400, 'INVALID_TITLE', 'Некорректное название мероприятия')
  }

  if ((input.comment?.length ?? 0) > 2000) {
    apiError(400, 'COMMENT_TOO_LONG', 'Комментарий слишком длинный')
  }

  if (!uuidSchema.safeParse(input.organizerId).success) {
    apiError(400, 'INVALID_ID', 'Некорректный идентификатор пользователя')
  }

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

  const allUserIds = [...responsibleIds, ...participantIds]

  for (const id of allUserIds) {
    if (!uuidSchema.safeParse(id).success) {
      apiError(400, 'INVALID_PARTICIPANT_ID', 'Некорректный идентификатор участника')
    }
  }

  if (allUserIds.length > 0) {
    const existingUsers = await db
      .select({ id: users.id })
      .from(users)
      .where(inArray(users.id, allUserIds))
    const existingSet = new Set(existingUsers.map((row) => row.id))
    const missingUserIds = allUserIds.filter((id) => !existingSet.has(id))

    if (missingUserIds.length > 0) {
      apiError(400, 'PARTICIPANT_NOT_FOUND', 'Некоторые участники не найдены', {
        missingUserIds,
      })
    }
  }

  return db.transaction(async (tx) => {
    const [event] = await tx
      .insert(events)
      .values({
        title,
        organizerId,
        comment: input.comment?.trim() || null,
      })
      .returning()

    if (!event) {
      apiError(500, 'EVENT_CREATE_FAILED', 'Не удалось создать мероприятие')
    }

    const rows = [
      ...[...responsibleIds].map((userId) => ({
        eventId: event.id,
        userId,
        role: 'responsible' as const,
      })),
      ...[...participantIds].map((userId) => ({
        eventId: event.id,
        userId,
        role: 'participant' as const,
      })),
    ]

    if (rows.length > 0) {
      await tx.insert(eventParticipants).values(rows)
      await tx.insert(notifications).values(
        rows.map((row) => ({
          userId: row.userId,
          eventId: event.id,
          type: 'invitation' as const,
          title: `Приглашение: ${event.title}`,
          body:
            row.role === 'responsible'
              ? `Вы назначены ответственным на мероприятии «${event.title}».`
              : `Вас пригласили на мероприятие «${event.title}».`,
        })),
      )
    }

    return toEventDto(event)
  })
}

export async function listUserEvents(
  user: AuthUserDto,
  options: { manageableOnly?: boolean } = {},
): Promise<MyEventsResponse> {
  const memberships = await db
    .select({
      eventId: eventParticipants.eventId,
      role: eventParticipants.role,
      status: eventParticipants.status,
    })
    .from(eventParticipants)
    .where(
      and(
        eq(eventParticipants.userId, user.id),
        ne(eventParticipants.status, 'declined'),
      ),
    )

  const membershipByEvent = new Map(
    memberships.map((membership) => [membership.eventId, membership]),
  )
  const memberEventIds = memberships.map((membership) => membership.eventId)
  const accessConditions = [eq(events.organizerId, user.id)]

  if (memberEventIds.length > 0) {
    accessConditions.push(inArray(events.id, memberEventIds))
  }

  const eventRows = await db
    .select({
      id: events.id,
      title: events.title,
      organizerId: events.organizerId,
      organizerName: users.name,
      comment: events.comment,
      status: events.status,
      createdAt: events.createdAt,
    })
    .from(events)
    .innerJoin(users, eq(users.id, events.organizerId))
    .where(or(...accessConditions)!)

  const visibleEvents = eventRows.filter((row) => {
    const isOrganizer = row.organizerId === user.id
    const membership = membershipByEvent.get(row.id)

    if (options.manageableOnly) {
      if (row.status !== 'active') {
        return false
      }

      if (isOrganizer) {
        return true
      }

      return membership?.role === 'responsible' && membership.status === 'accepted'
    }

    return isOrganizer || Boolean(membership)
  })

  if (visibleEvents.length === 0) {
    return { active: [], cancelled: [] }
  }

  const eventIds = visibleEvents.map((row) => row.id)
  const bookingRows = await db
    .select({
      id: bookings.id,
      eventId: bookings.eventId,
      resourceId: bookings.resourceId,
      resourceName: resources.name,
      resourceType: resources.type,
      resourceLocation: resources.location,
      date: bookings.date,
      startHour: bookings.startHour,
      endHour: bookings.endHour,
      status: bookings.status,
      comment: bookings.comment,
    })
    .from(bookings)
    .innerJoin(resources, eq(resources.id, bookings.resourceId))
    .where(inArray(bookings.eventId, eventIds))
    .orderBy(asc(bookings.date), asc(bookings.startHour))

  const bookingsByEvent = new Map<string, typeof bookingRows>()
  for (const row of bookingRows) {
    const list = bookingsByEvent.get(row.eventId) ?? []
    list.push(row)
    bookingsByEvent.set(row.eventId, list)
  }

  const now = getDatePartsInTimezone()
  const active: MyEventDto[] = []
  const cancelled: MyEventDto[] = []

  for (const row of visibleEvents) {
    const membership = membershipByEvent.get(row.id)
    let role: MyEventRole = 'participant'

    if (row.organizerId === user.id) {
      role = 'organizer'
    } else if (membership?.role === 'responsible') {
      role = 'responsible'
    }

    const canManage =
      row.status === 'active' &&
      (role === 'organizer' ||
        (membership?.role === 'responsible' && membership.status === 'accepted'))

    const eventBookings: MyEventBookingDto[] = (bookingsByEvent.get(row.id) ?? []).map(
      (booking) => {
        const past = isPastBooking(booking.date, booking.endHour, now)
        const calendar = buildBookingCalendarLinks({
          bookingId: booking.id,
          title: row.title,
          resourceName: booking.resourceName,
          location: booking.resourceLocation,
          comment: booking.comment,
          date: booking.date,
          startHour: booking.startHour,
          endHour: booking.endHour,
        })

        return {
          id: booking.id,
          resourceId: booking.resourceId,
          resourceName: booking.resourceName,
          resourceType: booking.resourceType,
          resourceLocation: booking.resourceLocation,
          date: booking.date,
          startHour: booking.startHour,
          endHour: booking.endHour,
          status: booking.status,
          comment: booking.comment,
          canRemove: canManage && booking.status === 'confirmed' && !past,
          ...calendar,
        }
      },
    )

    const dto: MyEventDto = {
      id: row.id,
      title: row.title,
      organizerId: row.organizerId,
      organizerName: row.organizerName,
      comment: row.comment,
      status: row.status,
      role,
      canManage,
      canCancel: canManage,
      bookings: eventBookings,
      createdAt: row.createdAt.toISOString(),
    }

    if (row.status === 'cancelled') {
      cancelled.push(dto)
    } else {
      active.push(dto)
    }
  }

  const firstConfirmedDate = (item: MyEventDto): string =>
    item.bookings
      .filter((booking) => booking.status === 'confirmed')
      .map((booking) => booking.date)
      .sort()[0] ?? '9999-12-31'

  active.sort(
    (a, b) =>
      firstConfirmedDate(a).localeCompare(firstConfirmedDate(b)) ||
      b.createdAt.localeCompare(a.createdAt),
  )
  cancelled.sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  return { active, cancelled }
}

/**
 * Отменяет мероприятие: будущие подтверждённые брони отменяются, слоты
 * освобождаются, прошедшие брони остаются в истории. Уведомляются участники,
 * ответственные и организатор (кроме инициатора).
 */
export async function cancelEvent(
  eventId: string,
  actorId: string,
): Promise<EventCancelledDto> {
  const access = await assertCanManageEvent(eventId, actorId)

  if (access.event.status !== 'active') {
    apiError(409, 'EVENT_ALREADY_CANCELLED', 'Мероприятие уже отменено')
  }

  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(events)
      .set({ status: 'cancelled' })
      .where(and(eq(events.id, eventId), eq(events.status, 'active')))
      .returning({ id: events.id })

    if (!updated) {
      apiError(409, 'EVENT_ALREADY_CANCELLED', 'Мероприятие уже отменено')
    }

    const confirmedBookings = await tx
      .select({
        id: bookings.id,
        date: bookings.date,
        endHour: bookings.endHour,
      })
      .from(bookings)
      .where(
        and(
          eq(bookings.eventId, eventId),
          eq(bookings.status, 'confirmed'),
        ),
      )

    const now = getDatePartsInTimezone()
    const futureBookingIds = confirmedBookings
      .filter((booking) => !isPastBooking(booking.date, booking.endHour, now))
      .map((booking) => booking.id)

    if (futureBookingIds.length > 0) {
      await tx
        .update(bookings)
        .set({ status: 'cancelled' })
        .where(
          and(
            inArray(bookings.id, futureBookingIds),
            eq(bookings.status, 'confirmed'),
          ),
        )

      await tx
        .delete(bookingSlots)
        .where(inArray(bookingSlots.bookingId, futureBookingIds))
    }

    const participants = await tx
      .select({ userId: eventParticipants.userId })
      .from(eventParticipants)
      .where(
        and(
          eq(eventParticipants.eventId, eventId),
          ne(eventParticipants.status, 'declined'),
        ),
      )

    const recipientIds = new Set<string>(participants.map((item) => item.userId))
    recipientIds.add(access.event.organizerId)
    recipientIds.delete(actorId)

    if (recipientIds.size > 0) {
      await tx.insert(notifications).values(
        [...recipientIds].map((userId) => ({
          userId,
          eventId,
          type: 'event_cancelled' as const,
          title: `Мероприятие отменено: ${access.event.title}`,
          body: `Мероприятие «${access.event.title}» отменено. Все будущие брони освобождены.`,
        })),
      )
    }

    return { eventId, status: 'cancelled' as const }
  })
}
