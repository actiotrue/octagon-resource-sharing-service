import type {
  BookingCancelledDto,
  EventCancelledDto,
  MyEventsResponse,
} from '~~/shared/types'

export function myEventsKey(userId?: string | null): string {
  return `my-events-${userId ?? 'guest'}`
}

export async function useEvents() {
  const { user } = useAuth()
  const requestFetch = useRequestFetch()
  const { data, status, error, refresh } = await useAsyncData(
    () => myEventsKey(user.value?.id),
    () => requestFetch<MyEventsResponse>('/api/events'),
    { default: () => ({ active: [], cancelled: [] }) },
  )

  const active = computed(() => data.value.active)
  const cancelled = computed(() => data.value.cancelled)

  async function cancelEvent(id: string): Promise<EventCancelledDto> {
    const result = await requestFetch<EventCancelledDto>(`/api/events/${id}`, {
      method: 'DELETE',
    })

    await refresh()

    return result
  }

  async function removeBooking(id: string): Promise<BookingCancelledDto> {
    const result = await requestFetch<BookingCancelledDto>(`/api/bookings/${id}`, {
      method: 'DELETE',
    })

    await refresh()

    return result
  }

  return {
    active,
    cancelled,
    status,
    error,
    refresh,
    cancelEvent,
    removeBooking,
  }
}
