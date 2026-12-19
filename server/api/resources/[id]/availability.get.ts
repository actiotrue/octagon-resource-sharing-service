import { and, eq } from 'drizzle-orm'
import { createError, getRouterParam } from 'h3'
import { db } from '../../../db'
import { resources } from '../../../db/schema'
import type { AvailabilityDto } from '../../../../shared/types'
import { getBookedHours } from '../../../utils/booking'
import { buildAvailabilitySlots } from '../../../utils/slots'
import { getDatePartsInTimezone, isSlotInPast } from '../../../utils/time'
import { availabilityQuerySchema, parseQuery, uuidSchema } from '../../../utils/validation'

export default defineEventHandler(async (event): Promise<AvailabilityDto> => {
  const resourceId = getRouterParam(event, 'id')

  if (!resourceId || !uuidSchema.safeParse(resourceId).success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Некорректный идентификатор ресурса',
      data: { code: 'INVALID_RESOURCE_ID' },
    })
  }

  const { date } = parseQuery(event, availabilityQuerySchema)

  const [resource] = await db
    .select({ id: resources.id })
    .from(resources)
    .where(and(eq(resources.id, resourceId), eq(resources.isActive, true)))
    .limit(1)

  if (!resource) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Ресурс не найден',
      data: { code: 'RESOURCE_NOT_FOUND' },
    })
  }

  const bookedHours = await getBookedHours(resourceId, date)
  const now = getDatePartsInTimezone()

  return {
    date,
    resourceId,
    bookedHours,
    slots: buildAvailabilitySlots(bookedHours).map((slot) => ({
      ...slot,
      available: slot.available && !isSlotInPast(date, slot.hour, now),
    })),
  }
})
