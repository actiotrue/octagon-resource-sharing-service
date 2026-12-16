import { createError, getRouterParam } from 'h3'
import type { BookingCancelledDto } from '../../../shared/types'
import { requireUser } from '../../utils/auth'
import { cancelBooking } from '../../utils/booking'
import { uuidSchema } from '../../utils/validation'

export default defineEventHandler(async (event): Promise<BookingCancelledDto> => {
  const user = await requireUser(event)
  const id = getRouterParam(event, 'id')

  if (!id || !uuidSchema.safeParse(id).success) {
    throw createError({
      statusCode: 400,
      message: 'Некорректный идентификатор бронирования',
      data: {
        code: 'INVALID_BOOKING_ID',
        message: 'Некорректный идентификатор бронирования',
      },
    })
  }

  return cancelBooking(id, user)
})
