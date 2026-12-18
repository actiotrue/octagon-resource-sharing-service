import { getRouterParam } from 'h3'
import type { BookingCancelledDto } from '../../../shared/types'
import { requireUser } from '../../utils/auth'
import { cancelBooking } from '../../utils/booking'

export default defineEventHandler(async (event): Promise<BookingCancelledDto> => {
  const user = await requireUser(event)
  const id = getRouterParam(event, 'id') ?? ''

  return cancelBooking(id, user.id)
})
