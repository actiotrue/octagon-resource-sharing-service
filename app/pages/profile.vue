<script setup lang="ts">
import { USER_ROLE_LABELS } from '~~/shared/constants'

useHead({
  title: 'Профиль — СБР',
})

definePageMeta({
  middleware: 'auth',
})

const { user, logout } = useAuth()
const { show } = useNotice()
const pending = ref(false)
const requestUrl = useRequestURL()

const roleLabel = computed(() => (user.value ? USER_ROLE_LABELS[user.value.role] : ''))
const feedUrl = computed(() => {
  const token = user.value?.calendarToken
  return token ? `${requestUrl.origin}/api/calendar/${token}.ics` : ''
})

function selectFeedInput(event: FocusEvent) {
  const target = event.target

  if (target instanceof HTMLInputElement) {
    target.select()
  }
}

async function copyFeedUrl() {
  if (!feedUrl.value) {
    return
  }

  try {
    await navigator.clipboard.writeText(feedUrl.value)
    show('Ссылка на календарь скопирована.')
  } catch {
    show('Не удалось скопировать ссылку. Выделите её и скопируйте вручную.')
  }
}

async function handleLogout() {
  if (pending.value) {
    return
  }

  pending.value = true

  try {
    await logout()
    await navigateTo('/login')
  } catch {
    show('Не удалось выйти. Попробуйте ещё раз.')
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <AppContent>
    <section class="profile-card surface">
      <div class="profile-card__avatar">
        <img :src="user?.avatarUrl || '/images/avatar-placeholder.png'" alt="" width="96" height="96" />
      </div>

      <div class="profile-card__content">
        <p class="eyebrow">Профиль</p>
        <h1 class="profile-card__title">{{ user?.name }}</h1>
        <p class="profile-card__meta">{{ user?.email }}</p>
        <UiTag class="profile-card__role" :variant="user?.role === 'admin' ? 'primary' : 'sage'">
          {{ roleLabel }}
        </UiTag>
      </div>

      <div class="profile-card__actions">
        <UiButton to="/spaces" variant="secondary">К ресурсам</UiButton>
        <UiButton variant="outline" :disabled="pending" @click="handleLogout">
          {{ pending ? 'Выходим…' : 'Выйти' }}
        </UiButton>
      </div>
    </section>

    <section
      v-if="user?.calendarToken"
      class="profile-card surface"
      aria-labelledby="calendar-feed-title"
    >
      <div class="profile-feed__content">
        <p class="eyebrow">Календарь</p>
        <h2 id="calendar-feed-title" class="profile-feed__title">Подписка на календарь</h2>
        <p class="profile-feed__text">
          Добавьте персональную ссылку в Google Календарь («Другие календари» → «По URL») или
          Apple Календарь («Файл» → «Новая подписка на календарь»). В фид попадают
          подтверждённые брони ваших мероприятий.
        </p>

        <div class="profile-feed__row">
          <input
            class="form-input profile-feed__input"
            type="text"
            readonly
            :value="feedUrl"
            aria-label="Ссылка на ICS-фид"
            @focus="selectFeedInput"
          />
          <UiButton variant="secondary" @click="copyFeedUrl">Скопировать</UiButton>
          <UiButton :href="feedUrl" variant="outline">Скачать .ics</UiButton>
        </div>

        <p class="profile-feed__hint">
          Ссылка содержит секретный токен — не передавайте её посторонним.
        </p>
      </div>
    </section>

    <MyEventsPanel />
  </AppContent>
</template>

<style scoped>
.profile-card {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 22px;
  padding: clamp(22px, 3vw, 32px);
}

.profile-card__avatar {
  width: 96px;
  height: 96px;
  flex: 0 0 auto;
  overflow: hidden;
  border-radius: 50%;
  background: var(--color-sage-100);
}

.profile-card__avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.profile-card__content {
  min-width: 220px;
  flex: 1;
}

.profile-card__title {
  margin-top: 4px;
  font-size: clamp(1.5rem, 2.4vw, 2rem);
  letter-spacing: -0.02em;
}

.profile-card__meta {
  margin-top: 4px;
  color: var(--color-muted);
  font-size: 0.9rem;
}

.profile-card__role {
  margin-top: 10px;
}

.profile-card__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.profile-feed__content {
  display: grid;
  width: 100%;
  gap: 6px;
}

.profile-feed__title {
  font-size: clamp(1.15rem, 1.8vw, 1.4rem);
  letter-spacing: -0.01em;
}

.profile-feed__text {
  max-width: 820px;
  margin-top: 4px;
  color: var(--color-muted);
  font-size: 0.86rem;
  line-height: 1.5;
}

.profile-feed__row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.profile-feed__input {
  min-width: 260px;
  flex: 1 1 320px;
  font-size: 0.8rem;
}

.profile-feed__row :deep(.ui-button) {
  flex: 0 0 auto;
}

.profile-feed__hint {
  color: var(--color-subtle);
  font-size: 0.74rem;
}

.profile-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.profile-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: clamp(20px, 2.6vw, 28px);
}

.profile-panel__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.profile-panel__title {
  font-size: 1.12rem;
}

.profile-panel__text {
  color: var(--color-muted);
  font-size: 0.86rem;
  line-height: 1.5;
}

.profile-panel__empty {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 6px;
  padding: 18px;
  border-radius: var(--radius-sm);
  background: var(--color-sage-50);
  color: var(--color-muted);
  font-size: 0.82rem;
}

.profile-panel__empty svg {
  width: 42px;
  height: 42px;
  flex: 0 0 auto;
  color: var(--color-primary-soft);
}

.profile-steps {
  display: grid;
  gap: 8px;
  padding-left: 20px;
  color: var(--color-muted);
  font-size: 0.82rem;
  list-style: decimal;
}

.profile-steps li::marker {
  color: var(--color-primary);
  font-weight: 700;
}

@media (max-width: 900px) {
  .profile-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 560px) {
  .profile-card {
    align-items: flex-start;
  }

  .profile-feed__row :deep(.ui-button) {
    flex: 1 1 auto;
  }

  .profile-card__avatar {
    width: 64px;
    height: 64px;
  }

  .profile-card__actions {
    width: 100%;
  }

  .profile-card__actions :deep(.ui-button) {
    flex: 1;
  }
}
</style>
