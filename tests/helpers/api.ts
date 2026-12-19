import type {
  ApiErrorPayload,
  AuthUserDto,
  BookingCreatedDto,
  EventDto,
} from '../../shared/types'
import { setUserRole } from './db'
import { testBaseUrl } from './env'

export interface ApiResponse<T = unknown> {
  status: number
  data: T
  headers: Headers
}

export class TestClient {
  cookie = ''

  private storeCookies(response: Response): void {
    const rawCookies = response.headers.getSetCookie?.() ?? []
    if (rawCookies.length === 0) {
      return
    }

    const jar = new Map<string, string>(
      this.cookie
        ? this.cookie.split('; ').map((pair) => {
            const index = pair.indexOf('=')
            return [pair.slice(0, index), pair.slice(index + 1)] as [string, string]
          })
        : [],
    )

    for (const raw of rawCookies) {
      const pair = raw.split(';')[0] ?? ''
      const index = pair.indexOf('=')
      if (index <= 0) {
        continue
      }

      const name = pair.slice(0, index)
      const value = pair.slice(index + 1)

      if (!value) {
        jar.delete(name)
      } else {
        jar.set(name, value)
      }
    }

    this.cookie = [...jar].map(([name, value]) => `${name}=${value}`).join('; ')
  }

  async request<T = unknown>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<ApiResponse<T>> {
    const headers: Record<string, string> = {}

    if (body !== undefined) {
      headers['content-type'] = 'application/json'
    }

    if (this.cookie) {
      headers.cookie = this.cookie
    }

    const response = await fetch(`${testBaseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      redirect: 'manual',
    })

    this.storeCookies(response)

    let data: unknown

    if (response.status === 204) {
      data = undefined
    } else if ((response.headers.get('content-type') ?? '').includes('application/json')) {
      data = await response.json()
    } else {
      data = await response.text()
    }

    return { status: response.status, data: data as T, headers: response.headers }
  }

  get<T = unknown>(path: string): Promise<ApiResponse<T>> {
    return this.request<T>('GET', path)
  }

  post<T = unknown>(path: string, body?: unknown): Promise<ApiResponse<T>> {
    return this.request<T>('POST', path, body ?? {})
  }

  patch<T = unknown>(path: string, body?: unknown): Promise<ApiResponse<T>> {
    return this.request<T>('PATCH', path, body ?? {})
  }

  delete<T = unknown>(path: string): Promise<ApiResponse<T>> {
    return this.request<T>('DELETE', path)
  }
}

let userSequence = 0

export function errorData(response: ApiResponse<unknown>): ApiErrorPayload | undefined {
  return (response.data as { data?: ApiErrorPayload } | undefined | null)?.data
}

export interface RegisteredUser {
  client: TestClient
  user: AuthUserDto
  email: string
  password: string
}

export async function registerUser(
  options: { name?: string; email?: string; password?: string } = {},
): Promise<RegisteredUser> {
  const client = new TestClient()
  const sequence = ++userSequence
  const email =
    options.email ?? `test-user-${sequence}-${Math.random().toString(36).slice(2, 8)}@example.test`
  const password = options.password ?? 'TestPass123!'
  const name = options.name ?? `Тестовый пользователь ${sequence}`
  const response = await client.post<{ user: AuthUserDto }>('/api/auth/register', {
    name,
    email,
    password,
  })

  if (response.status !== 201) {
    throw new Error(
      `Не удалось зарегистрировать пользователя: ${response.status} ${JSON.stringify(response.data)}`,
    )
  }

  return { client, user: response.data.user, email, password }
}

export async function registerAdmin(
  options: { name?: string; email?: string; password?: string } = {},
): Promise<RegisteredUser> {
  const registered = await registerUser({ name: options.name ?? 'Администратор', ...options })
  await setUserRole(registered.user.id, 'admin')

  return {
    ...registered,
    user: { ...registered.user, role: 'admin' },
  }
}

export async function loginUser(email: string, password: string): Promise<RegisteredUser> {
  const client = new TestClient()
  const response = await client.post<{ user: AuthUserDto }>('/api/auth/login', {
    email,
    password,
  })

  if (response.status !== 200) {
    throw new Error(`Не удалось войти: ${response.status} ${JSON.stringify(response.data)}`)
  }

  return { client, user: response.data.user, email, password }
}

export async function createEventAs(
  client: TestClient,
  input: {
    title: string
    comment?: string | null
    participantIds?: string[]
    responsibleIds?: string[]
  },
): Promise<EventDto> {
  const response = await client.post<EventDto>('/api/events', input)

  if (response.status !== 201) {
    throw new Error(
      `Не удалось создать мероприятие: ${response.status} ${JSON.stringify(response.data)}`,
    )
  }

  return response.data
}

export async function addBookingAs(
  client: TestClient,
  eventId: string,
  input: {
    resourceId: string
    date: string
    startHour: number
    endHour: number
    comment?: string | null
  },
): Promise<BookingCreatedDto> {
  const response = await client.post<BookingCreatedDto>(`/api/events/${eventId}/bookings`, input)

  if (response.status !== 201) {
    throw new Error(
      `Не удалось добавить ресурс: ${response.status} ${JSON.stringify(response.data)}`,
    )
  }

  return response.data
}
