import { getRouterParam } from 'h3'
import type { EventCancelledDto } from '../../../../shared/types'
import { requireUser } from '../../../utils/auth'
import { cancelEvent } from '../../../utils/events'

export default defineEventHandler(async (event): Promise<EventCancelledDto> => {
  const user = await requireUser(event)
  const id = getRouterParam(event, 'id') ?? ''

  return cancelEvent(id, user.id)
})
