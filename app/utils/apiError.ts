import type { ApiErrorPayload } from '~~/shared/types'

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (typeof error === 'object' && error !== null) {
    const data = (error as { data?: ApiErrorPayload }).data

    if (data?.message) {
      return data.message
    }
  }

  return fallback
}
