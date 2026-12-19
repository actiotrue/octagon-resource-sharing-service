import { createError, setResponseStatus } from 'h3'
import { eq } from 'drizzle-orm'
import { db } from '../../db'
import { users } from '../../db/schema'
import { createCalendarToken, hashPassword } from '../../utils/password'
import { setSessionUser } from '../../utils/auth'
import { parseBody, registerSchema } from '../../utils/validation'
import type { AuthUserDto } from '../../../shared/types'

function emailTakenError(): never {
  throw createError({
    statusCode: 409,
    message: 'Email уже занят',
    data: {
      code: 'EMAIL_TAKEN',
      message: 'Пользователь с таким email уже зарегистрирован',
    },
  })
}

export default defineEventHandler(async (event): Promise<{ user: AuthUserDto }> => {
  const body = await parseBody(event, registerSchema)

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, body.email))
    .limit(1)

  if (existing.length > 0) {
    emailTakenError()
  }

  const passwordHash = await hashPassword(body.password)
  const calendarToken = createCalendarToken()

  let createdUser: AuthUserDto

  try {
    const [created] = await db
      .insert(users)
      .values({
        name: body.name,
        email: body.email,
        passwordHash,
        role: 'user',
        calendarToken,
      })
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        avatarUrl: users.avatarUrl,
        calendarToken: users.calendarToken,
      })

    if (!created) {
      throw createError({
        statusCode: 500,
        message: 'Не удалось создать пользователя',
        data: {
          code: 'USER_CREATE_FAILED',
          message: 'Не удалось создать аккаунт. Попробуйте ещё раз',
        },
      })
    }

    createdUser = created
  } catch (error) {
    if ((error as { code?: string }).code === '23505') {
      emailTakenError()
    }

    throw error
  }

  await setSessionUser(event, createdUser.id)
  setResponseStatus(event, 201)

  return { user: createdUser }
})
