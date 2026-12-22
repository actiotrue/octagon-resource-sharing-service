import { randomUUID } from 'node:crypto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import type {
  AvailabilityDto,
  MyEventsResponse,
  ResourceDto,
  UserSummary,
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
import { futureDate } from '../helpers/dates'

beforeEach(resetDatabase)
afterAll(closeDb)

const validResourcePayload = {
  type: 'space' as const,
  name: 'Переговорная «Орбита»',
  description: 'Светлая переговорная с проектором',
  imageUrl: '/images/space-coworking.jpg',
  location: 'Корпус А, 2 этаж',
  capacity: 8,
}

describe('Управление ресурсами администратором', () => {
  it('разрешает мутировать ресурсы только администратору', async () => {
    const admin = await registerAdmin({ name: 'Админ' })
    const user = await registerUser({ name: 'Пользователь' })
    const resource = await createResource({ type: 'space', name: 'Исходное название' })
    const guest = new TestClient()

    const mutations = [
      { path: '/api/resources', method: 'POST', body: { ...validResourcePayload, name: 'Новый' } },
      { path: `/api/resources/${resource.id}`, method: 'PATCH', body: { name: 'Изменено' } },
      { path: `/api/resources/${resource.id}`, method: 'DELETE', body: undefined },
      {
        path: `/api/resources/${resource.id}/responsibles`,
        method: 'PUT',
        body: { userIds: [user.user.id] },
      },
    ] as const

    for (const mutation of mutations) {
      const guestResponse = await guest.request(mutation.method, mutation.path, mutation.body)
      expect(guestResponse.status, `гость ${mutation.method} ${mutation.path}`).toBe(401)
      expect(errorData(guestResponse)?.code).toBe('UNAUTHORIZED')

      const userResponse = await user.client.request(mutation.method, mutation.path, mutation.body)
      expect(userResponse.status, `пользователь ${mutation.method} ${mutation.path}`).toBe(403)
      expect(errorData(userResponse)?.code).toBe('FORBIDDEN')
    }

    const unchanged = await guest.get<ResourceDto>(`/api/resources/${resource.id}`)
    expect(unchanged.status).toBe(200)
    expect(unchanged.data.name).toBe('Исходное название')
    expect(unchanged.data.isActive).toBe(true)
    expect(unchanged.data.responsibles).toEqual([])

    const created = await admin.client.post<ResourceDto>('/api/resources', validResourcePayload)
    expect(created.status).toBe(201)
    expect(created.data.name).toBe(validResourcePayload.name)

    const updated = await admin.client.patch<ResourceDto>(
      `/api/resources/${created.data.id}`,
      { name: 'Переговорная «Орбита 2»' },
    )
    expect(updated.status).toBe(200)
    expect(updated.data.name).toBe('Переговорная «Орбита 2»')

    const assigned = await admin.client.request<ResourceDto>(
      'PUT',
      `/api/resources/${created.data.id}/responsibles`,
      { userIds: [user.user.id] },
    )
    expect(assigned.status).toBe(200)
    expect(assigned.data.responsibles?.map((person) => person.id)).toEqual([user.user.id])

    const deleted = await admin.client.delete<ResourceDto>(`/api/resources/${created.data.id}`)
    expect(deleted.status).toBe(200)
    expect(deleted.data.isActive).toBe(false)
  })

  it('создаёт ресурс с ответственными и проверяет валидацию', async () => {
    const admin = await registerAdmin({ name: 'Админ' })
    const first = await registerUser({ name: 'Алексей Петров' })
    const second = await registerUser({ name: 'Борис Сидоров' })
    const guest = new TestClient()

    const invalidPayloads = [
      { ...validResourcePayload, name: '   ' },
      { ...validResourcePayload, type: 'room' },
      { ...validResourcePayload, capacity: -2 },
      { ...validResourcePayload, imageUrl: 'images/camera.jpg' },
      { ...validResourcePayload, responsibleIds: [randomUUID()] },
    ]

    for (const payload of invalidPayloads) {
      const response = await admin.client.post('/api/resources', payload)
      expect(response.status, JSON.stringify(payload)).toBe(400)
    }

    const unknownResponsible = await admin.client.post('/api/resources', {
      ...validResourcePayload,
      responsibleIds: [randomUUID()],
    })
    expect(errorData(unknownResponsible)?.code).toBe('RESPONSIBLE_NOT_FOUND')

    const created = await admin.client.post<ResourceDto>('/api/resources', {
      ...validResourcePayload,
      type: 'equipment',
      name: '  Камера Sony A7 IV  ',
      description: '  Полнокадровая камера  ',
      responsibleIds: [second.user.id, first.user.id, second.user.id],
    })

    expect(created.status).toBe(201)
    expect(created.data).toMatchObject({
      type: 'equipment',
      name: 'Камера Sony A7 IV',
      description: 'Полнокадровая камера',
      imageUrl: validResourcePayload.imageUrl,
      location: validResourcePayload.location,
      capacity: 8,
      isActive: true,
    })
    expect(created.data.responsibles?.map((person) => person.id)).toEqual([
      first.user.id,
      second.user.id,
    ])

    const detail = await guest.get<ResourceDto>(`/api/resources/${created.data.id}`)
    expect(detail.status).toBe(200)
    expect(detail.data.responsibles?.map((person) => person.name)).toEqual([
      'Алексей Петров',
      'Борис Сидоров',
    ])

    const publicList = await guest.get<ResourceDto[]>('/api/resources?type=equipment')
    expect(publicList.status).toBe(200)
    expect(publicList.data.map((item) => item.id)).toEqual([created.data.id])
    expect(publicList.data[0]?.responsibles?.map((person) => person.id)).toEqual([
      first.user.id,
      second.user.id,
    ])

    const availability = await guest.get<AvailabilityDto>(
      `/api/resources/${created.data.id}/availability?date=${futureDate(2)}`,
    )
    expect(availability.status).toBe(200)
    expect(availability.data.resourceId).toBe(created.data.id)
    expect(availability.data.slots).toHaveLength(12)
  })

  it('редактирует поля и ответственных, включая очистку списка', async () => {
    const admin = await registerAdmin({ name: 'Админ' })
    const first = await registerUser({ name: 'Первый Ответственный' })
    const second = await registerUser({ name: 'Второй Ответственный' })

    const created = await admin.client.post<ResourceDto>('/api/resources', {
      ...validResourcePayload,
      responsibleIds: [first.user.id],
    })
    expect(created.status).toBe(201)

    const updated = await admin.client.patch<ResourceDto>(
      `/api/resources/${created.data.id}`,
      {
        name: 'Лекторий «Квант»',
        type: 'space',
        description: 'Большой зал для лекций',
        imageUrl: 'https://example.test/lecture-hall.jpg',
        location: 'Корпус Б, 1 этаж',
        capacity: 40,
        responsibleIds: [second.user.id],
      },
    )

    expect(updated.status).toBe(200)
    expect(updated.data).toMatchObject({
      id: created.data.id,
      name: 'Лекторий «Квант»',
      description: 'Большой зал для лекций',
      imageUrl: 'https://example.test/lecture-hall.jpg',
      location: 'Корпус Б, 1 этаж',
      capacity: 40,
    })
    expect(updated.data.responsibles?.map((person) => person.id)).toEqual([second.user.id])

    const detail = await admin.client.get<ResourceDto>(`/api/resources/${created.data.id}`)
    expect(detail.status).toBe(200)
    expect(detail.data.responsibles?.map((person) => person.id)).toEqual([second.user.id])

    const cleared = await admin.client.patch<ResourceDto>(
      `/api/resources/${created.data.id}`,
      { responsibleIds: [] },
    )
    expect(cleared.status).toBe(200)
    expect(cleared.data.responsibles).toEqual([])

    const emptyPatch = await admin.client.patch(`/api/resources/${created.data.id}`, {})
    expect(emptyPatch.status).toBe(400)
    expect(errorData(emptyPatch)?.code).toBe('VALIDATION_ERROR')

    const missing = await admin.client.patch(`/api/resources/${randomUUID()}`, { name: 'Нет' })
    expect(missing.status).toBe(404)
    expect(errorData(missing)?.code).toBe('RESOURCE_NOT_FOUND')
  })

  it('явно назначает ответственных через PUT и отклоняет неизвестных пользователей', async () => {
    const admin = await registerAdmin({ name: 'Админ' })
    const first = await registerUser({ name: 'Анна' })
    const second = await registerUser({ name: 'Пётр' })
    const resource = await createResource({ type: 'person', name: 'Фотограф' })

    const assigned = await admin.client.request<ResourceDto>(
      'PUT',
      `/api/resources/${resource.id}/responsibles`,
      { userIds: [second.user.id, first.user.id, second.user.id] },
    )
    expect(assigned.status).toBe(200)
    expect(assigned.data.responsibles?.map((person) => person.id)).toEqual([
      first.user.id,
      second.user.id,
    ])

    const replaced = await admin.client.request<ResourceDto>(
      'PUT',
      `/api/resources/${resource.id}/responsibles`,
      { userIds: [first.user.id] },
    )
    expect(replaced.status).toBe(200)
    expect(replaced.data.responsibles?.map((person) => person.id)).toEqual([first.user.id])

    const unknown = await admin.client.request<ResourceDto>(
      'PUT',
      `/api/resources/${resource.id}/responsibles`,
      { userIds: [randomUUID()] },
    )
    expect(unknown.status).toBe(400)
    expect(errorData(unknown)?.code).toBe('RESPONSIBLE_NOT_FOUND')

    const unchanged = await admin.client.get<ResourceDto>(`/api/resources/${resource.id}`)
    expect(unchanged.data.responsibles?.map((person) => person.id)).toEqual([first.user.id])

    const missingResource = await admin.client.request(
      'PUT',
      `/api/resources/${randomUUID()}/responsibles`,
      { userIds: [first.user.id] },
    )
    expect(missingResource.status).toBe(404)
    expect(errorData(missingResource)?.code).toBe('RESOURCE_NOT_FOUND')

    const invalidId = await admin.client.request('PUT', '/api/resources/not-a-uuid/responsibles', {
      userIds: [],
    })
    expect(invalidId.status).toBe(400)
    expect(errorData(invalidId)?.code).toBe('INVALID_RESOURCE_ID')
  })

  it('архивирует ресурс, сохраняет историю броней и позволяет восстановить', async () => {
    const admin = await registerAdmin({ name: 'Админ' })
    const organizer = await registerUser({ name: 'Организатор' })
    const guest = new TestClient()

    const created = await admin.client.post<ResourceDto>('/api/resources', {
      ...validResourcePayload,
      name: 'Переговорная для архива',
    })
    expect(created.status).toBe(201)
    const resourceId = created.data.id
    const date = futureDate(3)

    const event = await createEventAs(organizer.client, { title: 'Планёрка' })
    const existingBooking = await addBookingAs(organizer.client, event.id, {
      resourceId,
      date,
      startHour: 10,
      endHour: 12,
    })

    const archived = await admin.client.delete<ResourceDto>(`/api/resources/${resourceId}`)
    expect(archived.status).toBe(200)
    expect(archived.data.isActive).toBe(false)

    const publicList = await guest.get<ResourceDto[]>('/api/resources')
    expect(publicList.status).toBe(200)
    expect(publicList.data.some((item) => item.id === resourceId)).toBe(false)

    const publicDetail = await guest.get<ResourceDto>(`/api/resources/${resourceId}`)
    expect(publicDetail.status).toBe(404)
    expect(errorData(publicDetail)?.code).toBe('RESOURCE_NOT_FOUND')

    const availability = await guest.get<AvailabilityDto>(
      `/api/resources/${resourceId}/availability?date=${futureDate(4)}`,
    )
    expect(availability.status).toBe(404)
    expect(errorData(availability)?.code).toBe('RESOURCE_NOT_FOUND')

    const rejectedBooking = await organizer.client.post(
      `/api/events/${event.id}/bookings`,
      {
        resourceId,
        date,
        startHour: 13,
        endHour: 14,
      },
    )
    expect(rejectedBooking.status).toBe(404)
    expect(errorData(rejectedBooking)?.code).toBe('RESOURCE_NOT_FOUND')

    const adminDetail = await admin.client.get<ResourceDto>(`/api/resources/${resourceId}`)
    expect(adminDetail.status).toBe(200)
    expect(adminDetail.data.isActive).toBe(false)

    const inactiveList = await admin.client.get<ResourceDto[]>('/api/resources?status=inactive')
    expect(inactiveList.status).toBe(200)
    expect(inactiveList.data.map((item) => item.id)).toEqual([resourceId])

    const allList = await admin.client.get<ResourceDto[]>('/api/resources?status=all')
    expect(allList.status).toBe(200)
    expect(allList.data.map((item) => item.id)).toContain(resourceId)

    const eventsAfterArchive = await organizer.client.get<MyEventsResponse>('/api/events')
    expect(eventsAfterArchive.status).toBe(200)
    const activeEvent = eventsAfterArchive.data.active.find((item) => item.id === event.id)
    const preservedBooking = activeEvent?.bookings.find(
      (booking) => booking.id === existingBooking.booking.id,
    )
    expect(preservedBooking).toMatchObject({
      resourceId,
      date,
      startHour: 10,
      endHour: 12,
      status: 'confirmed',
    })

    const restored = await admin.client.patch<ResourceDto>(`/api/resources/${resourceId}`, {
      isActive: true,
    })
    expect(restored.status).toBe(200)
    expect(restored.data.isActive).toBe(true)

    const restoredDetail = await guest.get<ResourceDto>(`/api/resources/${resourceId}`)
    expect(restoredDetail.status).toBe(200)

    const restoredList = await guest.get<ResourceDto[]>('/api/resources')
    expect(restoredList.data.some((item) => item.id === resourceId)).toBe(true)

    const newBooking = await addBookingAs(organizer.client, event.id, {
      resourceId,
      date,
      startHour: 13,
      endHour: 14,
    })
    expect(newBooking.booking.status).toBe('confirmed')
  })

  it('скрывает архив от не-администраторов и поддерживает includeSelf в поиске пользователей', async () => {
    const admin = await registerAdmin({ name: 'Главный Админ' })
    const user = await registerUser({ name: 'Обычный Пользователь' })
    const active = await createResource({ type: 'space', name: 'Активный ресурс' })
    const archived = await createResource({
      type: 'space',
      name: 'Архивный ресурс',
      isActive: false,
    })
    const guest = new TestClient()

    for (const query of ['status=all', 'status=inactive']) {
      const guestResponse = await guest.get(`/api/resources?${query}`)
      expect(guestResponse.status, `гость ${query}`).toBe(401)
      expect(errorData(guestResponse)?.code).toBe('UNAUTHORIZED')

      const userResponse = await user.client.get(`/api/resources?${query}`)
      expect(userResponse.status, `пользователь ${query}`).toBe(403)
      expect(errorData(userResponse)?.code).toBe('FORBIDDEN')
    }

    const userActiveList = await user.client.get<ResourceDto[]>('/api/resources?status=active')
    expect(userActiveList.status).toBe(200)
    expect(userActiveList.data.map((item) => item.id)).toEqual([active.id])

    const userDetail = await user.client.get<ResourceDto>(`/api/resources/${archived.id}`)
    expect(userDetail.status).toBe(404)
    expect(errorData(userDetail)?.code).toBe('RESOURCE_NOT_FOUND')

    const adminDetail = await admin.client.get<ResourceDto>(`/api/resources/${archived.id}`)
    expect(adminDetail.status).toBe(200)
    expect(adminDetail.data.isActive).toBe(false)

    const adminActive = await admin.client.get<ResourceDto[]>('/api/resources?status=active')
    expect(adminActive.status).toBe(200)
    expect(adminActive.data.map((item) => item.id)).toEqual([active.id])

    const adminInactive = await admin.client.get<ResourceDto[]>('/api/resources?status=inactive')
    expect(adminInactive.status).toBe(200)
    expect(adminInactive.data.map((item) => item.id)).toEqual([archived.id])

    const adminAll = await admin.client.get<ResourceDto[]>('/api/resources?status=all')
    expect(adminAll.status).toBe(200)
    expect(adminAll.data.map((item) => item.id).sort()).toEqual([active.id, archived.id].sort())

    const defaultUsers = await admin.client.get<UserSummary[]>('/api/users')
    expect(defaultUsers.status).toBe(200)
    expect(defaultUsers.data.map((item) => item.id)).toEqual([user.user.id])

    const usersWithSelf = await admin.client.get<UserSummary[]>('/api/users?includeSelf=1')
    expect(usersWithSelf.status).toBe(200)
    expect(usersWithSelf.data.map((item) => item.id).sort()).toEqual(
      [admin.user.id, user.user.id].sort(),
    )

    const filteredSelf = await admin.client.get<UserSummary[]>(
      `/api/users?includeSelf=1&q=${encodeURIComponent(admin.email)}`,
    )
    expect(filteredSelf.status).toBe(200)
    expect(filteredSelf.data.map((item) => item.id)).toEqual([admin.user.id])

    const userSelf = await user.client.get<UserSummary[]>('/api/users?includeSelf=1')
    expect(userSelf.status).toBe(200)
    expect(userSelf.data.map((item) => item.id).sort()).toEqual(
      [admin.user.id, user.user.id].sort(),
    )
  })
})
