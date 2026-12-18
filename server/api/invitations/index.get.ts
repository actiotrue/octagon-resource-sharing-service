import { and, desc, eq, inArray } from 'drizzle-orm'
import { db } from '../../db'
import { bookings, eventParticipants, events, resources, users } from '../../db/schema'
import type { InvitationBookingDto, InvitationDto } from '../../../shared/types'
import { requireUser } from '../../utils/auth'

export default defineEventHandler(async (event): Promise<InvitationDto[]> => {
  const user = await requireUser(event)

  const invitations = await db
    .select({
      eventId: eventParticipants.eventId,
      title: events.title,
      organizerName: users.name,
      role: eventParticipants.role,
      status: eventParticipants.status,
      createdAt: eventParticipants.createdAt,
    })
    .from(eventParticipants)
    .innerJoin(events, eq(events.id, eventParticipants.eventId))
    .innerJoin(users, eq(users.id, events.organizerId))
    .where(
      and(
        eq(eventParticipants.userId, user.id),
        eq(eventParticipants.status, 'pending'),
        eq(events.status, 'active'),
      ),
    )
    .orderBy(desc(eventParticipants.createdAt))

  if (invitations.length === 0) {
    return []
  }

  const eventIds = invitations.map((invitation) => invitation.eventId)
  const bookingRows = await db
    .select({
      id: bookings.id,
      eventId: bookings.eventId,
      resourceId: bookings.resourceId,
      resourceName: resources.name,
      resourceType: resources.type,
      date: bookings.date,
      startHour: bookings.startHour,
      endHour: bookings.endHour,
    })
    .from(bookings)
    .innerJoin(resources, eq(resources.id, bookings.resourceId))
    .where(and(inArray(bookings.eventId, eventIds), eq(bookings.status, 'confirmed')))

  const bookingsByEvent = new Map<string, InvitationBookingDto[]>()

  for (const row of bookingRows) {
    const list = bookingsByEvent.get(row.eventId) ?? []
    list.push({
      id: row.id,
      resourceId: row.resourceId,
      resourceName: row.resourceName,
      resourceType: row.resourceType,
      date: row.date,
      startHour: row.startHour,
      endHour: row.endHour,
    })
    bookingsByEvent.set(row.eventId, list)
  }

  return invitations.map((invitation) => ({
    ...invitation,
    createdAt: invitation.createdAt.toISOString(),
    bookings: (bookingsByEvent.get(invitation.eventId) ?? []).sort((a, b) => {
      if (a.date !== b.date) {
        return a.date.localeCompare(b.date)
      }

      return a.startHour - b.startHour
    }),
  }))
})
