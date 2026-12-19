<script setup lang="ts">
import { APP_TIMEZONE } from '~~/shared/constants'
import type { NotificationDto } from '~~/shared/types'

const { user } = useAuth()
const { items, unreadCount, loading, fetchNotifications, markRead, markAllRead, reset } =
  useNotifications()
const root = ref<HTMLElement | null>(null)
const open = ref(false)

watch(
  () => user.value?.id,
  (id) => {
    open.value = false
    reset()

    if (id) {
      void fetchNotifications(true)
    }
  },
  { immediate: true },
)

function toggle() {
  open.value = !open.value

  if (open.value) {
    void fetchNotifications(true)
  }
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat('ru-RU', {
    timeZone: APP_TIMEZONE,
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function handleItemClick(item: NotificationDto) {
  void markRead(item.id)
}

function handleClickOutside(event: PointerEvent) {
  if (!open.value) {
    return
  }

  const target = event.target

  if (target instanceof Node && root.value && !root.value.contains(target)) {
    open.value = false
  }
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    open.value = false
  }
}

function handleWindowFocus() {
  if (user.value) {
    void fetchNotifications(true)
  }
}

onMounted(() => {
  document.addEventListener('pointerdown', handleClickOutside)
  window.addEventListener('keydown', handleKeydown)
  window.addEventListener('focus', handleWindowFocus)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleClickOutside)
  window.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('focus', handleWindowFocus)
})
</script>

<template>
  <div v-if="user" ref="root" class="notification-bell">
    <button
      type="button"
      class="notification-bell__button"
      aria-label="Уведомления"
      aria-haspopup="true"
      :aria-expanded="open"
      @click="toggle"
    >
      <Icon name="material-symbols:notifications" size="27px" />
      <span v-if="unreadCount > 0" class="notification-bell__badge">
        {{ unreadCount > 99 ? '99+' : unreadCount }}
      </span>
    </button>

    <div v-if="open" class="notification-bell__panel" role="region" aria-label="Список уведомлений">
      <div class="notification-bell__header">
        <strong>Уведомления</strong>
        <button
          v-if="unreadCount > 0"
          type="button"
          class="notification-bell__read-all"
          @click="markAllRead()"
        >
          Прочитать все
        </button>
      </div>

      <p v-if="loading && items.length === 0" class="notification-bell__state">
        Загружаем уведомления…
      </p>
      <p v-else-if="items.length === 0" class="notification-bell__state">
        Уведомлений пока нет.
      </p>
      <ul v-else class="notification-bell__list">
        <li v-for="item in items" :key="item.id">
          <button
            type="button"
            class="notification-item"
            :class="{ 'notification-item--unread': !item.readAt }"
            @click="handleItemClick(item)"
          >
            <span v-if="!item.readAt" class="notification-item__dot" aria-hidden="true" />
            <span class="notification-item__content">
              <span class="notification-item__title">{{ item.title }}</span>
              <span class="notification-item__body">{{ item.body }}</span>
              <span class="notification-item__time">{{ formatDateTime(item.createdAt) }}</span>
            </span>
          </button>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.notification-bell {
  position: relative;
  display: inline-flex;
  flex: 0 0 auto;
}

.notification-bell__button {
  position: relative;
  display: inline-flex;
  width: 48px;
  height: 48px;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: rgba(255, 255, 255, 0.92);
  transition: background-color 160ms var(--ease-out);
}

.notification-bell__button:hover {
  background: rgba(255, 255, 255, 0.1);
  color: var(--color-white);
}

.notification-bell__badge {
  position: absolute;
  top: 5px;
  right: 4px;
  display: inline-flex;
  min-width: 18px;
  height: 18px;
  align-items: center;
  justify-content: center;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--color-danger);
  color: var(--color-white);
  font-size: 0.64rem;
  font-weight: 700;
  line-height: 1;
}

.notification-bell__panel {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 120;
  width: 340px;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-white);
  box-shadow: var(--shadow-float);
  color: var(--color-ink);
}

.notification-bell__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--color-border);
  font-size: 0.9rem;
}

.notification-bell__read-all {
  border: 0;
  background: transparent;
  color: var(--color-primary);
  font-size: 0.76rem;
  font-weight: 600;
}

.notification-bell__read-all:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.notification-bell__state {
  margin: 0;
  padding: 18px 16px;
  color: var(--color-muted);
  font-size: 0.82rem;
}

.notification-bell__list {
  max-height: 380px;
  overflow: auto;
}

.notification-item {
  display: flex;
  width: 100%;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 16px;
  border: 0;
  border-bottom: 1px solid var(--color-border);
  background: transparent;
  color: inherit;
  text-align: left;
  transition: background-color 140ms var(--ease-out);
}

.notification-item:last-child {
  border-bottom: 0;
}

.notification-item:hover {
  background: var(--color-sage-50);
}

.notification-item--unread {
  background: rgba(134, 174, 170, 0.1);
}

.notification-item__dot {
  width: 8px;
  height: 8px;
  flex: 0 0 auto;
  margin-top: 5px;
  border-radius: 50%;
  background: var(--color-primary);
}

.notification-item__content {
  display: grid;
  min-width: 0;
  gap: 3px;
}

.notification-item__title {
  font-size: 0.82rem;
  font-weight: 600;
}

.notification-item__body {
  color: var(--color-muted);
  font-size: 0.76rem;
  line-height: 1.4;
}

.notification-item__time {
  color: var(--color-subtle);
  font-size: 0.68rem;
}

@media (max-width: 640px) {
  .notification-bell__panel {
    position: fixed;
    top: 64px;
    right: 12px;
    left: 12px;
    width: auto;
  }
}
</style>
