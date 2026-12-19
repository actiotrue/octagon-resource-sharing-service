import type { NotificationDto, NotificationsResponse } from '~~/shared/types'

export function useNotifications() {
  const items = useState<NotificationDto[]>('notifications-items', () => [])
  const unreadCount = useState<number>('notifications-unread', () => 0)
  const loading = useState<boolean>('notifications-loading', () => false)
  const loaded = useState<boolean>('notifications-loaded', () => false)
  const requestFetch = useRequestFetch()
  let requestSequence = 0

  async function fetchNotifications(force = false): Promise<void> {
    if (loading.value || (loaded.value && !force)) {
      return
    }

    const sequence = ++requestSequence
    loading.value = true

    try {
      const response = await requestFetch<NotificationsResponse>('/api/notifications')

      if (sequence !== requestSequence) {
        return
      }

      items.value = response.items
      unreadCount.value = response.unreadCount
      loaded.value = true
    } catch (error) {
      if (sequence === requestSequence) {
        console.error('Не удалось загрузить уведомления', error)
      }
    } finally {
      if (sequence === requestSequence) {
        loading.value = false
      }
    }
  }

  async function markRead(id: string): Promise<void> {
    const target = items.value.find((item) => item.id === id)

    if (!target || target.readAt) {
      return
    }

    try {
      const updated = await requestFetch<NotificationDto>(`/api/notifications/${id}/read`, {
        method: 'POST',
      })
      const index = items.value.findIndex((item) => item.id === id)

      if (index !== -1) {
        items.value[index] = updated
      }

      unreadCount.value = Math.max(0, unreadCount.value - 1)
    } catch (error) {
      console.error('Не удалось отметить уведомление прочитанным', error)
    }
  }

  async function markAllRead(): Promise<void> {
    if (unreadCount.value === 0) {
      return
    }

    try {
      await requestFetch('/api/notifications/read-all', { method: 'POST' })
      const now = new Date().toISOString()
      items.value = items.value.map((item) => ({
        ...item,
        readAt: item.readAt ?? now,
      }))
      unreadCount.value = 0
    } catch (error) {
      console.error('Не удалось отметить уведомления прочитанными', error)
    }
  }

  function reset(): void {
    requestSequence += 1
    items.value = []
    unreadCount.value = 0
    loading.value = false
    loaded.value = false
  }

  return {
    items,
    unreadCount,
    loading,
    loaded,
    fetchNotifications,
    markRead,
    markAllRead,
    reset,
  }
}
