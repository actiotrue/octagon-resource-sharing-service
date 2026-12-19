import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import type {
  AvailabilityDto,
  EventCancelledDto,
  InvitationDto,
  MyEventsResponse,
  NotificationsResponse,
} from '../../shared/types'
import {
  addBookingAs,
  createEventAs,
  errorData,
  registerUser,
  TestClient,
} from '../helpers/api'
import { closeDb, createResource, insertBooking, resetDatabase } from '../helpers/db'
import { futureDate, pastDate } from '../helpers/dates'

beforeEach(resetDatabase)
afterAll(closeDb)

describe('Отмена мероприятия', () => {
  it('отменяет будущие брони, освобождает слоты, сохраняет историю и уведомляет участников', async () => {
    const organizer = await registerUser({ name: 'Организатор' })
    const participant = await registerUser({ name: 'Участник' })
    const responsible = await registerUser({ name: 'Ответственный' })
    const declinedParticipant = await registerUser({ name: 'Отказавшийся' })
    const pendingParticipant = await registerUser({ name: 'Ожидающий' })

    const event = await createEventAs(organizer.client, {
      title: 'Отменяемое мероприятие',
      participantIds: [participant.user.id, declinedParticipant.user.id, pendingParticipant.user.id],
      responsibleIds: [responsible.user.id],
    })

    expect((await participant.client.post(`/api/invitations/${event.id}/accept`)).status).toBe(200)
    expect((await responsible.client.post(`/api/invitations/${event.id}/accept`)).status).toBe(200)
    expect(
      (await declinedParticipant.client.post(`/api/invitations/${event.id}/decline`)).status,
    ).toBe(200)

    const resource = await createResource({ type: 'space', name: 'Зал' })
    const future = futureDate(5)
    const past = pastDate(2)

    const futureBooking = await addBookingAs(organizer.client, event.id, {
      resourceId: resource.id,
      date: future,
      startHour: 10,
      endHour: 11,
    })

    const pastBooking = await insertBooking({
      eventId: event.id,
      resourceId: resource.id,
      createdBy: organizer.user.id,
      date: past,
      startHour: 10,
      endHour: 11,
    })

    const cancelled = await responsible.client.delete<EventCancelledDto>(
      `/api/events/${event.id}`,
    )
    expect(cancelled.status).toBe(200)
    expect(cancelled.data).toEqual({ eventId: event.id, status: 'cancelled' })

    const futureAvailability = await organizer.client.get<AvailabilityDto>(
      `/api/resources/${resource.id}/availability?date=${future}`,
    )
    expect(futureAvailability.data.bookedHours).toEqual([])
    expect(
      futureAvailability.data.slots.find((slot) => slot.hour === 10)?.available,
    ).toBe(true)

    const pastAvailability = await organizer.client.get<AvailabilityDto>(
      `/api/resources/${resource.id}/availability?date=${past}`,
    )
    expect(pastAvailability.data.bookedHours).toEqual([10])

    const organizerEvents = await organizer.client.get<MyEventsResponse>('/api/events')
    expect(organizerEvents.data.active.some((item) => item.id === event.id)).toBe(false)

    const cancelledEvent = organizerEvents.data.cancelled.find((item) => item.id === event.id)
    expect(cancelledEvent).toMatchObject({
      status: 'cancelled',
      role: 'organizer',
      canManage: false,
      canCancel: false,
    })
    expect(
      cancelledEvent!.bookings.find((item) => item.id === futureBooking.booking.id),
    ).toMatchObject({ status: 'cancelled', canRemove: false })
    expect(
      cancelledEvent!.bookings.find((item) => item.id === pastBooking.id),
    ).toMatchObject({ status: 'confirmed', canRemove: false })

    const participantEvents = await participant.client.get<MyEventsResponse>('/api/events')
    expect(
      participantEvents.data.cancelled.some((item) => item.id === event.id),
    ).toBe(true)

    const expectEventCancelledNotification = async (
      client: TestClient,
      expected: boolean,
    ): Promise<void> => {
      const notifications = await client.get<NotificationsResponse>('/api/notifications')
      const hasNotification = notifications.data.items.some(
        (item) => item.type === 'event_cancelled' && item.eventId === event.id,
      )
      expect(hasNotification).toBe(expected)
    }

    await expectEventCancelledNotification(organizer.client, true)
    await expectEventCancelledNotification(participant.client, true)
    await expectEventCancelledNotification(pendingParticipant.client, true)
    await expectEventCancelledNotification(declinedParticipant.client, false)
    await expectEventCancelledNotification(responsible.client, false)

    const repeatedCancel = await organizer.client.delete(`/api/events/${event.id}`)
    expect(repeatedCancel.status).toBe(409)
    expect(errorData(repeatedCancel)?.code).toBe('EVENT_CANCELLED')

    const pendingInvitations = await pendingParticipant.client.get<InvitationDto[]>(
      '/api/invitations',
    )
    expect(pendingInvitations.data).toEqual([])

    const acceptAfterCancel = await pendingParticipant.client.post(
      `/api/invitations/${event.id}/accept`,
    )
    expect(acceptAfterCancel.status).toBe(409)
    expect(errorData(acceptAfterCancel)?.code).toBe('EVENT_CANCELLED')

    const addAfterCancel = await organizer.client.post(`/api/events/${event.id}/bookings`, {
      resourceId: resource.id,
      date: futureDate(6),
      startHour: 8,
      endHour: 9,
    })
    expect(addAfterCancel.status).toBe(409)
    expect(errorData(addAfterCancel)?.code).toBe('EVENT_CANCELLED')
  })

  it('запрещает отмену участнику, непринявшему ответственному и постороннему', async () => {
    const organizer = await registerUser({ name: 'Организатор' })
    const participant = await registerUser({ name: 'Участник' })
    const responsible = await registerUser({ name: 'Ответственный' })
    const stranger = await registerUser({ name: 'Посторонний' })

    const event = await createEventAs(organizer.client, {
      title: 'Права на отмену',
      participantIds: [participant.user.id],
      responsibleIds: [responsible.user.id],
    })

    for (const client of [participant.client, responsible.client, stranger.client]) {
      const response = await client.delete(`/api/events/${event.id}`)
      expect(response.status).toBe(403)
      expect(errorData(response)?.code).toBe('FORBIDDEN')
    }

    const cancelByOrganizer = await organizer.client.delete(`/api/events/${event.id}`)
    expect(cancelByOrganizer.status).toBe(200)
  })

  it('не оставляет подтверждённых броней при одновременной отмене и добавлении ресурса', async () => {
    const organizer = await registerUser({ name: 'Организатор гонки' })
    const resource = await createResource({ type: 'space', name: 'Зал гонки' })
    const date = futureDate(4)

    for (let index = 0; index < 8; index += 1) {
      const event = await createEventAs(organizer.client, { title: `Гонка ${index}` })

      const [cancelResponse, addResponse] = await Promise.all([
        organizer.client.delete(`/api/events/${event.id}`),
        organizer.client.post(`/api/events/${event.id}/bookings`, {
          resourceId: resource.id,
          date,
          startHour: 8 + (index % 10),
          endHour: 9 + (index % 10),
        }),
      ])

      expect(cancelResponse.status).toBe(200)
      expect([201, 409]).toContain(addResponse.status)

      if (addResponse.status === 409) {
        expect(errorData(addResponse)?.code).toBe('EVENT_CANCELLED')
      }

      const events = await organizer.client.get<MyEventsResponse>('/api/events')
      const cancelledEvent = events.data.cancelled.find((item) => item.id === event.id)
      expect(cancelledEvent).toBeDefined()
      expect(cancelledEvent!.bookings.every((booking) => booking.status === 'cancelled')).toBe(
        true,
      )
    }
  })
})
