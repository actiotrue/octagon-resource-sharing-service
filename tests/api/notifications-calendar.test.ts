import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import type {
  NotificationsResponse,
  NotificationDto,
} from '../../shared/types'
import {
  addBookingAs,
  createEventAs,
  errorData,
  registerAdmin,
  registerUser,
  TestClient,
} from '../helpers/api'
import { closeDb, createResource, resetDatabase } from '../helpers/db'
import { compactDate, futureDate } from '../helpers/dates'

beforeEach(resetDatabase)
afterAll(closeDb)

describe('Уведомления и календарь', () => {
  it('отдаёт уведомления, считает непрочитанные, защищает чужие и отмечает прочитанными', async () => {
    const organizer = await registerUser({ name: 'Организатор' })
    const participant = await registerUser({ name: 'Участник' })

    const event = await createEventAs(organizer.client, {
      title: 'Уведомления',
      participantIds: [participant.user.id],
    })

    const accept = await participant.client.post(`/api/invitations/${event.id}/accept`)
    expect(accept.status).toBe(200)

    const resource = await createResource({ type: 'space', name: 'Зал' })
    const booking = await addBookingAs(organizer.client, event.id, {
      resourceId: resource.id,
      date: futureDate(3),
      startHour: 10,
      endHour: 11,
    })

    const participantNotifications = await participant.client.get<NotificationsResponse>(
      '/api/notifications',
    )
    expect(participantNotifications.status).toBe(200)
    expect(participantNotifications.data.unreadCount).toBe(2)

    const invitationNotification = participantNotifications.data.items.find(
      (item) => item.type === 'invitation',
    )
    const bookingNotification = participantNotifications.data.items.find(
      (item) => item.type === 'booking_created',
    )
    expect(invitationNotification).toBeDefined()
    expect(bookingNotification).toBeDefined()
    expect(bookingNotification).toMatchObject({ bookingId: booking.booking.id, readAt: null })
    expect(invitationNotification!.readAt).toBeNull()

    const organizerNotifications = await organizer.client.get<NotificationsResponse>(
      '/api/notifications',
    )
    expect(organizerNotifications.data.unreadCount).toBe(1)
    const organizerNotification = organizerNotifications.data.items[0]
    expect(organizerNotification).toMatchObject({ type: 'invitation_accepted', readAt: null })

    const foreignRead = await participant.client.post(
      `/api/notifications/${organizerNotification!.id}/read`,
    )
    expect(foreignRead.status).toBe(404)
    expect(errorData(foreignRead)?.code).toBe('NOTIFICATION_NOT_FOUND')

    const read = await participant.client.post<NotificationDto>(
      `/api/notifications/${invitationNotification!.id}/read`,
    )
    expect(read.status).toBe(200)
    expect(read.data.readAt).toBeTruthy()

    const afterRead = await participant.client.get<NotificationsResponse>('/api/notifications')
    expect(afterRead.data.unreadCount).toBe(1)

    const readAll = await participant.client.post<{ updated: number }>(
      '/api/notifications/read-all',
    )
    expect(readAll.status).toBe(200)
    expect(readAll.data.updated).toBe(1)

    const afterReadAll = await participant.client.get<NotificationsResponse>('/api/notifications')
    expect(afterReadAll.data.unreadCount).toBe(0)

    const organizerAfter = await organizer.client.get<NotificationsResponse>('/api/notifications')
    expect(organizerAfter.data.unreadCount).toBe(1)
  })

  it('отдаёт ICS брони с проверкой доступа и переводит время из Asia/Irkutsk в UTC', async () => {
    const organizer = await registerUser({ name: 'Организатор' })
    const participant = await registerUser({ name: 'Участник' })
    const declinedParticipant = await registerUser({ name: 'Отклонившийся' })
    const stranger = await registerUser({ name: 'Посторонний' })
    const admin = await registerAdmin()

    const event = await createEventAs(organizer.client, {
      title: 'Съёмка, тест',
      participantIds: [participant.user.id, declinedParticipant.user.id],
    })
    expect(
      (await declinedParticipant.client.post(`/api/invitations/${event.id}/decline`)).status,
    ).toBe(200)
    const resource = await createResource({
      type: 'space',
      name: 'Зал А',
      location: '2 этаж',
    })
    const date = futureDate(5)

    const booking = await addBookingAs(organizer.client, event.id, {
      resourceId: resource.id,
      date,
      startHour: 10,
      endHour: 12,
      comment: 'Нужен свет',
    })
    const path = `/api/calendar/booking/${booking.booking.id}`

    const unauthenticated = await new TestClient().get(path)
    expect(unauthenticated.status).toBe(401)

    const organizerIcs = await organizer.client.get<string>(path)
    expect(organizerIcs.status).toBe(200)
    expect(organizerIcs.headers.get('content-type')).toContain('text/calendar')
    expect(organizerIcs.headers.get('content-disposition')).toContain(
      `booking-${booking.booking.id}.ics`,
    )

    const ics = organizerIcs.data
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('BEGIN:VEVENT')

    const unfolded = ics.replaceAll('\r\n ', '')
    const compact = compactDate(date)
    // Asia/Irkutsk — UTC+08:00 без перехода на летнее время
    expect(unfolded).toContain(`DTSTART:${compact}T020000Z`)
    expect(unfolded).toContain(`DTEND:${compact}T040000Z`)
    expect(unfolded).toContain('SUMMARY:Съёмка\\, тест')
    expect(unfolded).toContain('LOCATION:2 этаж')
    expect(unfolded).toContain('Нужен свет')

    for (const client of [participant.client, admin.client]) {
      const response = await client.get<string>(path)
      expect(response.status).toBe(200)
      expect(response.data).toContain('BEGIN:VCALENDAR')
    }

    const forbidden = await stranger.client.get(path)
    expect(forbidden.status).toBe(403)
    expect(errorData(forbidden)?.code).toBe('FORBIDDEN')

    const declinedAccess = await declinedParticipant.client.get(path)
    expect(declinedAccess.status).toBe(403)
    expect(errorData(declinedAccess)?.code).toBe('FORBIDDEN')

    const invalidId = await organizer.client.get('/api/calendar/booking/not-a-uuid')
    expect(invalidId.status).toBe(400)
    expect(errorData(invalidId)?.code).toBe('INVALID_BOOKING_ID')

    const removed = await organizer.client.delete(`/api/bookings/${booking.booking.id}`)
    expect(removed.status).toBe(200)

    const afterRemove = await organizer.client.get(path)
    expect(afterRemove.status).toBe(404)
    expect(errorData(afterRemove)?.code).toBe('BOOKING_NOT_FOUND')
  })
})
