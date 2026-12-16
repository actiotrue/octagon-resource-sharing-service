import { and, eq, isNull } from 'drizzle-orm'
import { db } from '../../db'
import { notifications } from '../../db/schema'
import { requireUser } from '../../utils/auth'

export default defineEventHandler(async (event): Promise<{ updated: number }> => {
  const user = await requireUser(event)

  const updated = await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)))
    .returning({ id: notifications.id })

  return { updated: updated.length }
})
