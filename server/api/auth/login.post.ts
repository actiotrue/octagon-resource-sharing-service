import { createError } from 'h3'
import { eq } from 'drizzle-orm'
import { db } from '../../db'
import { users } from '../../db/schema'
import { setSessionUser } from '../../utils/auth'
import { verifyPassword } from '../../utils/password'
import { loginSchema, parseBody } from '../../utils/validation'
import type { AuthUserDto } from '../../../shared/types'

function invalidCredentialsError(): never {
  throw createError({
    statusCode: 401,
    message: 'Неверный email или пароль',
    data: {
      code: 'INVALID_CREDENTIALS',
      message: 'Неверный email или пароль',
    },
  })
}

export default defineEventHandler(async (event): Promise<{ user: AuthUserDto }> => {
  const body = await parseBody(event, loginSchema)

  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      avatarUrl: users.avatarUrl,
      calendarToken: users.calendarToken,
      passwordHash: users.passwordHash,
    })
    .from(users)
    .where(eq(users.email, body.email))
    .limit(1)

  if (!user || !(await verifyPassword(body.password, user.passwordHash))) {
    invalidCredentialsError()
  }

  await setSessionUser(event, user.id)

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatarUrl: user.avatarUrl,
      calendarToken: user.calendarToken,
    },
  }
})
