import type { InvitationDto } from '~~/shared/types'

export function useInvitations() {
  const items = useState<InvitationDto[]>('invitations-items', () => [])
  const loading = useState<boolean>('invitations-loading', () => false)
  const loaded = useState<boolean>('invitations-loaded', () => false)
  const requestFetch = useRequestFetch()

  async function fetchInvitations(force = false): Promise<void> {
    if (loading.value || (loaded.value && !force)) {
      return
    }

    loading.value = true

    try {
      items.value = await requestFetch<InvitationDto[]>('/api/invitations')
      loaded.value = true
    } catch (error) {
      console.error('Не удалось загрузить приглашения', error)
    } finally {
      loading.value = false
    }
  }

  async function respond(eventId: string, action: 'accept' | 'decline'): Promise<void> {
    await requestFetch(`/api/invitations/${eventId}/${action}`, { method: 'POST' })
    items.value = items.value.filter((item) => item.eventId !== eventId)
  }

  function reset(): void {
    items.value = []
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
