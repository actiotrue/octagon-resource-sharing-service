import { createError } from 'h3'

/**
 * Бросает h3-ошибку с единым форматом `{ code, message, ...extra }`
 * в `data`, который читает клиентский `getApiErrorPayload`.
 */
export function apiError(
  statusCode: number,
  code: string,
  message: string,
  extra?: Record<string, unknown>,
): never {
  throw createError({
    statusCode,
    statusMessage: message,
    message,
    data: { code, message, ...extra },
  })
}

export function getPostgresError(
  error: unknown,
): { code?: string; constraint?: string } | null {
  if (typeof error !== 'object' || error === null) {
    return null
  }

  const candidate = error as {
    code?: string
    constraint?: string
    cause?: { code?: string; constraint?: string }
  }

  if (typeof candidate.code === 'string') {
    return candidate
  }

  if (typeof candidate.cause?.code === 'string') {
    return candidate.cause
  }

  return null
}

export function isSlotConflict(error: unknown): boolean {
  const pgError = getPostgresError(error)

  return (
    pgError?.code === '23505' &&
    (pgError.constraint === 'booking_slots_resource_date_hour_uq' || !pgError.constraint)
  )
}
