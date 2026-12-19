import { randomUUID } from 'node:crypto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import type {
  AvailabilityDto,
  BookingCancelledDto,
  BookingCreatedDto,
  MyEventsResponse,
  NotificationsResponse,
} from '../../shared/types'
import {
  addBookingAs,
  createEventAs,
  errorData,
  registerUser,
} from '../helpers/api'
import { closeDb, createResource, insertBooking, resetDatabase } from '../helpers/db'
import { futureDate, pastDate } from '../helpers/dates'

beforeEach(resetDatabase)
afterAll(closeDb)

describe('Бронирование ресурсов в мероприятии', () => {
  it('добавляет ресурс, занимает слоты, возвращает ссылки на календарь и уведомляет остальных', async () => {
    const organizer = await registerUser({ name: 'Организатор' })
    const participant = await registerUser({ name: 'Участник' })
    const responsible = await registerUser({ name: 'Ответственный' })

    const event = await createEventAs(organizer.client, {
      title: 'Съёмка',
      participantIds: [participant.user.id],
      responsibleIds: [responsible.user.id],
    })

    expect((await participant.client.post(`/api/invitations/${event.id}/accept`)).status).toBe(200)
    expect((await responsible.client.post(`/api/invitations/${event.id}/accept`)).status).toBe(200)

    const resource = await createResource({
      type: 'space',
      name: 'Переговорная',
      location: '2 этаж',
    })
    const date = futureDate(3)

    const response = await organizer.client.post<BookingCreatedDto>(
      `/api/events/${event.id}/bookings`,
      {
        resourceId: resource.id,
        date,
        startHour: 10,
        endHour: 12,
        comment: 'Нужен проектор',
      },
    )

    expect(response.status).toBe(201)
    expect(response.data.booking).toMatchObject({
      eventId: event.id,
      resourceId: resource.id,
      createdBy: organizer.user.id,
      date,
      startHour: 10,
      endHour: 12,
      status: 'confirmed',
      comment: 'Нужен проектор',
    })
    expect(response.data.event).toEqual({ id: event.id, title: 'Съёмка' })
    expect(response.data.resource).toEqual({
      id: resource.id,
      name: 'Переговорная',
      type: 'space',
    })
    expect(response.data.hours).toEqual([10, 11])
    expect(response.data.calendarUrl).toBe(`/api/calendar/booking/${response.data.booking.id}`)
    expect(response.data.googleCalendarUrl).toContain('https://calendar.google.com/')

    const availability = await organizer.client.get<AvailabilityDto>(
      `/api/resources/${resource.id}/availability?date=${date}`,
    )
    expect(availability.status).toBe(200)
    expect(availability.data.bookedHours).toEqual([10, 11])
    expect(
      availability.data.slots.filter((slot) => !slot.available).map((slot) => slot.hour),
    ).toEqual([10, 11])

    const participantNotifications = await participant.client.get<NotificationsResponse>(
      '/api/notifications',
    )
    expect(
      participantNotifications.data.items.some(
        (item) => item.type === 'booking_created' && item.bookingId === response.data.booking.id,
      ),
    ).toBe(true)

    const responsibleNotifications = await responsible.client.get<NotificationsResponse>(
      '/api/notifications',
    )
    expect(
      responsibleNotifications.data.items.some(
        (item) => item.type === 'booking_created' && item.bookingId === response.data.booking.id,
      ),
    ).toBe(true)

    const organizerNotifications = await organizer.client.get<NotificationsResponse>(
      '/api/notifications',
    )
    expect(
      organizerNotifications.data.items.some((item) => item.type === 'booking_created'),
    ).toBe(false)

    // Принявший ответственный тоже может добавить ресурс
    const equipment = await createResource({ type: 'equipment', name: 'Камера' })
    const secondDate = futureDate(4)
    const second = await responsible.client.post<BookingCreatedDto>(
      `/api/events/${event.id}/bookings`,
      {
        resourceId: equipment.id,
        date: secondDate,
        startHour: 8,
        endHour: 9,
      },
    )
    expect(second.status).toBe(201)
    expect(second.data.booking.createdBy).toBe(responsible.user.id)

    const organizerAfterSecond = await organizer.client.get<NotificationsResponse>(
      '/api/notifications',
    )
    expect(
      organizerAfterSecond.data.items.some(
        (item) => item.type === 'booking_created' && item.bookingId === second.data.booking.id,
      ),
    ).toBe(true)

    const participantAfterSecond = await participant.client.get<NotificationsResponse>(
      '/api/notifications',
    )
    expect(
      participantAfterSecond.data.items.some(
        (item) => item.type === 'booking_created' && item.bookingId === second.data.booking.id,
      ),
    ).toBe(true)

    const responsibleAfterSecond = await responsible.client.get<NotificationsResponse>(
      '/api/notifications',
    )
    expect(
      responsibleAfterSecond.data.items.some(
        (item) => item.type === 'booking_created' && item.bookingId === second.data.booking.id,
      ),
    ).toBe(false)

    const organizerEvents = await organizer.client.get<MyEventsResponse>('/api/events')
    const organizerEvent = organizerEvents.data.active.find((item) => item.id === event.id)
    expect(organizerEvent!.bookings).toHaveLength(2)
    expect(organizerEvent!.bookings.every((booking) => booking.canRemove)).toBe(true)
  })

  it('возвращает 409 SLOT_TAKEN с конфликтными часами и разрешает соседний слот', async () => {
    const organizer = await registerUser({ name: 'Организатор' })
    const event = await createEventAs(organizer.client, { title: 'Конфликт' })
    const resource = await createResource({ type: 'space', name: 'Зал' })
    const date = futureDate(3)

    await addBookingAs(organizer.client, event.id, {
      resourceId: resource.id,
      date,
      startHour: 10,
      endHour: 12,
    })

    const fullOverlap = await organizer.client.post(`/api/events/${event.id}/bookings`, {
      resourceId: resource.id,
      date,
      startHour: 11,
      endHour: 13,
    })
    expect(fullOverlap.status).toBe(409)
    expect(errorData(fullOverlap)).toMatchObject({
      code: 'SLOT_TAKEN',
      conflictingHours: [11],
    })

    const partialOverlap = await organizer.client.post(`/api/events/${event.id}/bookings`, {
      resourceId: resource.id,
      date,
      startHour: 9,
      endHour: 11,
    })
    expect(partialOverlap.status).toBe(409)
    expect(errorData(partialOverlap)).toMatchObject({
      code: 'SLOT_TAKEN',
      conflictingHours: [10],
    })

    const adjacent = await organizer.client.post(`/api/events/${event.id}/bookings`, {
      resourceId: resource.id,
      date,
      startHour: 12,
      endHour: 13,
    })
    expect(adjacent.status).toBe(201)

    const availability = await organizer.client.get<AvailabilityDto>(
      `/api/resources/${resource.id}/availability?date=${date}`,
    )
    expect(availability.data.bookedHours).toEqual([10, 11, 12])
  })

  it('проверяет входные данные, активность ресурса и права', async () => {
    const organizer = await registerUser({ name: 'Организатор' })
    const participant = await registerUser({ name: 'Участник' })
    const stranger = await registerUser({ name: 'Посторонний' })
    const event = await createEventAs(organizer.client, {
      title: 'Проверки',
      participantIds: [participant.user.id],
    })
    const resource = await createResource({ type: 'space', name: 'Зал' })
    const inactiveResource = await createResource({
      type: 'space',
      name: 'Архивный зал',
      isActive: false,
    })
    const date = futureDate(3)
    const validPayload = { resourceId: resource.id, date, startHour: 10, endHour: 11 }

    const participantAttempt = await participant.client.post(
      `/api/events/${event.id}/bookings`,
      validPayload,
    )
    expect(participantAttempt.status).toBe(403)
    expect(errorData(participantAttempt)?.code).toBe('FORBIDDEN')

    const strangerAttempt = await stranger.client.post(
      `/api/events/${event.id}/bookings`,
      validPayload,
    )
    expect(strangerAttempt.status).toBe(403)
    expect(errorData(strangerAttempt)?.code).toBe('FORBIDDEN')

    const invalidRange = await organizer.client.post(`/api/events/${event.id}/bookings`, {
      ...validPayload,
      startHour: 12,
      endHour: 12,
    })
    expect(invalidRange.status).toBe(400)
    expect(errorData(invalidRange)?.code).toBe('VALIDATION_ERROR')

    const outOfHours = await organizer.client.post(`/api/events/${event.id}/bookings`, {
      ...validPayload,
      startHour: 7,
      endHour: 9,
    })
    expect(outOfHours.status).toBe(400)
    expect(errorData(outOfHours)?.code).toBe('VALIDATION_ERROR')

    const pastDateAttempt = await organizer.client.post(`/api/events/${event.id}/bookings`, {
      ...validPayload,
      date: pastDate(2),
    })
    expect(pastDateAttempt.status).toBe(400)
    expect(errorData(pastDateAttempt)?.code).toBe('DATE_IN_PAST')

    const inactiveAttempt = await organizer.client.post(`/api/events/${event.id}/bookings`, {
      ...validPayload,
      resourceId: inactiveResource.id,
    })
    expect(inactiveAttempt.status).toBe(404)
    expect(errorData(inactiveAttempt)?.code).toBe('RESOURCE_NOT_FOUND')

    const missingResourceAttempt = await organizer.client.post(
      `/api/events/${event.id}/bookings`,
      { ...validPayload, resourceId: randomUUID() },
    )
    expect(missingResourceAttempt.status).toBe(404)
    expect(errorData(missingResourceAttempt)?.code).toBe('RESOURCE_NOT_FOUND')

    const missingEventAttempt = await organizer.client.post(
      `/api/events/${randomUUID()}/bookings`,
      validPayload,
    )
    expect(missingEventAttempt.status).toBe(404)
    expect(errorData(missingEventAttempt)?.code).toBe('EVENT_NOT_FOUND')

    const availability = await organizer.client.get<AvailabilityDto>(
      `/api/resources/${resource.id}/availability?date=${date}`,
    )
    expect(availability.data.bookedHours).toEqual([])
  })

  it('защищает слот при одновременных запросах за счёт unique index', async () => {
    const organizer = await registerUser({ name: 'Организатор' })
    const eventOne = await createEventAs(organizer.client, { title: 'Первое' })
    const eventTwo = await createEventAs(organizer.client, { title: 'Второе' })
    const resource = await createResource({ type: 'space', name: 'Зал' })
    const date = futureDate(3)
    const payload = { resourceId: resource.id, date, startHour: 15, endHour: 16 }

    const [first, second] = await Promise.all([
      organizer.client.post(`/api/events/${eventOne.id}/bookings`, payload),
      organizer.client.post(`/api/events/${eventTwo.id}/bookings`, payload),
    ])

    expect([first.status, second.status].sort((a, b) => a - b)).toEqual([201, 409])

    const conflict = first.status === 409 ? first : second
    expect(errorData(conflict)).toMatchObject({
      code: 'SLOT_TAKEN',
      conflictingHours: [15],
    })

    const availability = await organizer.client.get<AvailabilityDto>(
      `/api/resources/${resource.id}/availability?date=${date}`,
    )
    expect(availability.data.bookedHours).toEqual([15])

    const events = await organizer.client.get<MyEventsResponse>('/api/events')
    const confirmedBookings = events.data.active
      .flatMap((item) => item.bookings)
      .filter((booking) => booking.status === 'confirmed')
    expect(confirmedBookings).toHaveLength(1)
    expect(confirmedBookings[0]).toMatchObject({ startHour: 15, endHour: 16 })
  })

  it('убирает ресурс, освобождает слоты, уведомляет остальных и не трогает прошедшее', async () => {
    const organizer = await registerUser({ name: 'Организатор' })
    const participant = await registerUser({ name: 'Участник' })
    const responsible = await registerUser({ name: 'Ответственный' })

    const event = await createEventAs(organizer.client, {
      title: 'Удаление ресурса',
      participantIds: [participant.user.id],
      responsibleIds: [responsible.user.id],
    })

    expect((await participant.client.post(`/api/invitations/${event.id}/accept`)).status).toBe(200)
    expect((await responsible.client.post(`/api/invitations/${event.id}/accept`)).status).toBe(200)

    const resource = await createResource({ type: 'space', name: 'Зал' })
    const date = futureDate(3)
    const booking = await addBookingAs(organizer.client, event.id, {
      resourceId: resource.id,
      date,
      startHour: 10,
      endHour: 11,
    })
    const bookingId = booking.booking.id

    const participantAttempt = await participant.client.delete(`/api/bookings/${bookingId}`)
    expect(participantAttempt.status).toBe(403)
    expect(errorData(participantAttempt)?.code).toBe('FORBIDDEN')

    const removed = await responsible.client.delete<BookingCancelledDto>(
      `/api/bookings/${bookingId}`,
    )
    expect(removed.status).toBe(200)
    expect(removed.data).toEqual({ bookingId, status: 'cancelled' })

    const availability = await organizer.client.get<AvailabilityDto>(
      `/api/resources/${resource.id}/availability?date=${date}`,
    )
    expect(availability.data.bookedHours).toEqual([])
    expect(availability.data.slots.find((slot) => slot.hour === 10)?.available).toBe(true)

    const organizerNotifications = await organizer.client.get<NotificationsResponse>(
      '/api/notifications',
    )
    expect(
      organizerNotifications.data.items.some(
        (item) => item.type === 'booking_cancelled' && item.bookingId === bookingId,
      ),
    ).toBe(true)

    const participantNotifications = await participant.client.get<NotificationsResponse>(
      '/api/notifications',
    )
    expect(
      participantNotifications.data.items.some(
        (item) => item.type === 'booking_cancelled' && item.bookingId === bookingId,
      ),
    ).toBe(true)

    const responsibleNotifications = await responsible.client.get<NotificationsResponse>(
      '/api/notifications',
    )
    expect(
      responsibleNotifications.data.items.some((item) => item.type === 'booking_cancelled'),
    ).toBe(false)

    const repeated = await responsible.client.delete(`/api/bookings/${bookingId}`)
    expect(repeated.status).toBe(409)
    expect(errorData(repeated)?.code).toBe('BOOKING_ALREADY_CANCELLED')

    const eventsAfterRemove = await organizer.client.get<MyEventsResponse>('/api/events')
    const eventAfterRemove = eventsAfterRemove.data.active.find((item) => item.id === event.id)
    expect(
      eventAfterRemove!.bookings.find((item) => item.id === bookingId),
    ).toMatchObject({ status: 'cancelled', canRemove: false })

    const pastBooking = await insertBooking({
      eventId: event.id,
      resourceId: resource.id,
      createdBy: organizer.user.id,
      date: pastDate(2),
      startHour: 10,
      endHour: 11,
    })

    const pastRemoveAttempt = await organizer.client.delete(`/api/bookings/${pastBooking.id}`)
    expect(pastRemoveAttempt.status).toBe(400)
    expect(errorData(pastRemoveAttempt)?.code).toBe('BOOKING_IN_PAST')

    const eventsWithPast = await organizer.client.get<MyEventsResponse>('/api/events')
    const eventWithPast = eventsWithPast.data.active.find((item) => item.id === event.id)
    expect(
      eventWithPast!.bookings.find((item) => item.id === pastBooking.id),
    ).toMatchObject({ status: 'confirmed', canRemove: false })
  })
})
