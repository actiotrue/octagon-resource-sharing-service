import type { InvitationDto } from '~~/shared/types'

export function useInvitations() {
  const { user } = useAuth()
  const items = useState<InvitationDto[]>('invitations-items', () => [])
  const loading = useState<boolean>('invitations-loading', () => false)
  const loaded = useState<boolean>('invitations-loaded', () => false)
  const requestFetch = useRequestFetch()
  let requestSequence = 0

  async function fetchInvitations(force = false): Promise<void> {
    if (loading.value || (loaded.value && !force)) {
      return
    }

    const sequence = ++requestSequence
    loading.value = true

    try {
      const response = await requestFetch<InvitationDto[]>('/api/invitations')

      if (sequence !== requestSequence) {
        return
      }

      items.value = response
      loaded.value = true
    } catch (error) {
      if (sequence === requestSequence) {
        console.error('Не удалось загрузить приглашения', error)
      }
    } finally {
      if (sequence === requestSequence) {
        loading.value = false
      }
    }
  }

  async function respond(eventId: string, action: 'accept' | 'decline'): Promise<void> {
    await requestFetch(`/api/invitations/${eventId}/${action}`, { method: 'POST' })
    items.value = items.value.filter((item) => item.eventId !== eventId)
    await refreshNuxtData(myEventsKey(user.value?.id))
  }

  function reset(): void {
    requestSequence += 1
    items.value = []
    loading.value = false
    loaded.value = false
  }

  return {
    items,
    loading,
    loaded,
    fetchInvitations,
    respond,
    reset,
  }
}
