import { createError, getRequestProtocol, useSession, type H3Event } from 'h3'
import { eq } from 'drizzle-orm'
import { db } from '../db'
import { users } from '../db/schema'
import type { AuthUserDto } from '../../shared/types'

const SESSION_COOKIE_NAME = 'sbr_session'
const SESSION_MAX_AGE = 60 * 60 * 24 * 7

interface SessionData {
  userId?: string
}

interface UserRow {
  id: string
  name: string
  email: string
  role: 'user' | 'admin'
  avatarUrl: string | null
  calendarToken: string | null
}

function sessionConfig(event: H3Event) {
  const password = useRuntimeConfig(event).sessionPassword

  if (!password || password.length < 32) {
    throw createError({
      statusCode: 500,
      message: 'Сервер не настроен',
      data: {
        code: 'SESSION_CONFIG_ERROR',
        message: 'Не задан NUXT_SESSION_PASSWORD длиной не менее 32 символов',
      },
    })
  }

  return {
    password,
    name: SESSION_COOKIE_NAME,
    maxAge: SESSION_MAX_AGE,
    cookie: {
      httpOnly: true,
      sameSite: 'lax' as const,
      path: '/',
      secure: getRequestProtocol(event) === 'https',
    },
  }
}

function getSession(event: H3Event) {
  return useSession<SessionData>(event, sessionConfig(event))
}

function toAuthUser(user: UserRow): AuthUserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    avatarUrl: user.avatarUrl,
    calendarToken: user.calendarToken,
  }
}

export async function setSessionUser(event: H3Event, userId: string): Promise<void> {
  const session = await getSession(event)
  await session.update({ userId })
}

export async function clearUserSession(event: H3Event): Promise<void> {
  const session = await getSession(event)
  await session.clear()
}

export async function getOptionalUser(event: H3Event): Promise<AuthUserDto | null> {
  const session = await getSession(event)
  const userId = session.data.userId

  if (!userId) {
    return null
  }

  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      avatarUrl: users.avatarUrl,
      calendarToken: users.calendarToken,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1)

  if (!user) {
    await session.clear()
    return null
  }

  return toAuthUser(user)
}

export async function requireUser(event: H3Event): Promise<AuthUserDto> {
  const user = await getOptionalUser(event)

  if (!user) {
    throw createError({
      statusCode: 401,
      message: 'Требуется авторизация',
      data: {
        code: 'UNAUTHORIZED',
        message: 'Войдите в аккаунт, чтобы продолжить',
      },
    })
  }

  return user
}

export async function requireAdmin(event: H3Event): Promise<AuthUserDto> {
  const user = await requireUser(event)

  if (user.role !== 'admin') {
    throw createError({
      statusCode: 403,
      message: 'Недостаточно прав',
      data: {
        code: 'FORBIDDEN',
        message: 'Это действие доступно только администратору',
      },
    })
  }

  return user
}
