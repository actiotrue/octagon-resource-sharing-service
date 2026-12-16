import type { ApiErrorPayload } from '~~/shared/types'

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

function asNumberArray(value: unknown): number[] | undefined {
  if (!Array.isArray(value)) {
    return undefined
  }

  const numbers = value.filter((item): item is number => typeof item === 'number')

  return numbers.length > 0 ? numbers : undefined
}

export function getApiErrorPayload(error: unknown): ApiErrorPayload | null {
  const errorRecord = asRecord(error)

  if (!errorRecord) {
    return null
  }

  const body = asRecord(errorRecord.data)
  const nested = asRecord(body?.data) ?? body
  const code = asString(nested?.code) ?? asString(body?.code)
  const message =
    asString(nested?.message) ??
    asString(body?.message) ??
    asString(body?.statusMessage) ??
    asString(errorRecord.message)
  const conflictingHours =
    asNumberArray(nested?.conflictingHours) ?? asNumberArray(body?.conflictingHours)

  if (!code && !message && !conflictingHours) {
    return null
  }

  return {
    ...(code ? { code } : {}),
    ...(message ? { message } : {}),
    ...(conflictingHours ? { conflictingHours } : {}),
    ...(nested?.details !== undefined ? { details: nested.details } : {}),
  }
}

export function getApiErrorStatus(error: unknown): number | null {
  const errorRecord = asRecord(error)

  if (!errorRecord) {
    return null
  }

  const status = errorRecord.status ?? errorRecord.statusCode

  return typeof status === 'number' ? status : null
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  return getApiErrorPayload(error)?.message ?? fallback
}
