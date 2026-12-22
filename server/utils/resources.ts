import { asc, eq, inArray } from 'drizzle-orm'
import type { ResourceType } from '../../shared/constants'
import type { ResourceDto, UserSummary } from '../../shared/types'
import { db } from '../db'
import { resourceResponsibles, resources, users } from '../db/schema'
import { apiError } from './appError'
import { uuidSchema } from './validation'

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

interface ResourceRow {
  id: string
  type: ResourceType
  name: string
  description: string
  imageUrl: string | null
  location: string | null
  capacity: number | null
  isActive: boolean
}

export interface CreateResourceInput {
  type: ResourceType
  name: string
  description?: string
  imageUrl?: string | null
  location?: string | null
  capacity?: number | null
  isActive?: boolean
  responsibleIds?: string[]
}

export interface UpdateResourceInput {
  type?: ResourceType
  name?: string
  description?: string
  imageUrl?: string | null
  location?: string | null
  capacity?: number | null
  isActive?: boolean
  responsibleIds?: string[]
}

export function parseResourceId(value: string | undefined): string {
  if (!value || !uuidSchema.safeParse(value).success) {
    apiError(400, 'INVALID_RESOURCE_ID', 'Некорректный идентификатор ресурса')
  }

  return value
}

function uniqueIds(ids: string[] | undefined): string[] {
  return [...new Set(ids ?? [])]
}

