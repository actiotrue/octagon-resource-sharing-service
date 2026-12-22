import { createError, getQuery, readBody, type H3Event } from 'h3'
import { z } from 'zod'
import { RESOURCE_TYPES, SLOT_END_HOUR, SLOT_START_HOUR } from '../../shared/constants'
import { isValidSlotRange } from './slots'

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

const resourceNameSchema = z
  .string()
  .trim()
  .min(1, 'Укажите название ресурса')
  .max(160, 'Название ресурса слишком длинное')

const resourceDescriptionSchema = z
  .string()
  .trim()
  .max(2000, 'Описание ресурса слишком длинное')

const resourceImageUrlSchema = z
  .string()
  .trim()
  .max(500, 'Ссылка на изображение слишком длинная')
  .refine(
    (value) => value === '' || value.startsWith('/') || /^https?:\/\//i.test(value),
    'Укажите URL изображения или путь, начинающийся с /',
  )
  .nullable()
  .optional()

const resourceLocationSchema = z
  .string()
  .trim()
  .max(200, 'Локация слишком длинная')
  .nullable()
  .optional()

const resourceCapacitySchema = z
  .number()
  .int('Вместимость должна быть целым числом')
  .positive('Вместимость должна быть больше нуля')
  .max(100000, 'Слишком большое значение вместимости')
  .nullable()
  .optional()

const responsibleIdsSchema = z
  .array(uuidSchema)
  .max(50, 'Слишком много ответственных')
  .optional()

export const createResourceSchema = z.object({
  type: resourceTypeSchema,
  name: resourceNameSchema,
  description: resourceDescriptionSchema.optional(),
  imageUrl: resourceImageUrlSchema,
  location: resourceLocationSchema,
  capacity: resourceCapacitySchema,
  isActive: z.boolean().optional(),
  responsibleIds: responsibleIdsSchema,
})

export const updateResourceSchema = z
  .object({
    type: resourceTypeSchema.optional(),
    name: resourceNameSchema.optional(),
    description: resourceDescriptionSchema.optional(),
    imageUrl: resourceImageUrlSchema,
    location: resourceLocationSchema,
    capacity: resourceCapacitySchema,
    isActive: z.boolean().optional(),
    responsibleIds: responsibleIdsSchema,
  })
  .refine((value) => Object.values(value).some((item) => item !== undefined), {
    message: 'Нет полей для обновления',
  })

export const assignResourceResponsiblesSchema = z.object({
  userIds: z.array(uuidSchema).max(50, 'Слишком много ответственных').default([]),
})

export const resourceListQuerySchema = z.object({
  type: resourceTypeSchema.optional(),
  q: z.string().trim().max(120).optional(),
  sort: z.enum(['name', 'name-desc', 'created']).default('name'),
  status: z.enum(['active', 'inactive', 'all']).default('active'),
})

export const availabilityQuerySchema = z.object({
  date: isoDateSchema,
})

export const userSearchQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  includeSelf: z.enum(['0', '1']).optional(),
})

const uuidListSchema = z.array(uuidSchema).max(50).default([])

export const createEventSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Укажите название мероприятия')
    .max(200, 'Название мероприятия слишком длинное'),
  comment: z.string().trim().max(2000, 'Комментарий слишком длинный').optional().nullable(),
  participantIds: uuidListSchema.optional(),
  responsibleIds: uuidListSchema.optional(),
})

export const eventListQuerySchema = z.object({
  manageable: z.enum(['0', '1']).optional(),
})

export const addEventBookingSchema = z
  .object({
    resourceId: uuidSchema,
    date: isoDateSchema,
    startHour: z.number().int().min(SLOT_START_HOUR).max(SLOT_END_HOUR - 1),
    endHour: z.number().int().min(SLOT_START_HOUR + 1).max(SLOT_END_HOUR),
    comment: z.string().trim().max(2000, 'Комментарий слишком длинный').optional().nullable(),
  })
  .superRefine((value, ctx) => {
    if (!isValidSlotRange(value.startHour, value.endHour)) {
      ctx.addIssue({
        code: 'custom',
        path: ['endHour'],
        message: 'Выберите непрерывный интервал: начало должно быть раньше окончания',
      })
    }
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
