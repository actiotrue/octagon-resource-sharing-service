import { Pool } from 'pg'
import type { ResourceType, UserRole } from '../../shared/constants'
import { testDatabaseUrl } from './env'

let pool: Pool | null = null

export function getPool(): Pool {
  if (!pool) {
    pool = new Pool({ connectionString: testDatabaseUrl, max: 5 })
  }

  return pool
}

export async function closeDb(): Promise<void> {
  if (!pool) {
    return
  }

  const current = pool
  pool = null
  await current.end()
}

export async function resetDatabase(): Promise<void> {
  await getPool().query(
    `truncate table
      notifications,
      booking_slots,
      bookings,
      event_participants,
      events,
      resource_responsibles,
      resources,
      users
     restart identity cascade`,
  )
}

export interface TestResource {
  id: string
  type: ResourceType
  name: string
  description: string
  imageUrl: string | null
  location: string | null
  capacity: number | null
  isActive: boolean
}

export async function createResource(
  overrides: Partial<Omit<TestResource, 'id'>> = {},
): Promise<TestResource> {
  const type = overrides.type ?? 'space'
  const name = overrides.name ?? `Тестовый ресурс ${Math.random().toString(36).slice(2, 8)}`
  const description = overrides.description ?? 'Тестовое описание ресурса'
  const imageUrl = overrides.imageUrl ?? null
  const location = overrides.location ?? null
  const capacity = overrides.capacity ?? null
  const isActive = overrides.isActive ?? true

  const result = await getPool().query<TestResource>(
    `insert into resources (type, name, description, image_url, location, capacity, is_active)
     values ($1, $2, $3, $4, $5, $6, $7)
     returning id, type, name, description, image_url as "imageUrl", location, capacity, is_active as "isActive"`,
    [type, name, description, imageUrl, location, capacity, isActive],
  )

  return result.rows[0]!
}

export async function setUserRole(userId: string, role: UserRole): Promise<void> {
  await getPool().query('update users set role = $1 where id = $2', [role, userId])
}

export interface InsertBookingInput {
  eventId: string
  resourceId: string
  createdBy: string
  date: string
  startHour: number
  endHour: number
  status?: 'confirmed' | 'cancelled'
  comment?: string | null
}

/**
 * Прямая вставка брони для фикстур, которые нельзя получить через API
 * (например, прошедшая подтверждённая бронь).
 */
export async function insertBooking(input: InsertBookingInput): Promise<{ id: string }> {
  const client = await getPool().connect()

  try {
    await client.query('begin')

    const bookingResult = await client.query<{ id: string }>(
      `insert into bookings (event_id, resource_id, created_by, date, start_hour, end_hour, status, comment)
       values ($1, $2, $3, $4, $5, $6, $7, $8)
       returning id`,
      [
        input.eventId,
        input.resourceId,
        input.createdBy,
        input.date,
        input.startHour,
        input.endHour,
        input.status ?? 'confirmed',
        input.comment ?? null,
      ],
    )

    const bookingId = bookingResult.rows[0]!.id
    const status = input.status ?? 'confirmed'

    if (status === 'confirmed') {
      const hours = Array.from(
        { length: input.endHour - input.startHour },
        (_, index) => input.startHour + index,
      )

      for (const hour of hours) {
        await client.query(
          `insert into booking_slots (booking_id, resource_id, date, hour)
           values ($1, $2, $3, $4)`,
          [bookingId, input.resourceId, input.date, hour],
        )
      }
    }

    await client.query('commit')

    return { id: bookingId }
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}
