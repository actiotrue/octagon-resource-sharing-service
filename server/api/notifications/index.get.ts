import { and, desc, eq, isNull, sql } from 'drizzle-orm'
import { db } from '../../db'
import { notifications } from '../../db/schema'
import type { NotificationsResponse } from '../../../shared/types'
import { requireUser } from '../../utils/auth'

export default defineEventHandler(async (event): Promise<NotificationsResponse> => {
  const user = await requireUser(event)

  const items = await db
    .select({
      id: notifications.id,
      type: notifications.type,
      title: notifications.title,
      body: notifications.body,
      eventId: notifications.eventId,
      bookingId: notifications.bookingId,
      readAt: notifications.readAt,
      createdAt: notifications.createdAt,
    })
    .from(notifications)
    .where(eq(notifications.userId, user.id))
    .orderBy(desc(notifications.createdAt))
    .limit(50)

  const [unread] = await db
    .select({ value: sql<number>`count(*)::int` })
    .from(notifications)
    .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)))

  return {
    items: items.map((item) => ({
      ...item,
      readAt: item.readAt?.toISOString() ?? null,
      createdAt: item.createdAt.toISOString(),
    })),
    unreadCount: unread?.value ?? 0,
  }
})
