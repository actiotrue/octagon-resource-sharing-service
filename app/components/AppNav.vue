<script setup lang="ts">
import { NAV_ITEMS } from '~~/shared/constants'

const route = useRoute()
const { user } = useAuth()

const initials = computed(() => {
  const source = user.value?.name.trim()

  if (!source) {
    return 'С'
  }

  return source
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')
})

function isActive(path: string): boolean {
  return path === '/' ? route.path === '/' : route.path === path || route.path.startsWith(`${path}/`)
}
</script>

<template>
  <nav class="app-nav" aria-label="Основная навигация">
    <div class="app-nav__inner site-container">
    <div class="app-nav__logo-container">
      <AppLogo class="app-nav__brand-logo" />
      <span class="app-nav__brand-text">СБР</span>
    </div>

      <ul class="app-nav__list">
        <li v-for="item in NAV_ITEMS" :key="item.to">
          <NuxtLink
            :to="item.to"
            class="app-nav__link"
            :class="{ 'app-nav__link--active': isActive(item.to) }"
            :aria-current="isActive(item.to) ? 'page' : undefined"
          >
            {{ item.label }}
          </NuxtLink>
        </li>
      </ul>

      <NotificationBell v-if="user" />

      <NuxtLink
        v-if="user"
        to="/profile"
        class="app-nav__profile"
        :aria-label="`Профиль — ${user.name}`"
      >
        <img
          v-if="user.avatarUrl"
          class="app-nav__avatar"
          :src="user.avatarUrl"
          alt=""
          width="38"
          height="38"
        />
        <span v-else class="app-nav__avatar app-nav__avatar--initials" aria-hidden="true">
          {{ initials }}
        </span>
      </NuxtLink>
      <NuxtLink v-else to="/login" class="app-nav__profile" aria-label="Войти">
        <Icon name="material-symbols:person" size="32px" />
      </NuxtLink>
    </div>
  </nav>
</template>

<style scoped>
.app-nav {
  position: relative;
  z-index: 60;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(20, 30, 28, 0.78);
  color: var(--color-white);
  backdrop-filter: blur(10px);
}

.app-nav__inner {
  display: flex;
  min-height: 68px;
  align-items: center;
  gap: clamp(18px, 2.4vw, 42px);
}

.app-nav__brand {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 9px;
  color: var(--color-white);
}

.app-nav__brand-logo {
  width: 26px;
  height: 25px;
}

.app-nav__brand-text {
  font-size: 1.2rem;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.app-nav__list {
  display: flex;
  min-width: 0;
  flex: 1;
  align-items: center;
  justify-content: flex-end;
  gap: clamp(18px, 3.2vw, 62px);
  overflow-x: auto;
  scrollbar-width: none;
}

.app-nav__list::-webkit-scrollbar {
  display: none;
}

.app-nav__link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  border-bottom: 2px solid transparent;
  color: rgba(255, 255, 255, 0.88);
  font-size: clamp(0.86rem, 1.05vw, 1rem);
  font-weight: 400;
  white-space: nowrap;
  transition:
    color 160ms var(--ease-out),
    border-color 160ms var(--ease-out);
}

.app-nav__link:hover,
.app-nav__link--active {
  border-bottom-color: var(--color-white);
  color: var(--color-white);
}

.app-nav__logo-container {
  display: flex;
  align-items: center;
  gap: 16px;
}

.app-nav__profile {
  display: inline-flex;
  width: 64px;
  height: 64px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  color: rgba(255, 255, 255, 0.92);
  transition: color 160ms var(--ease-out);
}

.app-nav__profile:hover {
  color: var(--color-white);
}

.app-nav__profile svg {
  width: 30px;
  height: 30px;
}

.app-nav__avatar {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  object-fit: cover;
}

.app-nav__avatar--initials {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--color-sage-100);
  color: var(--color-primary-dark);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.02em;
}

@media (max-width: 860px) {
  .app-nav__brand-text {
    display: none;
  }

  .app-nav__list {
    justify-content: flex-start;
  }

  .app-nav__inner {
    gap: 16px;
  }
}

@media (max-width: 640px) {
  .app-nav__inner {
    min-height: 58px;
  }

  .app-nav__list {
    gap: 20px;
  }

  .app-nav__link {
    min-height: 38px;
    font-size: 0.82rem;
  }

  .app-nav__profile {
    display: none;
  }
}
</style>
