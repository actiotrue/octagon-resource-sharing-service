import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import type { AuthUserDto, AvailabilityDto, ResourceDto } from '../../shared/types'
import { errorData, loginUser, registerUser, TestClient } from '../helpers/api'
import { createResource, closeDb, resetDatabase } from '../helpers/db'
import { futureDate, pastDate } from '../helpers/dates'

beforeEach(resetDatabase)
afterAll(closeDb)

describe('Аутентификация и общий доступ', () => {
  it('регистрирует пользователя, поддерживает сессию, выход и повторный вход', async () => {
    const registered = await registerUser({
      name: 'Анна',
      email: 'anna@example.test',
      password: 'StrongPass123!',
    })

    expect(registered.client.cookie).not.toBe('')
    expect(registered.user).toMatchObject({
      name: 'Анна',
      email: 'anna@example.test',
      role: 'user',
    })

    const me = await registered.client.get<{ user: AuthUserDto | null }>('/api/auth/me')
    expect(me.status).toBe(200)
    expect(me.data.user?.id).toBe(registered.user.id)

    const duplicate = await new TestClient().post('/api/auth/register', {
      name: 'Дубль',
      email: 'anna@example.test',
      password: 'StrongPass123!',
    })
    expect(duplicate.status).toBe(409)
    expect(errorData(duplicate)?.code).toBe('EMAIL_TAKEN')

    const logout = await registered.client.post('/api/auth/logout')
    expect(logout.status).toBe(204)

    const meAfterLogout = await registered.client.get<{ user: AuthUserDto | null }>(
      '/api/auth/me',
    )
    expect(meAfterLogout.status).toBe(200)
    expect(meAfterLogout.data.user).toBeNull()

    const invalidLogin = await new TestClient().post('/api/auth/login', {
      email: 'anna@example.test',
      password: 'wrong-password',
    })
    expect(invalidLogin.status).toBe(401)
    expect(errorData(invalidLogin)?.code).toBe('INVALID_CREDENTIALS')

    const loggedIn = await loginUser('anna@example.test', 'StrongPass123!')
    expect(loggedIn.user.id).toBe(registered.user.id)

    const meAgain = await loggedIn.client.get<{ user: AuthUserDto | null }>('/api/auth/me')
    expect(meAgain.data.user?.email).toBe('anna@example.test')
  })

  it('пускает гостя к ресурсам и доступности, но закрывает приватные API', async () => {
    const active = await createResource({ type: 'space', name: 'Активное пространство' })
    await createResource({ type: 'equipment', name: 'Скрытая камера', isActive: false })
    const guest = new TestClient()

    const list = await guest.get<ResourceDto[]>('/api/resources?type=space')
    expect(list.status).toBe(200)
    expect(list.data.map((item) => item.name)).toEqual(['Активное пространство'])

    const availability = await guest.get<AvailabilityDto>(
      `/api/resources/${active.id}/availability?date=${futureDate(2)}`,
    )
    expect(availability.status).toBe(200)
    expect(availability.data.slots).toHaveLength(12)
    expect(availability.data.slots.every((slot) => slot.available)).toBe(true)
    expect(availability.data.bookedHours).toEqual([])

    const pastAvailability = await guest.get<AvailabilityDto>(
      `/api/resources/${active.id}/availability?date=${pastDate(2)}`,
    )
    expect(pastAvailability.status).toBe(200)
    expect(pastAvailability.data.bookedHours).toEqual([])
    expect(pastAvailability.data.slots.every((slot) => !slot.available)).toBe(true)

    for (const path of ['/api/events', '/api/invitations', '/api/notifications', '/api/users']) {
      const response = await guest.get(path)
      expect(response.status, path).toBe(401)
    }

    const createEvent = await guest.post('/api/events', { title: 'Нельзя' })
    expect(createEvent.status).toBe(401)
  })
})
