import { and, asc, desc, eq, ilike, or } from 'drizzle-orm'
import { db } from '../../db'
import { resources } from '../../db/schema'
import type { ResourceDto } from '../../../shared/types'
import { parseQuery, resourceListQuerySchema } from '../../utils/validation'

export default defineEventHandler(async (event): Promise<ResourceDto[]> => {
  const query = parseQuery(event, resourceListQuerySchema)
  const conditions = [eq(resources.isActive, true)]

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

  return db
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
})
