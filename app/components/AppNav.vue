<script setup lang="ts">
import { NAV_ITEMS } from '~~/shared/constants'

const route = useRoute()

function isActive(path: string): boolean {
  return path === '/' ? route.path === '/' : route.path === path || route.path.startsWith(`${path}/`)
}
</script>

<template>
  <nav class="app-nav" aria-label="Основная навигация">
    <div class="app-nav__inner site-container">
      <NuxtLink to="/" class="app-nav__brand" aria-label="СБР — на главную">
        <AppLogo class="app-nav__brand-logo" />
        <span class="app-nav__brand-text">СБР</span>
      </NuxtLink>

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

      <NuxtLink to="/profile" class="app-nav__profile" aria-label="Профиль">
        <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <circle cx="16" cy="16" r="15.25" stroke="currentColor" stroke-width="1.5" />
          <circle cx="16" cy="12" r="4.6" fill="currentColor" />
          <path d="M6.8 26.2c1.5-4.4 5.1-6.8 9.2-6.8s7.7 2.4 9.2 6.8" fill="currentColor" />
        </svg>
      </NuxtLink>
    </div>
  </nav>
</template>

<style scoped>
.app-nav {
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

.app-nav__profile {
  display: inline-flex;
  width: 32px;
  height: 32px;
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
