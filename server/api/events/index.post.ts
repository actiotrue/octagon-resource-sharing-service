import { setResponseStatus } from 'h3'
import type { EventDto } from '../../../shared/types'
import { requireUser } from '../../utils/auth'
import { createUserEvent } from '../../utils/events'
import { createEventSchema, parseBody } from '../../utils/validation'

export default defineEventHandler(async (event): Promise<EventDto> => {
  const user = await requireUser(event)
  const body = await parseBody(event, createEventSchema)
  const created = await createUserEvent({
    ...body,
    organizerId: user.id,
  })

  setResponseStatus(event, 201)

  return created
})
