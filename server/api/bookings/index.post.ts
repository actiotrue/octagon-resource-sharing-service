import { setResponseStatus } from 'h3'
import type { BookingCreatedDto } from '../../../shared/types'
import { requireUser } from '../../utils/auth'
import { createBooking } from '../../utils/booking'
import { buildBookingCalendarLinks } from '../../utils/ics'
import { createBookingSchema, parseBody } from '../../utils/validation'

export default defineEventHandler(async (event): Promise<BookingCreatedDto> => {
  const user = await requireUser(event)
  const body = await parseBody(event, createBookingSchema)
  const result = await createBooking({
    ...body,
    organizerId: user.id,
  })

  const calendar = buildBookingCalendarLinks({
    bookingId: result.booking.id,
    title: result.event.title,
    resourceName: result.resource.name,
    location: result.resource.location,
    comment: result.booking.comment,
    date: result.booking.date,
    startHour: result.booking.startHour,
    endHour: result.booking.endHour,
  })

  setResponseStatus(event, 201)

  return {
    booking: {
      id: result.booking.id,
      eventId: result.booking.eventId,
      resourceId: result.booking.resourceId,
      createdBy: result.booking.createdBy,
      date: result.booking.date,
      startHour: result.booking.startHour,
      endHour: result.booking.endHour,
      status: result.booking.status,
      comment: result.booking.comment,
      createdAt: result.booking.createdAt.toISOString(),
      updatedAt: result.booking.updatedAt.toISOString(),
    },
    event: {
      id: result.event.id,
      title: result.event.title,
    },
    resource: {
      id: result.resource.id,
      name: result.resource.name,
      type: result.resource.type,
    },
    hours: result.hours,
    ...calendar,
  }
})