function normalizeNullableText(value: string | null | undefined): string | null {
  if (value === null || value === undefined) {
    return null
  }

  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function toResourceDto(row: ResourceRow, responsibles: UserSummary[]): ResourceDto {
  return {
    id: row.id,
    type: row.type,
    name: row.name,
    description: row.description,
    imageUrl: row.imageUrl,
    location: row.location,
    capacity: row.capacity,
    isActive: row.isActive,
    responsibles,
  }
}

export async function getResourceResponsibles(
  resourceIds: string[],
): Promise<Map<string, UserSummary[]>> {
  const map = new Map<string, UserSummary[]>()

  if (resourceIds.length === 0) {
    return map
  }

  const rows = await db
    .select({
      resourceId: resourceResponsibles.resourceId,
      id: users.id,
      name: users.name,
      email: users.email,
      avatarUrl: users.avatarUrl,
    })
    .from(resourceResponsibles)
    .innerJoin(users, eq(users.id, resourceResponsibles.userId))
    .where(inArray(resourceResponsibles.resourceId, resourceIds))
    .orderBy(asc(users.name))

  for (const row of rows) {
    const list = map.get(row.resourceId) ?? []
    list.push({
      id: row.id,
      name: row.name,
      email: row.email,
      avatarUrl: row.avatarUrl,
    })
    map.set(row.resourceId, list)
  }

  return map
}

export async function getResourceWithResponsibles(
  resourceId: string,
): Promise<ResourceDto | null> {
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
    .where(eq(resources.id, resourceId))
    .limit(1)

  if (!resource) {
    return null
  }

  const responsibles = await getResourceResponsibles([resource.id])

  return toResourceDto(resource, responsibles.get(resource.id) ?? [])
}

async function assertResponsibleUsersExist(
  tx: DbTransaction,
  userIds: string[],
): Promise<void> {
  if (userIds.length === 0) {
    return
  }

  const found = await tx
    .select({ id: users.id })
    .from(users)
    .where(inArray(users.id, userIds))

  const existingIds = new Set(found.map((row) => row.id))
  const missingIds = userIds.filter((id) => !existingIds.has(id))

  if (missingIds.length > 0) {
    apiError(400, 'RESPONSIBLE_NOT_FOUND', 'Некоторые ответственные не найдены', {
      userIds: missingIds,
    })
  }
}

async function replaceResponsiblesInTx(
  tx: DbTransaction,
  resourceId: string,
  userIds: string[],
): Promise<void> {
  await tx
    .delete(resourceResponsibles)
    .where(eq(resourceResponsibles.resourceId, resourceId))

  if (userIds.length > 0) {
    await tx
      .insert(resourceResponsibles)
      .values(userIds.map((userId) => ({ resourceId, userId })))
  }
}

export async function createResource(input: CreateResourceInput): Promise<ResourceDto> {
  const responsibleIds = uniqueIds(input.responsibleIds)

  const resourceId = await db.transaction(async (tx) => {
    await assertResponsibleUsersExist(tx, responsibleIds)

    const [created] = await tx
      .insert(resources)
      .values({
        type: input.type,
        name: input.name.trim(),
        description: input.description?.trim() ?? '',
        imageUrl: normalizeNullableText(input.imageUrl),
        location: normalizeNullableText(input.location),
        capacity: input.capacity ?? null,
        isActive: input.isActive ?? true,
      })
      .returning({ id: resources.id })

    if (!created) {
      apiError(500, 'RESOURCE_CREATE_FAILED', 'Не удалось создать ресурс')
    }

    if (responsibleIds.length > 0) {
      await tx
        .insert(resourceResponsibles)
        .values(responsibleIds.map((userId) => ({ resourceId: created.id, userId })))
    }

    return created.id
  })

  const resource = await getResourceWithResponsibles(resourceId)

  if (!resource) {
    apiError(500, 'RESOURCE_CREATE_FAILED', 'Не удалось создать ресурс')
  }

  return resource
}

export async function updateResource(
  resourceIdInput: string,
  input: UpdateResourceInput,
): Promise<ResourceDto> {
  const resourceId = parseResourceId(resourceIdInput)
  const updates: Partial<{
    type: ResourceType
    name: string
    description: string
    imageUrl: string | null
    location: string | null
    capacity: number | null
    isActive: boolean
  }> = {}

  if (input.type !== undefined) {
    updates.type = input.type
  }

  if (input.name !== undefined) {
    updates.name = input.name.trim()
  }

  if (input.description !== undefined) {
    updates.description = input.description.trim()
  }

  if (input.imageUrl !== undefined) {
    updates.imageUrl = normalizeNullableText(input.imageUrl)
  }

  if (input.location !== undefined) {
    updates.location = normalizeNullableText(input.location)
  }

  if (input.capacity !== undefined) {
    updates.capacity = input.capacity ?? null
  }

  if (input.isActive !== undefined) {
    updates.isActive = input.isActive
  }

  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: resources.id })
      .from(resources)
      .where(eq(resources.id, resourceId))
      .for('update')
      .limit(1)

    if (!existing) {
      apiError(404, 'RESOURCE_NOT_FOUND', 'Ресурс не найден')
    }

    if (Object.keys(updates).length > 0) {
      await tx.update(resources).set(updates).where(eq(resources.id, resourceId))
    }

    if (input.responsibleIds !== undefined) {
      const responsibleIds = uniqueIds(input.responsibleIds)
      await assertResponsibleUsersExist(tx, responsibleIds)
      await replaceResponsiblesInTx(tx, resourceId, responsibleIds)
    }
  })

  const resource = await getResourceWithResponsibles(resourceId)

  if (!resource) {
    apiError(404, 'RESOURCE_NOT_FOUND', 'Ресурс не найден')
  }

  return resource
}

export async function setResourceResponsibles(
  resourceIdInput: string,
  userIds: string[],
): Promise<ResourceDto> {
  const resourceId = parseResourceId(resourceIdInput)
  const responsibleIds = uniqueIds(userIds)

  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: resources.id })
      .from(resources)
      .where(eq(resources.id, resourceId))
      .for('update')
      .limit(1)

    if (!existing) {
      apiError(404, 'RESOURCE_NOT_FOUND', 'Ресурс не найден')
    }

    await assertResponsibleUsersExist(tx, responsibleIds)
    await replaceResponsiblesInTx(tx, resourceId, responsibleIds)
  })

  const resource = await getResourceWithResponsibles(resourceId)

  if (!resource) {
    apiError(404, 'RESOURCE_NOT_FOUND', 'Ресурс не найден')
  }

  return resource
}

export async function archiveResource(resourceIdInput: string): Promise<ResourceDto> {
  return updateResource(resourceIdInput, { isActive: false })
}
