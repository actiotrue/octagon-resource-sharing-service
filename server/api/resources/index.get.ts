import { and, asc, desc, eq, ilike, or, type SQL } from 'drizzle-orm'
import { db } from '../../db'
import { resources } from '../../db/schema'
import type { ResourceDto } from '../../../shared/types'
import { requireAdmin } from '../../utils/auth'
import { getResourceResponsibles } from '../../utils/resources'
import { parseQuery, resourceListQuerySchema } from '../../utils/validation'

export default defineEventHandler(async (event): Promise<ResourceDto[]> => {
  const query = parseQuery(event, resourceListQuerySchema)

  if (query.status !== 'active') {
    await requireAdmin(event)
  }

  const conditions: SQL[] = []

  if (query.status === 'active') {
    conditions.push(eq(resources.isActive, true))
  } else if (query.status === 'inactive') {
    conditions.push(eq(resources.isActive, false))
  }

  if (query.type) {
    conditions.push(eq(resources.type, query.type))
  }

  if (query.q) {
    const pattern = `%${query.q}%`
    conditions.push(or(ilike(resources.name, pattern), ilike(resources.description, pattern))!)
  }

  const orderBy =
    query.sort === 'name-desc'
      ? desc(resources.name)
      : query.sort === 'created'
        ? desc(resources.createdAt)
        : asc(resources.name)

  const rows = await db
    .select({
      id: resources.id,
      type: resources.type,
      name: resources.name,
      description: resources.description,
      imageUrl: resources.imageUrl,
      location: resources.location,
      capacity: resources.capacity,
      isActive: resources.isActive,
    })
    .from(resources)
    .where(and(...conditions))
    .orderBy(orderBy)

  const responsibles = await getResourceResponsibles(rows.map((row) => row.id))

  return rows.map((row) => ({
    ...row,
    responsibles: responsibles.get(row.id) ?? [],
  }))
})
