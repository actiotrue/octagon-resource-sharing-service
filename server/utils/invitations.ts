import { and, eq } from 'drizzle-orm'
import { createError, type H3Event } from 'h3'
import { db } from '../db'
import { eventParticipants, events, notifications } from '../db/schema'
import { requireUser } from './auth'
import { uuidSchema } from './validation'

export async function respondToInvitation(
  httpEvent: H3Event,
  eventId: string | undefined,
  action: 'accept' | 'decline',
): Promise<{ status: 'accepted' | 'declined' }> {
  const user = await requireUser(httpEvent)

  if (!eventId || !uuidSchema.safeParse(eventId).success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Некорректный идентификатор приглашения',
      data: { code: 'INVALID_INVITATION_ID', message: 'Некорректный идентификатор приглашения' },
    })
  }

  const status = action === 'accept' ? 'accepted' : 'declined'

  return db.transaction(async (tx) => {
    const [participant] = await tx
      .select({ status: eventParticipants.status })
      .from(eventParticipants)
      .where(
        and(
          eq(eventParticipants.eventId, eventId),
          eq(eventParticipants.userId, user.id),
        ),
      )
      .for('update')
      .limit(1)

    if (!participant) {
      throw createError({
        statusCode: 404,
        statusMessage: 'Приглашение не найдено',
        data: { code: 'INVITATION_NOT_FOUND', message: 'Приглашение не найдено' },
      })
    }

    if (participant.status !== 'pending') {
      throw createError({
        statusCode: 409,
        statusMessage: 'Приглашение уже обработано',
        data: { code: 'INVITATION_ALREADY_RESPONDED', message: 'Приглашение уже обработано' },
      })
    }

    const [eventRow] = await tx
      .select({
        id: events.id,
        title: events.title,
        organizerId: events.organizerId,
        status: events.status,
      })
      .from(events)
      .where(eq(events.id, eventId))
      .for('update')
      .limit(1)

    if (!eventRow) {
      throw createError({
        statusCode: 404,
        statusMessage: 'Мероприятие не найдено',
        data: { code: 'EVENT_NOT_FOUND', message: 'Мероприятие не найдено' },
      })
    }

    if (eventRow.status !== 'active') {
      throw createError({
        statusCode: 409,
        statusMessage: 'Мероприятие отменено',
        data: { code: 'EVENT_CANCELLED', message: 'Мероприятие отменено' },
      })
    }

    const [updated] = await tx
      .update(eventParticipants)
      .set({ status, respondedAt: new Date() })
      .where(
        and(
          eq(eventParticipants.eventId, eventId),
          eq(eventParticipants.userId, user.id),
          eq(eventParticipants.status, 'pending'),
        ),
      )
      .returning({ userId: eventParticipants.userId })

    if (!updated) {
      throw createError({
        statusCode: 409,
        statusMessage: 'Приглашение уже обработано',
        data: { code: 'INVITATION_ALREADY_RESPONDED', message: 'Приглашение уже обработано' },
      })
    }

    if (eventRow.organizerId !== user.id) {
      await tx.insert(notifications).values({
        userId: eventRow.organizerId,
        eventId: eventRow.id,
        type: action === 'accept' ? 'invitation_accepted' : 'invitation_declined',
        title:
          action === 'accept'
            ? `Приглашение принято: ${eventRow.title}`
            : `Приглашение отклонено: ${eventRow.title}`,
        body:
          action === 'accept'
            ? `${user.name} принял(а) приглашение на мероприятие «${eventRow.title}».`
            : `${user.name} отклонил(а) приглашение на мероприятие «${eventRow.title}».`,
      })
    }

    return { status }
  })
}
