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

const roleLabel = computed(() => (user.value ? USER_ROLE_LABELS[user.value.role] : ''))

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
        <UiButton to="/spaces" variant="secondary">К бронированию</UiButton>
        <UiButton variant="outline" :disabled="pending" @click="handleLogout">
          {{ pending ? 'Выходим…' : 'Выйти' }}
        </UiButton>
      </div>
    </section>

    <div class="profile-grid">
      <section class="profile-panel surface">
        <div class="profile-panel__header">
          <h2 class="profile-panel__title">Мои бронирования</h2>
          <UiTag variant="outline">Предстоящие</UiTag>
        </div>
        <p class="profile-panel__text">
          Здесь появятся ваши бронирования с возможностью отменить запись и добавить событие в календарь, когда модуль
          бронирования будет подключён.
        </p>
        <div class="profile-panel__empty" aria-hidden="true">
          <svg viewBox="0 0 64 64" fill="none">
            <rect x="10" y="14" width="44" height="40" rx="6" stroke="currentColor" stroke-width="2" />
            <path d="M10 25h44M22 9v10M42 9v10" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
            <path d="M22 36h8M22 44h14" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          </svg>
          <span>Пока ничего не забронировано</span>
        </div>
      </section>

      <section class="profile-panel surface">
        <div class="profile-panel__header">
          <h2 class="profile-panel__title">Синхронизация с календарём</h2>
          <UiTag>ICS</UiTag>
        </div>
        <p class="profile-panel__text">
          Персональная ссылка на ICS-фид появится после подключения синхронизации календаря. Её можно будет добавить в
          Google Calendar, Apple Calendar или Outlook.
        </p>
        <ul class="profile-steps">
          <li>Скачайте файл бронирования или скопируйте ссылку на фид.</li>
          <li>Добавьте ссылку в календарь как подписку.</li>
          <li>Новые и отменённые бронирования будут обновляться автоматически.</li>
        </ul>
      </section>
    </div>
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
