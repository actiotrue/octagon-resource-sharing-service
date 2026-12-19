import { getRouterParam, setResponseStatus } from 'h3'
import type { BookingCreatedDto } from '../../../../shared/types'
import { requireUser } from '../../../utils/auth'
import { addResourceToEvent } from '../../../utils/booking'
import { addEventBookingSchema, parseBody } from '../../../utils/validation'

export default defineEventHandler(async (event): Promise<BookingCreatedDto> => {
  const user = await requireUser(event)
  const eventId = getRouterParam(event, 'id') ?? ''
  const body = await parseBody(event, addEventBookingSchema)
  const created = await addResourceToEvent({
    ...body,
    eventId,
    actorId: user.id,
  })

  setResponseStatus(event, 201)

  return created
})
