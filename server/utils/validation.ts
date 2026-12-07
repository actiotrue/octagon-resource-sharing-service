import { createError, getQuery, readBody, type H3Event } from 'h3'
import { z } from 'zod'
import { RESOURCE_TYPES } from '../../shared/constants'

export const uuidSchema = z.string().uuid('Ожидается UUID')

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, 'Email слишком длинный')
  .pipe(z.email('Некорректный email'))

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Имя должно содержать не менее 2 символов')
    .max(120, 'Имя слишком длинное'),
  email: emailSchema,
  password: z
    .string()
    .min(8, 'Пароль должен содержать не менее 8 символов')
    .max(128, 'Пароль слишком длинный'),
})

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Введите пароль').max(128, 'Пароль слишком длинный'),
})

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ожидается дата в формате YYYY-MM-DD')
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00Z`)
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
  }, 'Такой даты не существует')

export const resourceTypeSchema = z.enum(RESOURCE_TYPES)

export const resourceListQuerySchema = z.object({
  type: resourceTypeSchema.optional(),
  q: z.string().trim().max(120).optional(),
  sort: z.enum(['name', 'name-desc', 'created']).default('name'),
})

export const availabilityQuerySchema = z.object({
  date: isoDateSchema,
})

export function validationError(event: H3Event, details: unknown): never {
  throw createError({
    statusCode: 400,
    statusMessage: 'Некорректные параметры запроса',
    data: {
      code: 'VALIDATION_ERROR',
      message: 'Проверьте переданные параметры',
      details,
    },
  })
}

export function parseQuery<T>(event: H3Event, schema: z.ZodType<T>): T {
  const result = schema.safeParse(getQuery(event))

  if (!result.success) {
    validationError(event, result.error.issues)
  }

  return result.data
}

export async function parseBody<T>(event: H3Event, schema: z.ZodType<T>): Promise<T> {
  const body = await readBody(event)
  const result = schema.safeParse(body)

  if (!result.success) {
    validationError(event, result.error.issues)
  }

  return result.data
}
