import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import type {
  EventDto,
  InvitationDto,
  MyEventsResponse,
  NotificationsResponse,
} from '../../shared/types'
import {
  addBookingAs,
  createEventAs,
  errorData,
  registerUser,
} from '../helpers/api'
import { closeDb, createResource, resetDatabase } from '../helpers/db'
import { futureDate } from '../helpers/dates'

beforeEach(resetDatabase)
afterAll(closeDb)

describe('Мероприятия и приглашения', () => {
  it('создаёт мероприятие, приглашения и уведомления участникам и ответственным', async () => {
    const organizer = await registerUser({ name: 'Организатор' })
    const participant = await registerUser({ name: 'Участник' })
    const responsible = await registerUser({ name: 'Ответственный' })

    const response = await organizer.client.post<EventDto>('/api/events', {
      title: 'Съёмка календаря',
      comment: 'Пожелания по подготовке',
      participantIds: [participant.user.id, organizer.user.id],
      responsibleIds: [responsible.user.id],
    })

    expect(response.status).toBe(201)
    expect(response.data).toMatchObject({
      title: 'Съёмка календаря',
      comment: 'Пожелания по подготовке',
      organizerId: organizer.user.id,
      status: 'active',
    })

    const participantInvitations = await participant.client.get<InvitationDto[]>(
      '/api/invitations',
    )
    expect(participantInvitations.status).toBe(200)
    expect(participantInvitations.data).toHaveLength(1)
    expect(participantInvitations.data[0]).toMatchObject({
      eventId: response.data.id,
      title: 'Съёмка календаря',
      organizerName: 'Организатор',
      role: 'participant',
      status: 'pending',
      bookings: [],
    })

    const responsibleInvitations = await responsible.client.get<InvitationDto[]>(
      '/api/invitations',
    )
    expect(responsibleInvitations.data[0]).toMatchObject({
      eventId: response.data.id,
      role: 'responsible',
      status: 'pending',
    })

    const organizerInvitations = await organizer.client.get<InvitationDto[]>('/api/invitations')
    expect(organizerInvitations.data).toEqual([])

    const participantNotifications = await participant.client.get<NotificationsResponse>(
      '/api/notifications',
    )
    expect(participantNotifications.data.unreadCount).toBe(1)
    expect(participantNotifications.data.items).toHaveLength(1)
    expect(participantNotifications.data.items[0]).toMatchObject({
      type: 'invitation',
      eventId: response.data.id,
    })

    const responsibleNotifications = await responsible.client.get<NotificationsResponse>(
      '/api/notifications',
    )
    expect(responsibleNotifications.data.items).toHaveLength(1)
    expect(responsibleNotifications.data.items[0]).toMatchObject({
      type: 'invitation',
      eventId: response.data.id,
    })

    const organizerNotifications = await organizer.client.get<NotificationsResponse>(
      '/api/notifications',
    )
    expect(organizerNotifications.data.items).toEqual([])
  })

  it('разграничивает роли и открывает управление ответственному только после принятия', async () => {
    const organizer = await registerUser({ name: 'Организатор' })
    const participant = await registerUser({ name: 'Участник' })
    const responsible = await registerUser({ name: 'Ответственный' })

    const event = await createEventAs(organizer.client, {
      title: 'Встреча по проекту',
      participantIds: [participant.user.id],
      responsibleIds: [responsible.user.id],
    })

    const organizerEvents = await organizer.client.get<MyEventsResponse>('/api/events')
    expect(organizerEvents.status).toBe(200)
    expect(organizerEvents.data.active.find((item) => item.id === event.id)).toMatchObject({
      role: 'organizer',
      canManage: true,
      canCancel: true,
      bookings: [],
    })

    const organizerManageable = await organizer.client.get<MyEventsResponse>(
      '/api/events?manageable=1',
    )
    expect(organizerManageable.data.active.map((item) => item.id)).toEqual([event.id])

    const participantEvents = await participant.client.get<MyEventsResponse>('/api/events')
    expect(participantEvents.data.active.find((item) => item.id === event.id)).toMatchObject({
      role: 'participant',
      canManage: false,
      canCancel: false,
    })

    const participantManageable = await participant.client.get<MyEventsResponse>(
      '/api/events?manageable=1',
    )
    expect(participantManageable.data.active).toEqual([])

    const responsibleBefore = await responsible.client.get<MyEventsResponse>('/api/events')
    expect(responsibleBefore.data.active.find((item) => item.id === event.id)).toMatchObject({
      role: 'responsible',
      canManage: false,
      canCancel: false,
    })

    const responsibleManageableBefore = await responsible.client.get<MyEventsResponse>(
      '/api/events?manageable=1',
    )
    expect(responsibleManageableBefore.data.active).toEqual([])

    const resource = await createResource({ type: 'space', name: 'Зал' })
    const date = futureDate(3)

    const beforeAccept = await responsible.client.post(`/api/events/${event.id}/bookings`, {
      resourceId: resource.id,
      date,
      startHour: 10,
      endHour: 11,
    })
    expect(beforeAccept.status).toBe(403)
    expect(errorData(beforeAccept)?.code).toBe('FORBIDDEN')

    const acceptResponsible = await responsible.client.post<{ status: string }>(
      `/api/invitations/${event.id}/accept`,
    )
    expect(acceptResponsible.status).toBe(200)
    expect(acceptResponsible.data).toEqual({ status: 'accepted' })

    const organizerNotifications = await organizer.client.get<NotificationsResponse>(
      '/api/notifications',
    )
    expect(
      organizerNotifications.data.items.some((item) => item.type === 'invitation_accepted'),
    ).toBe(true)

    const responsibleAfter = await responsible.client.get<MyEventsResponse>('/api/events')
    expect(responsibleAfter.data.active.find((item) => item.id === event.id)).toMatchObject({
      role: 'responsible',
      canManage: true,
      canCancel: true,
    })

    const responsibleManageableAfter = await responsible.client.get<MyEventsResponse>(
      '/api/events?manageable=1',
    )
    expect(responsibleManageableAfter.data.active).toEqual([
      expect.objectContaining({
        id: event.id,
        role: 'responsible',
        canManage: true,
        canCancel: true,
      }),
    ])

    const booking = await addBookingAs(responsible.client, event.id, {
      resourceId: resource.id,
      date,
      startHour: 10,
      endHour: 11,
    })
    expect(booking.booking.createdBy).toBe(responsible.user.id)

    const acceptParticipant = await participant.client.post(`/api/invitations/${event.id}/accept`)
    expect(acceptParticipant.status).toBe(200)

    const participantAfter = await participant.client.get<MyEventsResponse>('/api/events')
    const participantEvent = participantAfter.data.active.find((item) => item.id === event.id)
    expect(participantEvent).toMatchObject({
      role: 'participant',
      canManage: false,
      canCancel: false,
    })
    expect(participantEvent!.bookings).toHaveLength(1)
    expect(participantEvent!.bookings[0]).toMatchObject({
      id: booking.booking.id,
      canRemove: false,
    })

    const participantBookingAttempt = await participant.client.post(
      `/api/events/${event.id}/bookings`,
      {
        resourceId: resource.id,
        date: futureDate(4),
        startHour: 10,
        endHour: 11,
      },
    )
    expect(participantBookingAttempt.status).toBe(403)
    expect(errorData(participantBookingAttempt)?.code).toBe('FORBIDDEN')

    const participantCancelAttempt = await participant.client.delete(`/api/events/${event.id}`)
    expect(participantCancelAttempt.status).toBe(403)
    expect(errorData(participantCancelAttempt)?.code).toBe('FORBIDDEN')
  })

  it('после отклонения закрывает доступ и исключает пользователя из будущих уведомлений', async () => {
    const organizer = await registerUser({ name: 'Организатор' })
    const participant = await registerUser({ name: 'Участник' })
    const responsible = await registerUser({ name: 'Ответственный' })
    const stranger = await registerUser({ name: 'Посторонний' })

    const event = await createEventAs(organizer.client, {
      title: 'Отказ от участия',
      participantIds: [participant.user.id],
      responsibleIds: [responsible.user.id],
    })

    const decline = await participant.client.post<{ status: string }>(
      `/api/invitations/${event.id}/decline`,
    )
    expect(decline.status).toBe(200)
    expect(decline.data).toEqual({ status: 'declined' })

    const repeated = await participant.client.post(`/api/invitations/${event.id}/decline`)
    expect(repeated.status).toBe(409)
    expect(errorData(repeated)?.code).toBe('INVITATION_ALREADY_RESPONDED')

    const eventsAfterDecline = await participant.client.get<MyEventsResponse>('/api/events')
    expect(eventsAfterDecline.data).toEqual({ active: [], cancelled: [] })
    expect(
      eventsAfterDecline.data.active.some((item) => item.id === event.id),
    ).toBe(false)

    const invitationsAfterDecline = await participant.client.get<InvitationDto[]>(
      '/api/invitations',
    )
    expect(invitationsAfterDecline.data).toEqual([])

    const organizerNotifications = await organizer.client.get<NotificationsResponse>(
      '/api/notifications',
    )
    expect(
      organizerNotifications.data.items.some((item) => item.type === 'invitation_declined'),
    ).toBe(true)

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
    expect(
      participantNotifications.data.items.some(
        (item) => item.type === 'booking_created' && item.bookingId === booking.booking.id,
      ),
    ).toBe(false)

    const responsibleNotifications = await responsible.client.get<NotificationsResponse>(
      '/api/notifications',
    )
    expect(
      responsibleNotifications.data.items.some(
        (item) => item.type === 'booking_created' && item.bookingId === booking.booking.id,
      ),
    ).toBe(true)

    const outsiderResponse = await stranger.client.post(`/api/invitations/${event.id}/accept`)
    expect(outsiderResponse.status).toBe(404)
    expect(errorData(outsiderResponse)?.code).toBe('INVITATION_NOT_FOUND')
  })

  it('обрабатывает приглашение только один раз при одновременных запросах', async () => {
    const organizer = await registerUser({ name: 'Организатор' })
    const participant = await registerUser({ name: 'Участник' })
    const event = await createEventAs(organizer.client, {
      title: 'Одновременный ответ',
      participantIds: [participant.user.id],
    })

    for (let index = 0; index < 4; index += 1) {
      const nextEvent = index === 0
        ? event
        : await createEventAs(organizer.client, {
            title: `Одновременный ответ ${index}`,
            participantIds: [participant.user.id],
          })

      const [accept, decline] = await Promise.all([
        participant.client.post(`/api/invitations/${nextEvent.id}/accept`),
        participant.client.post(`/api/invitations/${nextEvent.id}/decline`),
      ])

      expect([accept.status, decline.status].sort()).toEqual([200, 409])
      const rejected = accept.status === 409 ? accept : decline
      expect(errorData(rejected)?.code).toBe('INVITATION_ALREADY_RESPONDED')

      const invitations = await participant.client.get<InvitationDto[]>('/api/invitations')
      expect(invitations.data.some((item) => item.eventId === nextEvent.id)).toBe(false)

      const events = await participant.client.get<MyEventsResponse>('/api/events')
      const accepted = accept.status === 200
      expect(events.data.active.some((item) => item.id === nextEvent.id)).toBe(accepted)
    }
  })
})
