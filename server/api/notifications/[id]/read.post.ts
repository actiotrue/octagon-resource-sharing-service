import { and, eq } from 'drizzle-orm'
import { createError, getRouterParam } from 'h3'
import { db } from '../../../db'
import { notifications } from '../../../db/schema'
import type { NotificationDto } from '../../../../shared/types'
import { requireUser } from '../../../utils/auth'
import { uuidSchema } from '../../../utils/validation'

export default defineEventHandler(async (event): Promise<NotificationDto> => {
  const user = await requireUser(event)
  const id = getRouterParam(event, 'id')

  if (!id || !uuidSchema.safeParse(id).success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Некорректный идентификатор уведомления',
      data: { code: 'INVALID_NOTIFICATION_ID', message: 'Некорректный идентификатор уведомления' },
    })
  }

  const [updated] = await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.id, id), eq(notifications.userId, user.id)))
    .returning({
      id: notifications.id,
      type: notifications.type,
      title: notifications.title,
      body: notifications.body,
      eventId: notifications.eventId,
      bookingId: notifications.bookingId,
      readAt: notifications.readAt,
      createdAt: notifications.createdAt,
    })

  if (!updated) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Уведомление не найдено',
      data: { code: 'NOTIFICATION_NOT_FOUND', message: 'Уведомление не найдено' },
    })
  }

  return {
    ...updated,
    readAt: updated.readAt?.toISOString() ?? null,
    createdAt: updated.createdAt.toISOString(),
  }
})
