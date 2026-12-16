import type { MyBookingsResponse } from '../../../shared/types'
import { requireUser } from '../../utils/auth'
import { listUserBookings } from '../../utils/booking'

export default defineEventHandler(async (event): Promise<MyBookingsResponse> => {
  const user = await requireUser(event)

  return listUserBookings(user)
})
