import { eq } from 'drizzle-orm'
import { createError, getRouterParam } from 'h3'
import { db } from '../../db'
import { resourceResponsibles, resources, users } from '../../db/schema'
import type { ResourceDto } from '../../../shared/types'
import { uuidSchema } from '../../utils/validation'

export default defineEventHandler(async (event): Promise<ResourceDto> => {
  const id = getRouterParam(event, 'id')

  if (!id || !uuidSchema.safeParse(id).success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Некорректный идентификатор ресурса',
      data: { code: 'INVALID_RESOURCE_ID' },
    })
  }

  const [resource] = await db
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
    .where(eq(resources.id, id))
    .limit(1)

  if (!resource) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Ресурс не найден',
      data: { code: 'RESOURCE_NOT_FOUND' },
    })
  }

  const responsibles = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      avatarUrl: users.avatarUrl,
    })
    .from(resourceResponsibles)
    .innerJoin(users, eq(users.id, resourceResponsibles.userId))
    .where(eq(resourceResponsibles.resourceId, id))

  return { ...resource, responsibles }
})
