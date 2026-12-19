import type { MyEventsResponse } from '../../../shared/types'
import { requireUser } from '../../utils/auth'
import { listUserEvents } from '../../utils/events'
import { eventListQuerySchema, parseQuery } from '../../utils/validation'

export default defineEventHandler(async (event): Promise<MyEventsResponse> => {
  const user = await requireUser(event)
  const query = parseQuery(event, eventListQuerySchema)

  return listUserEvents(user, { manageableOnly: query.manageable === '1' })
})
