import { and, asc, ilike, ne, or, type SQL } from 'drizzle-orm'
import { db } from '../../db'
import { users } from '../../db/schema'
import type { UserSummary } from '../../../shared/types'
import { requireUser } from '../../utils/auth'
import { parseQuery, userSearchQuerySchema } from '../../utils/validation'

export default defineEventHandler(async (event): Promise<UserSummary[]> => {
  const currentUser = await requireUser(event)
  const query = parseQuery(event, userSearchQuerySchema)
  const conditions: SQL[] = []

  if (query.includeSelf !== '1') {
    conditions.push(ne(users.id, currentUser.id))
  }

  if (query.q) {
    const pattern = `%${query.q}%`
    conditions.push(or(ilike(users.name, pattern), ilike(users.email, pattern))!)
  }

  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      avatarUrl: users.avatarUrl,
    })
    .from(users)
    .where(and(...conditions))
    .orderBy(asc(users.name))
    .limit(20)
})
