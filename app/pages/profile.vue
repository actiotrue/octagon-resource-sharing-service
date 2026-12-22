<script setup lang="ts">
import { USER_ROLE_LABELS } from '~~/shared/constants'

useHead({
  title: 'Профиль — СБР',
})

definePageMeta({
  middleware: 'auth',
})

const { user, logout, isAdmin } = useAuth()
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
        <UiButton v-if="isAdmin" to="/admin/resources">Управление ресурсами</UiButton>
        <UiButton to="/spaces" variant="secondary">К ресурсам</UiButton>
        <UiButton variant="outline" :disabled="pending" @click="handleLogout">
          {{ pending ? 'Выходим…' : 'Выйти' }}
        </UiButton>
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
