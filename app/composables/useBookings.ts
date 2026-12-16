import type {
  BookingCancelledDto,
  MyBookingDto,
  MyBookingsResponse,
} from '~~/shared/types'

export async function useBookings() {
  const { user } = useAuth()
  const requestFetch = useRequestFetch()
  const { data, status, error, refresh } = await useAsyncData(
    () => `my-bookings-${user.value?.id ?? 'guest'}`,
    () => requestFetch<MyBookingsResponse>('/api/bookings'),
    { default: () => ({ upcoming: [], past: [] }) },
  )

  const upcoming = computed<MyBookingDto[]>(() => data.value.upcoming)
  const past = computed<MyBookingDto[]>(() => data.value.past)

  async function cancelBooking(id: string): Promise<BookingCancelledDto> {
    const result = await requestFetch<BookingCancelledDto>(`/api/bookings/${id}`, {
      method: 'DELETE',
    })

    data.value = {
      upcoming: data.value.upcoming.filter((item) => item.id !== id),
      past: data.value.past.filter((item) => item.id !== id),
    }

    return result
  }

  return {
    upcoming,
    past,
    status,
    error,
    refresh,
    cancelBooking,
  }
}
