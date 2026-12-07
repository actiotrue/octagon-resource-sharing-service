import { createError, getQuery, type H3Event } from 'h3'
import { z } from 'zod'
import { RESOURCE_TYPES } from '../../shared/constants'

export const uuidSchema = z.string().uuid('Ожидается UUID')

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
